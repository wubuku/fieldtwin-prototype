# Wave 22–30 只读复核结论

当前工作区状态：HEAD `014bcf8`（Wave 29 已提交），仅 `backend/src/main/java/com/fieldtwin/web/controller/CatalogInventoryMediaController.java` 有未提交改动（Wave 30 真实图片像素化脱敏，+82/-1）。以下为 5 条明确缺陷（按严重度）：

1. **Wave 29 批次召回写规范表是静默空更新（SQL 键值不匹配 / 双表状态分裂）**
   - `CatalogInventoryMediaController.java:236-255` 操作旧表 `product_lots` 的 `LOT-2026-ST44-B09`，并调用 `workflowWriter.recordLotRecall(tenantId, lotCode, published)`；`CanonicalWorkflowWriteService.java:656-658` 执行 `UPDATE lots SET recall_status=? WHERE tenant_id=? AND lot_code=?`，但规范表 `lots` 种子行的 `lot_code` 是 `LOT-CANON-001`（`CanonicalV6TableSeeder.java:94`），永远匹配 0 行且无异常；非 `blueforce` 租户更没有规范表 `lots` 行。
   - 种子本身上下游已分裂：`Wave4CatalogMediaSeeder.java:92-96` 将 `product_lots` 初始改为 `CLEAR`，而规范 `lots` 仍为 `RECALLED`。
   - 取消召回时 `:246-252` 不清 `ackStatus`/`fsbCampaignCode`，再次发布又强制把 `ackStatus` 重置为 `PENDING_ACK`（覆盖已确认状态）；前端 `src/pages/RoleWorkspaces.tsx:1893-1901` 乐观置位后未检查 `setLotRecall` 失败并回滚，失败时 UI 与库状态不一致。

2. **`countersignAgreement` 残留跨租户 IDOR（租户边界）**
   - `ChannelFinanceController.java:181` 使用 `agreementRepo.findById(agreementNo)` 且无租户过滤（同文件其它方法走 `:290-296` 的 `getAgreementOr404` 会校验租户），别租户可通过 `POST /channel/agreements/{agreementNo}/countersign` 改写已存在协议状态；随后 `saveAgreement` `:53-56` 以受害租户 ID 继续写规范协议表，造成跨租户状态污染。

3. **Wave 24–27 规范表写入缺少事务边界（双库表部分提交）**
   - `ChannelFinanceController.java:64-71`（verify-provenance）、`:73-86`（activate）等方法无 `@Transactional`，但调用 `saveAgreement` `:53-56` 同时执行 JPA `agreementRepo.save` 与 `workflowWriter.ensureAgreementCanonical`（3 张规范表 JdbcTemplate INSERT，`CanonicalWorkflowWriteService.java:581-614`）；中途异常会留下旧表已改、规范表未写的半提交状态。
   - 同类问题：`MobileSyncController.java:161-196` `createFieldEvent` 无 `@Transactional`（保存事件后再写 `time_entries`/`fixed_asset_maints`/`work_effort_statuses` 等多表）；`ServiceRmaPartsController.java:78-132,192-219`（PDI/外协/RMA 写旧表后多表写规范）；`IdentityAuthAgentController.java:281-299` `reconcileAllErpOutbox` 无事务且循环 save 后调用 `reconcileImportStaging`。

4. **Wave 30 未提交脱敏实现读取的参数与前端/审计字段不一致（实际脱敏区域错误）**
   - `CatalogInventoryMediaController.java:626` 读取 `body.get("regions")`，但 `src/api/fieldtwinApi.ts:637-640` 只发送 `{ blurRegionsJson }`（调用方 `src/pages/WarrantyWorkbenchPage.tsx:344,370`）；因此 `:637-644` 始终落入默认左上角 120×40 像素化回退，前端指定的区域完全被忽略。
   - 同时 `:589-590` 仍把客户端 `blurRegionsJson` 原样写入 `media_redaction_records`，审计记录与实际脱敏区域不符；且 `ImageIO.read`（`:621`）对客户端上传的超大图片无像素/尺寸上限，存在解压炸弹 OOM 风险。

5. **`ensureAgreementCanonical` 写死版本与无效地理外键（规范表 SQL/数据一致性）**
   - `CanonicalWorkflowWriteService.java:581-585` 对任意 `agreementNo`（如 `AGR-CA-2027-PH01`）都生成/复用 `version_id = AGR-CA-2026-DLR001-V2[-tenant]`，且只 `INSERT IF NOT EXISTS`（`:588-614`），协议后续状态/条款变化不会反映到规范表。
   - `:607-613` 向 `agreement_geographical_appls.geo_id` 写入 `CA-AB`/`CA-BC`/`CA-SK`（地理编码），而租户开通在 `:522-531` 创建的 `geos.geo_id` 是 `GEO-<TENANT>-CA/AB`，引用不存在的 `geo_id`，规范表地理授权关联实际断裂。
