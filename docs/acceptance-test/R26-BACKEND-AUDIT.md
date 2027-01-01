# FieldTwin 后端只读深度缺口审计报告

审计范围：`backend/src/main/java`（18 个 Controller、4 个 Service、7 个 Seeder、config/entity/repository 全量）+ 100 张规范表读写路径扫描。全程只读，未修改任何文件。

---

## P0 — 安全 / 多租户隔离 / 核心权限缺口

### P0-1 demo-header 默认开启，可未认证冒充任意租户与角色
- `backend/src/main/java/com/fieldtwin/config/RequestContextFilter.java:44`：`@Value("${fieldtwin.auth.allow-demo-headers:true}")` 默认为 `true`；`application.yml` 与 `application-postgres.yml` 均未覆盖该开关。
- 同文件 `:82-96`：无 `Authorization` 时直接读取 `X-Tenant-Id` / `X-Persona-Id` 并写入 `RequestContext`；严格 JWT 检查（`:88`）因默认开关永不触发。
- `backend/src/main/java/com/fieldtwin/config/RequestContext.java:82-85`：上下文缺失时 fail-open 默认 `blueforce / p1`。
- `backend/src/main/java/com/fieldtwin/web/controller/AuthController.java:45` 同样默认 `allowDemoHeaders=true`；`:172-191` `/api/v1/auth/demo-accounts` 无认证返回全部账号 `userLoginId/username/tenantId/personaId/status`。
- `backend/src/main/java/com/fieldtwin/service/JwtTokenService.java:62`：HS256 默认密钥硬编码在源码（`fieldtwin-v6-hmac-sha256-signing-secret-2026-change-in-production`），yml 未覆盖，可离线伪造合法 JWT；`:138-186` 校验仅验 HMAC/exp/revoked，不校验 `alg`/`iss`/`aud`。
- `JwtTokenService.java:168-170` 解析的 `securityGroups` 在全仓无任何授权判定使用（除 `IdentityAuthAgentController.java:70` 原样回显列表）。
- `backend/src/main/java/com/fieldtwin/config/WebConfig.java:11-17`：CORS `allowedOriginPatterns("*")` 且暴露 `X-Tenant-Id`/`X-Persona-Id`，配合 demo-header 可被任意网页跨域调用。

### P0-2 数据库 FORCE RLS 对真实流量不生效（仅探针生效）
- `backend/src/main/resources/application-postgres.yml:5-6`：默认连接用户 `postgres`（PostgreSQL 超级用户，天然绕过 RLS，即使表开启 FORCE RLS）。
- 仅 `backend/src/main/java/com/fieldtwin/web/controller/GuardrailsController.java:233` 在 `/guardrails/rls-probe` 中执行 `SET LOCAL ROLE fieldtwin_app`，其余所有业务查询均以超级用户直连，100 表 FORCE RLS 对生产流量不构成隔离。
- 真实隔离完全依赖应用层 `ctx.tenantId()`（可被 P0-1 伪造）与下面 P0-3 的查询实现。

### P0-3 跨租户 IDOR 与 `blueforce` 回退（读写均受影响）
- 单主键 `findById` 无租户校验（任何租户可读写他租户数据）：
  - `WarrantyController.java:303-306`（settle/override/appeal/proxy-submit 均经此）；`submitClaimIdempotent` `:149` 全局 `findById(claimNo)`，可把 `clientSubmissionId` 写到其他租户已有索赔；`updateComplianceHold` `:194-203` 回退全局 `WC-2026-0891`。
  - `TelemetryController.java:87,112,149`：按序列号跨租户修改资产（理赔派单/围栏派单/转售终止）。
  - `ChannelFinanceController.java:189`（outbox 任意事件重推）、`:226-229`（任意协议号 verify/activate/cure/terminate/countersign）。
  - `RuleEngineController.java:167,193,215`：`BAT-2026-12-0041`/`FX-2026-1201` 固定全局单号（跨租户返回/抢占）；`reverseSettlement` 任意 `docNo` 可反向冲销他租户凭证。
  - `CatalogInventoryMediaController.java:134`（产品）、`:214`（批次）、`:248`（BOM 候选并改产品 L2 `:270-276`）、`:358-367`（跨租户扣减库存 ATP/QOH）、`:451`（媒体读取）、`:467`（媒体脱敏）。
  - `ServiceRmaPartsController.java:78,103,112,130,147,175,187,318-321`（PDI/外协/追偿/RMA/备件全链路按单号跨租户修改）；`:293-295`（EU 工单按固定单号跨租户覆盖 `tenantId`）；`:311`（custody 任意工单）。
  - `MobileSyncController.java:61,70`（队列项跨租户）；`:98-119` `createOfflineDraft` 使用客户端传入 `queueId` 作主键 `save`，可覆盖他租户同 ID 队列行。
  - `OpsGovernanceController.java:54,70,84`：按 `sessionId` 全局查询/覆盖/吊销。
- `blueforce` 回退导致他租户读到或写入 `blueforce` 业务状态：
  - 读：`RebatesController.java:40-41`、`TelemetryController.java:50-51`、`WarrantyController.java:53-54,243-244`、`RuleEngineController.java:67-69,76-78,125-128`、`CatalogInventoryMediaController.java:105,205-208,225-226,327-328`、`WarrantyRuleEngineService.java:52-54`、`RebateRuleEngineService.java:51-54`、`OemFactoryPortalController.java:99-104`、`TradeController.java:116-121`。
  - 写（更严重）：`TradeController` 写方法通过 `getTradeStateOrDefault()`（`:116-121`）解析到 `blueforce` 行后直接 `save`，他租户操作会改写 `blueforce` 的贸易状态；`OemFactoryPortalController` 同样改写 `blueforce` 的 OEM 门户行（`:99-104`）。
- `WorkspaceStateController.java:140-154`：`buildTenants()` 向任意租户返回全部租户列表（品牌/状态/经营模式）。
- `CanonicalDomainController.java:73-104`：`schema-audit` 对 100 张表做全表 `SELECT COUNT(*)`（无租户过滤），向任意调用方暴露跨租户行数。

### P0-4 服务端 RBAC 基本未落地（仅前端隐藏按钮）
- `TenantController.java:53-105`（创建租户）、`:107-128`（改模块）、`:130-156`（改脱敏策略）、`:160-174`（SUSPENDED/ACTIVE）全程无 `isPlatformOps()` 等权限校验，任意 persona 可操作。
- `OpsGovernanceController.java:43-99` 无 OPS 校验；`probeWrite`（`:69-80`）只判断 `mode==READ_ONLY`，不校验会话是否 `ACTIVE`/已过期/已吊销；服务端无 TTL 过期判定（仅在签发时校验 `<=30m`）。
- `IdentityAuthAgentController.java:74-91` 任意调用方合并任意登录；`:98-116` 无参查询返回全平台控制面绑定；`:118-143` 任意调用方可创建 `PLATFORM_OPS` 等绑定。
- `WarrantyController.java:89-109` 理赔特批无 P10 / 四眼校验（且 `:106` 硬编码第二审批人 `UL-P10-DIRECTOR`）；`:72-85` 结算、`:239-261` 批量核准、`:182-237` 合规冻结均无角色校验。
- `GuardrailsController.java:191-209` 的 `four-eyes-check` 只是比较请求体传入的两个字符串，`WarrantyController.overrideClaim` 完全未调用它；真实特批可自批。
- `RuleEngineController.java:135-157` 追加结算仅拦截 NO_PRICING 角色，无 P3/财务角色约束；`ChannelFinanceController.java:100-114` 终止经销商等无 P2 校验。

### P0-5 P7/P12 后端双盲脱敏缺失（与手册“P7/P12 downstream double-blind masking”不符）
- `RequestContext.java:20-22` `DEALER_SCOPED_PERSONAS` 仅 `p3,p4,p5`；`isDealerPersona()`（`:49-51`）等同于此集合。
- `TradeController.java:38` 仅对 `isDealerScoped()` 隐藏上游 PO/FOB/FX；P7/P12 得到完整上游字段。
- `CatalogInventoryMediaController.java:107` `maskUpstream = isDealerPersona() || p6 || eu`：P7/P12 读 `/products` 时未被脱敏，且 `standardUnitCostCad` 因非 NO_PRICING 直接返回（`:120-122`）。
- `TelemetryController.java:53-54`、`WarrantyController.java:56-58` 的经销商 RLS 同样不涵盖 P7/P12。

---

## P1 — 业务持久化 / 硬编码 / 忽略参数 / 只读种子

### P1-1 明确“收参数但不落库/不生效”
- `GuardrailsController.java:81-164` `PATCH /guardrails/claims/{claimNo}/note`：`:129-131` 仅执行 `UPDATE warranty_claims SET row_version = row_version + 1`，请求体 `note`（`:142`）只回显、从未写入任何列；F5 刷新必丢。
- `MobileSyncController.java:98-120` `POST /mobile/queue/drafts`：完全忽略 `coldOverride` 字段。
- `TelemetryController.java:143-166` `resale-transfer`：`buyerName` / `registrationNo` 只做响应回显（`:161-164`），未持久化到任何表，也未写 `fixed_asset_registrations`。
- `OemFactoryPortalController.java:38-53` `decideProxyClaim` 忽略路径参数 `claimNo`；`:57-78` `advancePoStage` 忽略 `poNo`（均只操作单行 `oem_factory_portal_state`）。
- `GuardrailsController.java:129-142` 的 note 未落库（同上）；`WarrantyController.java:89-109` 特批结果未写四眼审批记录（仅在 `CanonicalDualWriteService.java:99-116` 写一条带硬编码审批人的 override 表）。
- `CatalogInventoryMediaController.java:460-506` `redact`：未真正做 EXIF 解析/像素处理，而是写入占位字节 `"EXIF_STRIPPED_BLURRED:" + name`（`:470`）；上传时 `exifStripped` 直接信任客户端布尔（`:430`）。
- `CatalogInventoryMediaController.java:400-415` 50/20 MiB 上限只比较客户端声明的 `declaredByteSize/byteSize/sizeBytes`，**从不校验实际解码后 `contentBytes.length`**；省略或谎报声明即可绕过 HTTP 413（`:427` 还把声明值写入 `byte_size`）。

### P1-2 硬编码估算值 / 固定单号 / 静态返回
- `RebatesController.java:29,63-72` 年度配额 `1800000.00` 与三档阈值/费率硬编码，未使用库内 `annual_quotas` 或 `RebateRuleEngineService`；`:49-58` House Account 金额同时计入 `carveoutTotal` 与 `wholegoodsTotal`（未从返利基数剔除）；`:113` 硬编码 `dealerCode="DLR-001"`；`:106-124` 无幂等/重复保护，而 `RebateLedgerEntryEntity.java:19-20` 以 `invoice_no` 为主键，重复提交会 merge 覆盖原流水。
- `ChannelFinanceController.java:116-129` `check-geo-conflict` 永远返回静态 409，无任何 GiST/区域重叠查询或落库。
- `ChannelFinanceController.java:197-224` `offsetArWithRebate`：初始 AR 硬编码 `48200.00`（`:199`），`aggregateRef`/`offsetDocNo` 常量（`:209,218`），`remainingOverdueArCad` 不落库；只往 `erp_outbox_events` 写一条事件。
- `OemFactoryPortalController.java:69-76` QC 证书/唛头默认值硬编码（`QC-2026-OEM-0088`、`BF-CA-YVR-0088`）。
- `TradeController.java:109` 收货入库硬编码 `mintedSnRange="BF-LT20-2026-9001..9010"`，不按实际数量生成、也不创建 `fixed_assets` 新序列号资产；`:53-62` `convertRfqToPoSo` 不接收任何业务参数。
- `TelemetryController.java:90-91` 理赔号硬编码 `WC-OCR-2026-0942` / `WC-GPS-2026-0942`；`:115` 救援工单固定 `RECOVERY-2026-0418`；`:122` 告警主键固定 `ALM-GEO-2026-0418`（重复派单覆盖同一告警，不追加）。
- `ServiceRmaPartsController.java:230-262` 补库单固定 `PO-REPL-2026-0412`（`:233`）、固定 `estimatedValueCad=11400.00` 与固定 2 行明细（`:255-259`），忽略请求明细；`:274-304` EU 派单按场景硬编码 3 个工单号（`:288-292`），重复派单覆盖同一行；`:142-158` 仲裁 FINALIZE 仅改状态，60/40 分摊金额与结算凭证未落库；`:170-192` RMA dock/lab 仅存任意字符串状态，未写 `shipment_receipts`/危废箱等。
- `RuleEngineController.java:159-209` 月度轧差固定 `BAT-2026-12-0041` + `4190.00`；FX 结算固定 `FX-2026-1201` + `-14.20`；均用全局 `findById`（跨租户抢占同一凭证）；`:211-232` 红冲单号固定 `"REV-"+docNo`，二次冲销会撞主键/覆盖；`:135-157` `appendSettlement` 无重复/幂等/角色校验。
- `MobileSyncController.java:80-96` `sync-all` 无条件将全部队列项置 `SUBMITTED`（即便处于 409 冲突/412 过期未裁决状态），前端“未解决不可提交”仅为 UI 约束。
- `CanonicalDualWriteService.java:37-78` 双写贸易域全是硬编码 `TOL-2026-001 / OSHP-2026-001 / OPM-2026-001`、固定数量 12、单价 42500、保证金 18.50；`:82` 快照主键确定性生成 `TS-<tag>-<serial>`，每次业务动作覆盖旧快照（非追加历史）；`:196-197` 再次提权时把 `revoked_at/revoked_by_user_login_id` 清空，破坏一次性吊销审计留痕；`:205-218` 吊销无原记录时伪造插入 `blueforce` 记录。
- `WarrantyController.java:126-180` 幂等提交忽略金额入参，硬编码 `2480.00 / 1820.00 / 660.00 / riskScore 24`（`:165-168`），默认 `WC-2026-0891`（`:146-147`），不生成 `claim_line_items`、不调用规则引擎。
- `WarrantyRuleEngineService.java:47-364` / `RebateRuleEngineService.java:46-192`：仅写 `rule_evaluation_logs`（Warranty `:364`，Rebate `:175`），不回写 `warranty_claims`/`claim_line_items`/`sales_transactions`，规则裁决与真实业务表处于“并行不落业务结果”状态；两者均回退 `blueforce` 协议版本。
- `CanonicalDomainController.java:175-176` 首页脉搏硬编码 `dealerCode="DLR-001"`、`dealerName="NorthWest Rentals Ltd."`；`WorkspaceStateController.java:219,255,280,289,300,310-312` 多个固定业务 ID（`BOM-CAND-LH750K-001`、`BF-G100-2024-88412`、`ARB-2026-0419`、`UL-EU-GUEST-01`、`TRF-2026-0814`）用于水合，仅对种子数据有效。

### P1-3 100 张规范表读写路径覆盖审计（核心结论）
按 `CanonicalDomainController.CANONICAL_TABLES` 100 表逐一扫描 Java 引用（排除 Seeder 与通用 `/canonical/tables/{tableName}` 查看器）：

- **61 张表只有 `CanonicalV6TableSeeder` 种子，没有任何运行时业务读写路径**（全仓仅出现在 `CanonicalV6TableSeeder.java` 与 `CanonicalDomainController.java` 白名单/通用查看器）：
  `agreement_geographical_appls, agreement_product_appls, agreement_terms, asset_warranty_coverages, claim_assocs, claim_contents, communication_events, contact_mechs, cust_request_parties, cust_request_statuses, document_number_generators, erp_sync_outbox, facilities, facility_assocs, facility_contact_mechs, facility_locations, facility_parties, fixed_asset_idents, fixed_asset_maints, fixed_asset_registrations, geo_assocs, geos, good_identifications, integration_import_batches, integration_staging_rows, inventory_item_details, inventory_item_variances, item_issuances, lots, parties, party_contact_mechs, party_external_aliases, party_fixed_asset_assignments, party_relationships, party_roles, physical_inventories, product_categories, product_category_members, product_contents, product_facilities, product_feature_appls, product_features, product_line_module_profiles, product_maints, product_prices, return_headers, return_items, return_statuses, shipment_items, shipment_receipts, shipment_route_segments, shipment_statuses, shipments, supplier_products, time_entries, uom_conversions_dated, warranty_policy_templates, work_effort_good_standards, work_effort_party_assignments, work_effort_statuses, work_efforts`
  其中含手册明确描述业务操作的 `fixed_asset_maints`（PDI 调试档案）、`party_fixed_asset_assignments`（保管移交）、`shipment_receipts`（到货签收）、`inventory_item_variances`（盘点差异规范表）、`erp_sync_outbox`（规范出站箱）、`work_efforts`/`time_entries`（派工工时）、`parties/party_roles` 等——真实业务均落在旧 Wave 兼容表，规范表未参与。
- **5 张仅 `CanonicalDomainController.home-pulse` 只读聚合、无任何写路径**：`agreements, annual_quotas, fixed_asset_geo_points, fixed_asset_meters, geo_points`。
- **11 张仅经 `CanonicalDualWriteService` 硬编码间接写、无独立实体/业务读写接口**（仅通用查看器可读）：`claim_adjudication_overrides, identity_masking_policies, ocean_shipments, order_payment_milestones, platform_support_elevations, telematics_devices, telematics_snapshots, tenant_module_entitlements, trade_order_links, trade_rfqs, upstream_warranty_submissions`。
- **23 张有直接 JPA/Controller 业务路径**：`agent_runs, agreement_versions, claim_line_items, data_resource_blobs, data_resources, fixed_assets, inventory_items, inventory_transfers, media_redaction_records, party_identifications, platform_user_tenant_bindings, product_assocs, products, rule_evaluation_logs, sales_transactions, settlement_documents, standard_repair_times, telematics_alarms, tenants, trade_orders, user_login_security_groups, user_logins, warranty_claims`。其中 5 张仅读无写：`agreement_versions, claim_line_items, party_identifications, standard_repair_times, user_login_security_groups`；3 张仅写无列表读接口：`data_resource_blobs, inventory_transfers, media_redaction_records`。
- 另注：`CatalogInventoryMediaController.java:204-219` 的 `/lots` 操作的是旧表 `product_lots`（`ProductLotEntity`），并非规范表 `lots`；`TradeController.java:80-114` 的 `/shipments/*` 只改 `trade_orders`，不写规范表 `shipments`；`GuardrailsController.java:176` 仅在审计文本中出现 `product_prices`。

### P1-4 其他业务闭环缺口
- `IdentityAuthAgentController.java:74-91` 合并游客登录只改状态为 `MERGED`，不迁移安全组/角色、不写 `party_identifications` 时态记录、不校验目标 `UL-EU-CORP-01` 是否存在或同租户。
- `CatalogInventoryMediaController.java:350-380` 库存调拨只扣减来源库存，不增加目标库位库存，也无调拨查询接口。
- `CanonicalDomainController.java:73-104` `schema-audit` 每次请求逐表执行 100 次 `COUNT(*)`（性能与跨租户计数泄露）。
- `ServiceRmaPartsController.java:230-262` `generateMinMaxReplenishment` 全局固定单号 `findById`，他租户调用会直接得到/复用先创建者的补库单。

---

## P2 — 加固与次要问题

- `WebConfig.java:11-17` 通配 CORS 且暴露自定义租户/角色头（见 P0-1）。
- `HealthController.java:37` 无认证暴露全局 `tenantCount`。
- `RequestContextFilter.java:99-101` SUSPENDED 写锁显式豁免 `/api/v1/tenants` 与 `/api/v1/auth/`；结合 P0-4 无鉴权可绕过冻结。
- `OpsGovernanceController.java:69-80` / `93-98` 未校验会话过期时间；`CanonicalDualWriteService.java:195-197` 重提权抹掉落款审计字段。
- `JwtTokenService.java:138-186` 校验不检查 JWT header `alg`/`iss`/`aud`；`GlobalExceptionHandler.java` 仅处理 `ApiException` 与校验错误，未处理 `NumberFormatException`/`DataIntegrityViolationException` 等（如 `ChannelFinanceController.java:201`、`RuleEngineController.java:150`、`CatalogInventoryMediaController.java:356` 传非法数字或重复主键将返回 Spring 默认 500）。
- **TODO/内存状态核查**：`backend/src/main/java` 中 **无 TODO/FIXME/XXX/HACK**；**无内存业务 Map/静态缓存**（所有 `HashMap/ArrayList` 均为请求内临时变量；`RequestContext` 为 ThreadLocal 并在 `RequestContextFilter.java:114` finally 清理；静态集合仅 `CanonicalDomainController.java:31` 的白名单与 `RequestContext.java:16-22` 常量集合）。
- **静态/探针类端点（按设计为负向守卫，但非真实计算）**：`OemFactoryPortalController.java:81-97` 固定 403；`GuardrailsController.java:166-189` 固定 403 探针；`RuleEngineController.java:234-250` 固定 409 防改删；`ChannelFinanceController.java:116-129` 固定 409（此项无真实校验，已列 P1）。

---

## 结论摘要（按严重度）

1. **P0**：默认 demo-header 可无密码冒充任意租户/角色 + 默认 JWT 密钥硬编码；PG 连接使用 `postgres` 超级用户使 100 表 FORCE RLS 仅探针生效；大量 `findById` 跨租户 IDOR 与 `blueforce` 回退导致跨租户读写；Tenant/OPS/控制面/理赔特批等无服务端 RBAC（四眼校验未接入真实特批）；P7/P12 后端双盲脱敏缺失。
2. **P1**：`guardrails note` 收参不落库；多处硬编码固定单号/金额/状态；50 MiB 只信客户端声明大小、EXIF 脱敏为占位字节；规则引擎不回写业务表；**61 张规范表纯种子无业务路径** + 5 张仅只读聚合 + 11 张仅硬编码双写。
3. **P2**：CORS 通配、全局计数暴露、异常处理不完整、过期会话校验缺失；无 TODO、无内存伪造状态。

BACKEND_AUDIT_DONE
