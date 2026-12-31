# 第 06 章 · 财务账本、RMA 扣回、追偿与安全治理

> **适用角色**：P3（财务结算经理）、P11（仓库 / RMA 质检员）、P8（一级配套原厂 Co-OEM）、P9（租户 IT 管理员）、AGT（系统 Agent 主体）、OPS（SaaS 平台运维）。
> **核心场景**：Append-Only 结算账本与 ERP Outbox 幂等同步、双向 RMA 四态验真与 `DEBIT_MEMO` 扣回、外购件脱敏追偿、83/83 核心（+14 V6）`FORCE RLS` 与解耦 RBAC/账号 5 态治理、AGT MCP 流水线以及 OPS 零默认权限审计提权与跨租户 SSO 路由。

## 6.1 P3 财务结算账本与 ERP Outbox 对账

P3 财务结算经理（`/role/finance`）管理所有经 P1/P10 核准的质保 Credit Memo、Q4 阶梯返利预提以及 P11 触发的 RMA Debit Memo：

1. **Append-Only 不可变账本（11 张防篡改触发器）**：
   - 数据库层对 11 张账本与审计表挂接 `prevent_ledger_mutation()` 触发器，**物理禁止 `UPDATE` 或 `DELETE` 已入账凭证**。若发生退货冲销或 RMA 扣回，系统只允许追加一条反向 `DEBIT_MEMO` 分录，确保财务稽核 100% 可回溯。
2. **Excel 暂存导入与 ERP Outbox 幂等同步**：
   - 面对老旧经销商或 ERP 尚未直连的场景，支持通过 `integration_import_batches` 批量导入对账暂存表并自动标红异常行；
   - 向 NetSuite / SAP 等外部 ERP 推送凭证时统一走 `erp_sync_outbox` 事务发件箱，避免网络抖动造成重复入账或丢单。

![P3 财务结算不可变账本与 ERP Outbox 同步工作台](./assets/07-desktop-p3-finance-erp.png)
*图 6-1：P3 财务结算与对账工作台基线态，展示 Append-Only 结算分录、Excel 暂存对账异常行（3 条待修复）与 ERP Outbox 待推队列。*

![P3 修复暂存异常并完成 ERP Outbox 对账闭环](./assets/31-desktop-p3-finance-reconciled.png)
*图 6-2a：暂存修复与对账闭环态——点击修复 3 条暂存异常行并触发 ERP 同步后，批次状态跃迁为 `500/500 VALID · COMMITTED`，Outbox 凭证进入 `RECONCILED` 已对账态。*

- **NetSuite 同步失败凭证幂等重试（`FAILED → SENT` Exception Recovery）**：若上游 NetSuite 临时返回 `HTTP 503 TIMEOUT` 导致某笔凭证（如 `CM-2026-8839`）滞留在 `erp_sync_outbox` 失败队列，P3 点击 **「幂等重试推送」** 后，后端按 `UNIQUE (tenant_id, settlement_doc_id, erp_target)` 与 `idempotency_key` 校验防重单并重推，状态安全跃迁为绿色 **`SENT (NS-CM-491820)`**。

![P3 财务结算 erp_sync_outbox NetSuite 失败凭证幂等重试成功](./assets/67-desktop-p3-erp-outbox-retry-sent.png)
*图 6-2b：NetSuite 发件箱幂等重试——`CM-2026-8839` 经 `idempotency_key` 防重校验后由 `FAILED · HTTP 503 TIMEOUT` 跃迁为绿色 `SENT (NS-CM-491820)`。*

- **不可变账本防篡改拦截与红冲调账（`prevent_ledger_mutation()` × Append-Only Reversal）**：任何试图对已过账凭证（如 `CM-2026-4418`）执行 `UPDATE / DELETE` 的操作都会被 11 张账本表挂接的 `prevent_ledger_mutation()` 触发器直接返回 `SQLSTATE P0001` 硬拦截；需要更正金额时，P3 点击 **「开具红冲调账凭证」**，系统严格遵循会计红冲规范追加反向借项单 `REV-2026-4418 (-$630.00 CAD)` 与重算贷项单 `CM-2026-4418-R1 (+$580.00 CAD)`，保留完整不可篡改审计链。

![P3 历史过账凭证被 prevent_ledger_mutation 触发器硬拦截](./assets/110-desktop-p3-ledger-mutation-blocked.png)
*图 6-2c：P3 账本安全异常路径——尝试篡改已过账凭证 `CM-2026-4418` 时被 `prevent_ledger_mutation() (SQLSTATE P0001)` 硬拦截。*

![P3 按 Append-Only 规范追加红冲凭证与重算贷项单](./assets/111-desktop-p3-reversal-entry-posted.png)
*图 6-2d：P3 红冲调账 Happy Path——点击「开具红冲调账凭证」后，凭证台账自动追加 `REV-2026-4418 (-$630.00 CAD)` 与 `CM-2026-4418-R1 (+$580.00 CAD)` 两行新分录，原历史行纹丝不动。*

- **ERP 发件箱死信队列幂等重推（`DEAD_LETTER → REDRIVEN → RECONCILED`）**：当 `erp_sync_outbox` 中的 `OUTBOX-8839 (CM-2026-8839)` 耗尽自动重试进入死信队列（`5/5 RETRIES · HTTP 503 TIMEOUT`）后，P3 点击 **「幂等重推（Idempotent Re-Drive）」**，系统复用原幂等键 `IDEM-CM-2026-8839` 与 `UNIQUE(tenant_id, doc_id)` 约束安全重投至 NetSuite 并返回 `REDRIVEN → RECONCILED (0 DUPLICATE POSTINGS)`。

![P3 erp_sync_outbox 死信队列复用幂等键重推成功且零重复入账](./assets/122-desktop-p3-outbox-deadletter-redriven.png)
*图 6-2e：P3 死信队列幂等重推态——`OUTBOX-8839` 复用 `IDEM-CM-2026-8839` 完成重投并跃迁为绿色 `REDRIVEN → RECONCILED`，确保 ERP 零重复入账。*

- **月末多单轧差批量结算与连续单号锁（`document_number_generators · GAP_FREE_LOCKED`）**：月末关账时，P3 点击 **「执行月末多单轧差批量结算」**，系统将 `3 笔贷项单 (+$4,820.00 CAD)` 与 `1 笔 RMA 借项扣回 (-$630.00 CAD)` 自动轧差汇总为净应付 **`+$4,190.00 CAD`**，并通过租户级 `document_number_generators` 锁定连续无跳号批次编号 `BAT-2026-12-0041 (SEQ#0041 · GAP_FREE_LOCKED)`，满足财务审计连续编号合规要求。

![P3 月末多单轧差批量结算与无跳号连续单号锁定 BAT-2026-12-0041](./assets/128-desktop-p3-batch-netting-settlement.png)
*图 6-2f：P3 月末批量轧差态——展示 `3× CREDIT_MEMO (+$4,820.00)` 与 `1× RMA DEBIT_CLAWBACK (-$630.00)` 净轧差 `+$4,190.00 CAD`，并锁定无跳号序列 `BAT-2026-12-0041`。*

- **跨境多币种 `USD → CAD` 汇兑结算与已实现汇兑差异（`uom_conversions_dated`）**：面对美国一级配套原厂（如 原厂B USD 追偿单 `SUB-KB-9921 · $1,420.00 USD`）的跨境结算，P3 点击 **「锁定 USD→CAD 汇率并试算汇兑差异」**，系统依据 `uom_conversions_dated`（`BOC 2026-12-30` 即期汇率 `1.3850`）折算入账 `$1,966.70 CAD`，并与原预估汇率 `1.3950`（`$1,980.90 CAD`）自动比对，只追加生成 **`FX_REALIZED_VARIANCE (-$14.20 CAD)`** 汇兑差异分录。

![P3 多币种 USD 转 CAD 汇率锁定与已实现汇兑差异分录视图](./assets/138-desktop-p3-fx-usd-cad-settlement.png)
*图 6-2g：P3 多币种汇兑结算态——基于 `uom_conversions_dated` 锁定 `BOC 2026-12-30 · 1.3850` 即期汇率，将 `$1,420.00 USD` 折算为 `$1,966.70 CAD` 并自动追加 `FX_REALIZED_VARIANCE (-$14.20 CAD)`。*

- **60 天+ 逾期 AR 信用冻结与返利应计抵应收（`AR_CREDIT_HOLD` × `REBATE_OFFSET_AGAINST_AR` Exception Path）**：当某经销商应收账款逾期超 60 天（如 *Apex Oilfield Equipment Ltd.* 逾期 AR `$48,200.00 CAD`）时，P3 点击 **「触发 60 天逾期 AR 信用冻结」** 激活 `CREDIT_HOLD ACTIVE`——系统立即冻结该经销商的新整机发货（`shipment_hold=WHOLE_GOODS`），同时基于油田安全生产原则**保留紧急安全类质保索赔通道**（`emergency_warranty_claims=ALLOWED`）。点击 **「执行返利抵应收 (`REBATE_OFFSET_AGAINST_AR`)」** 后，账本严格按 Append-Only 规范追加一条反向抵销分录 **`OFFSET-2026-1201 (-$18,500.00 CAD)`**，将 FY26 返利应计直抵逾期 AR（剩余逾期 AR 实时重算为 **`$29,700.00 CAD`**），历史已过账凭证纹丝不动。

![P3 60天逾期 AR 信用冻结与只追加返利抵应收 OFFSET-2026-1201 结算视图](./assets/159-desktop-p3-credit-hold-rebate-offset.png)
*图 6-2h：P3 逾期信用冻结与返利抵应收 Exception Path——展示 `CREDIT_HOLD ACTIVE`（冻结整机发货但保留安全质保）与 `settlement_documents` 只追加 `OFFSET-2026-1201 (-$18,500.00 CAD)`，将逾期 AR 从 `$48,200` 净抵至 `$29,700 CAD`。*

## 6.2 P11 双向 RMA 验真与 `DEBIT_MEMO` 自动扣回

FieldTwin 基于 Apache OFBiz 的 `ReturnHeader`（区分 `CUSTOMER_RETURN` 经销商退回原厂 与 `VENDOR_RETURN` 原厂退回一级配套商）与 `ReturnItem` 建立双向 RMA 闭环（`/role/rma-inspector`）：

- **四态质检枚举（`return_items.inspection_status`）**：
  1. `VERIFIED_DEFECTIVE`（确认原厂缺陷）：正常结案，维持已核赔的 Credit Memo。
  2. `INSPECTION_ON_HOLD`（实验室复检挂起）：例如 `RMA-2026-4392`（原厂B 燃油导轨追偿件）需拆解复检，暂不触发扣回。
  3. `NO_FAULT_FOUND`（检测无故障）：自动向 P3 账本队列推送 `DEBIT_MEMO` 扣回。
  4. `NON_OEM_PART`（发现非原厂副厂件）：例如 `RMA-2026-4310`，顶部立即亮起红色横幅提示「当前有 1 件异常旧件已自动推送财务 (P3) 生成 `DEBIT_MEMO` 扣回队列」，并支持联动追踪承运 `Shipment` 与 `ShipmentReceipt` 不可变收货单。
- **职责分离（SoD）**：P11 严守 `NO PRICING` 隔离，仅提交物理质检结论，无权直接修改财务赔付金额。

![P11 仓库与 RMA 质检员双向退件验真工作台](./assets/12-desktop-p11-rma-clawback.png)
*图 6-3：P11 双向 RMA 质检工作台基线态，展示 `CUSTOMER_RETURN` / `VENDOR_RETURN` 队列、四态验真按钮与 `NON_OEM_PART` 自动推送 `DEBIT_MEMO` 扣回的实时告警。*

- **实验室复检流转（`INSPECTION_ON_HOLD` 双态闭环）**：针对挂起复检的 `RMA-2026-4392`（原厂B 燃油导轨 `VENDOR_RETURN`），质检员在页面上方的「实验室复检流转工单」核对台架 `160 MPa / 30 min` 实测数据后，可执行两条确定性路径：
  - **Happy Path（确认原厂制造缺陷 `VERIFIED_DEFECTIVE`）**：解除挂起，`return_statuses` 闭环为 `RETURN_COMPLETED`，自动放行 原厂B 代位追偿（`SUB-KB-9921`）结案，顶部扣回横幅维持 1 件异常旧件；
  - **Exception Path（判定无故障 `NO_FAULT_FOUND` 触发扣回）**：写入 `inspected_by_user_login_id = P11_LAB_EDM` 与 `inspected_at`（满足 DDL 非空约束）、推进 `return_items.row_version = 2`、追加不可变 `return_statuses` 审计流水（受 `trg_return_statuses_append_only` 保护），并将顶部红色扣回横幅实时递增为 **「2 件异常旧件已自动推送财务（P3）生成 `DEBIT_MEMO` 扣回队列」**。

![P11 实验室复检流转 VERIFIED_DEFECTIVE 解除挂起并放行原厂B 追偿结案](./assets/56-desktop-p11-lab-verified-defective.png)
*图 6-3a：P11 实验室复检 Happy Path——`RMA-2026-4392` 确认制造缺陷（`VERIFIED_DEFECTIVE`）并闭环为 `RETURN_COMPLETED`，放行 原厂B 追偿结案，不触发额外扣回。*

![P11 实验室复检流转 NO_FAULT_FOUND 并递增 DEBIT_MEMO 扣回队列](./assets/40-desktop-p11-lab-nofault-clawback.png)
*图 6-3b：P11 实验室复检 Exception Path——`RMA-2026-4392` 从 `INSPECTION_ON_HOLD` 跃迁为 `NO_FAULT_FOUND`，写入 `P11_LAB_EDM` 与 `row_version=2`，顶部自动更新为 2 件异常旧件排队生成 `DEBIT_MEMO` 扣回单。*

- **30 天超期未寄回与收货破损短装差异追缴（`shipment_receipts` Exception Path）**：当高值旧件（如 `RMA-2026-0842`）超过 30 天仍未寄回或在到货核验（`SHP-2026-0842 / RCPT-2026-0831`）中出现运输破损/短装（`quantity_accepted=0 / quantity_rejected=1`）时，系统自动沿 `return_statuses` 推进至 `OVERDUE_30D_OR_TRANSIT_DAMAGE → OVERDUE_CLAWBACK_QUEUED` 并向 P3 推送 `DEBIT_MEMO` 追缴队列，同时在 P11 视图严守 `NO PRICING` 零金额泄露边界。

![P11 30天超期未寄回与收货破损差异触发自动追缴且严格隐藏金额](./assets/123-desktop-p11-overdue-receipt-clawback.png)
*图 6-3c：P11 超期与收货差异 Exception Path——展示 `RMA-2026-0842` 的 `shipment_receipts` 拒收差异（`quantity_rejected=1`）流转 `OVERDUE_CLAWBACK_QUEUED` 并递增 P3 扣回队列，全程严守 `NO PRICING`。*

- **双向 RMA 多段物流路由追踪（`return_headers × shipment_items × shipment_route_segments × shipment_statuses`）**：针对需跨省中转并最终回寄一级配套原厂（Co-OEM）的高值核心件（如 `SHP-2026-4392 · 1 PC · 18.4 KG`），P11 点击 **「查看多段 RMA 物流路由」** 可完整追踪三段物理承运轨迹（`Leg 1: Grande Prairie Dealer → Edmonton Hub` / `Leg 2: Edmonton Hub → Apex QA Lab` / `Leg 3: Apex QA Lab → 原厂B Ontario Co-OEM`），全程仅呈现物理路由、状态、件数与运单号，严守 `NO PRICING`。

![P11 双向 RMA 多段物流路由追踪面板且严格隐藏金额](./assets/145-desktop-p11-rma-multi-leg-shipment-route.png)
*图 6-3d：P11 多段 RMA 物理物流追踪——展示 `shipment_route_segments` 三段承运状态与 `shipment_items` 件数/毛重校验，严守 `NO PRICING` 隔离。*

- **收货码头序列号不符拦截与危废/油污旧件隔离（`DOCK-SCAN-2026-0419 · SN_MISMATCH_BLOCKED / HAZMAT_QUARANTINE` Exception Path）**：在桌面端 RMA 收货码头环节，质检员扫码比对发运清单序列号（`PH-G100-2024-88412`）与实收铭牌（`PH-G100-2023-77105`），发现不符时可一键触发 **`SN_MISMATCH_BLOCKED`** 拦截入库（与移动端 P11 扫码齐平）；若返厂旧件存在机油泄漏或蓄电池危废风险，点击 **「转入危废隔离仓」** 即刻转入隔离库位 **`BIN-HAZ-04`** 并生成隔离记录 **`QR-2026-0118 (HAZMAT_QUARANTINE)`**，全程严格遵循 **`NO PRICING`**（0 个金额符号）。

![P11 桌面端收货码头序列号比对与危废油污隔离仓 BIN-HAZ-04 视图（NO PRICING）](./assets/170-desktop-p11-dock-sn-mismatch-hazmat.png)
*图 6-3e：P11 收货码头危废隔离与序列号比对 Exception Path——展示 `DOCK-SCAN-2026-0419` 序列号核对与 `HAZMAT_QUARANTINE (BIN-HAZ-04 · QR-2026-0118)`，严守 `NO PRICING`。*

## 6.3 P8 一级配套原厂（Co-OEM）脱敏追偿

当故障件属于外购核心总成（如 原厂B 柴油发动机、原厂C 发电机头），确定性引擎在理赔核定阶段依据 `pass_through_routing_action` 自动路由生成面向一级配套原厂（P8，`/role/oem-subrogation`）的追偿包：

- **脱敏边界（`NO PRICING` + `OEM_INTERNAL` 隔离）**：向 P8 导出的追偿包（含 3D 定位、小时表照片、序列号与 `VENDOR_RETURN` RMA 运单）自动剥离终端租赁客户身份、经销商商业折扣以及标注为 `OEM_INTERNAL` 的原厂内部审校批注，保障商业机密不外泄。
- **三态追偿交互流转**：原厂B 追偿审核员可在门户内对每笔追偿单执行 **`待追偿 (AWAITING_RECOVERY)` → `核准追偿赔付 (RECOVERY_APPROVED)`** 或 **异常路径：`提出争议 · 要求寄回旧件 (DISPUTED_REQUEST_CORE)`**，触发 `VENDOR_RETURN`（如 `RMA-2026-4392`）强制回寄核心旧件至 原厂B 实验室。

![P8 一级配套原厂脱敏追偿门户：待原厂B 确认回款基线态（AWAITING_RECOVERY）](./assets/33-desktop-p8-kubota-subrogation.png)
*图 6-4a：P8 一级配套原厂（原厂B）初始基线态（`待原厂B 确认回款`），展示 `KB-V3800-FR09` 高压共轨燃油导轨故障明细与 `1,842.4 HRS · OCR 99.4%` 小时表证据，并自动剥离主机厂返利、经销商结算价与人工覆写额。*

![P8 一级配套原厂脱敏追偿门户：确认代位追偿赔付（Happy Path）](./assets/41-desktop-p8-kubota-approved.png)
*图 6-4b：P8 一级配套原厂（原厂B）Happy Path——点击「确认追偿赔付」后进入 `RECOVERY_APPROVED` 绿色闭环态，自动通知主机厂财务（P3）核销应收追偿单，全程保持 `NO PRICING` 与终端客户屏蔽边界。*

![P8 一级配套原厂脱敏追偿门户：争议并要求寄回旧件（Exception Path · DISPUTED_REQUEST_CORE）](./assets/88-desktop-p8-kubota-disputed-core.png)
*图 6-4c：P8 一级配套原厂（原厂B）Exception Path——点击「争议：要求寄回旧件复检」后进入 `DISPUTED_REQUEST_CORE` 红色争议态（徽章切换为 `争议 · 需寄回 VENDOR_RETURN`），自动联动 P11 生成发往 `FAC-COEM-KB-ON` 的 `VENDOR_RETURN`（`RMA-2026-4392`）。*

- **反报价部分追偿折让分摊（`PARTIAL_RECOVERY` · 70%/30% Split）**：当 原厂B 提出折让分摊结案（如索赔原额 `$1,420.00 CAD` → 原厂B 认赔 70% `$994.00 CAD`、主机厂吸收 30% `$426.00 CAD` 并豁免旧件回寄）时，点击 **「原厂B 70% 折让分摊」** 可实时预览 `communication_events` 双边协商记录（`COMM-2026-0918` / `COMM-2026-0919`）与 `settlement_documents` 双分录拆分（`SUBROGATION_RECOVERY_CREDIT +$994.00 CAD` + `MANUFACTURER_ABSORBED_VARIANCE $426.00 CAD`）。

![P8 一级配套原厂B 70%/30% 折让分摊与协商拆分预览](./assets/120-desktop-p8-kubota-partial-recovery.png)
*图 6-4c2：P8 部分追偿折让分摊态（`PARTIAL_RECOVERY`）——完整呈现 70% 追偿贷记、30% 厂商吸收差异、`communication_events` 协商轨迹与双边 `settlement_documents` 拆分明细。*

- **双边反报价与独立实验室复检协商闭环（`SUBROGATION_NEGOTIATION` Exception Path）**：在 70%/30% 折让分摊卡片中，若一级配套原厂（Engine OEM）对分摊比例存在异议，可点击 **「发起反报价协商」** 提出 **「50% / 50% 反报价」**（`COUNTER_OFFER_50_50_PROPOSED · PENDING_HOST_OEM`）或 **「要求独立实验室复检」**（`LAB_RETEST_REQUESTED`），系统以 Append-Only 方式向 `communication_events` 追加 `COMM-2026-0920` 且不篡改原过账分摊行；同时明确脱敏边界为 **`经销商批发与零售定价已脱敏 — 仅保留追偿分摊计算基准`（`SUBROGATION_SPLIT_BASIS_ONLY`）**，杜绝经销商商业底价外泄。

![P8 一级配套原厂发起 50%/50% 反报价协商与脱敏边界说明](./assets/161-desktop-p8-counter-offer-negotiation.png)
*图 6-4c3：P8 双边反报价协商 Exception Path——展示 `COUNTER_OFFER_50_50_PROPOSED (PENDING_HOST_OEM)` 只追加协商记录（`COMM-2026-0920`）与 `PRICING REDACTED · SUBROGATION_SPLIT_BASIS_ONLY` 脱敏边界声明。*

- **脱敏证据 ZIP 一键导出（Phase-1 邮件/离线协同模式）**：在未开通直连 EDI 的早期协同阶段，原厂B 追偿审核员在 `AWAITING_RECOVERY` 状态下点击右上角 **「导出脱敏证据 ZIP」**，按钮即时切换为绿色 **`已导出证据 ZIP`**，导出包内仅包含 `KB-V3800-FR09` 配件明细、故障码 `SPN-157 FMI-18` 与 `1,842.4 HRS` 小时表 OCR 证据，严格剔除主机厂返利、经销商结算价与人工覆写额。

![P8 一级配套原厂脱敏证据 ZIP 一键导出态](./assets/85-desktop-p8-kubota-export-sanitized-zip.png)
*图 6-4d：P8 脱敏证据 ZIP 导出态——点击导出后按钮切换为绿色 `已导出证据 ZIP`，在 `AWAITING_RECOVERY` 状态下完成离线脱敏取证包下载，全程坚守 `NO PRICING` 与 `OEM_INTERNAL` 隔离边界。*

- **僵局绑定仲裁升级与多理赔终局追偿结算（`ARB-2026-0419 · ARBITRATION_FINAL_LOCKED`）**：当双边 70/30 折让与 50/50 反报价协商陷入僵局时，P8 可将 3 笔关联 原厂B 启动马达理赔（追偿分摊基准合计 `$3,840.00 CAD`）一键升级至绑定仲裁（`IN_ARBITRATION`），并在仲裁员下达终局比例（`60% Co-OEM $2,304.00 CAD / 40% OEM $1,536.00 CAD`）后锁定不可变只追加 `settlement_documents` 结算批次（`SUB-ARB-2026-0419-A/B · ARBITRATION_FINAL_LOCKED`），全程严守 **`Dealer Wholesale & Retail Pricing Redacted — Subrogation Split Basis Only`** 脱敏红线。

![P8 一级配套原厂僵局绑定仲裁升级与多理赔终局追偿结算锁定视图](./assets/175-desktop-p8-binding-arbitration-locked.png)
*图 6-4e：P8 终局仲裁与批量追偿结算态——完成 `ARB-2026-0419` 60/40 绑定裁决并锁定 3 笔关联理赔的只追加 `settlement_documents` 批次（`ARBITRATION_FINAL_LOCKED`），严守经销商底价脱敏边界。*

## 6.4 P9 租户 IT 治理：`FORCE RLS`、连接器探活与外协账号即时熔断

P9 租户系统管理员（`/role/it-admin`）被严格限定在单一 `tenant_id` 内，与 SaaS 平台运维（OPS）完全物理隔离：

1. **安全底盘健康度总览**：集中核验 `83 / 83` 核心租户表与 `14 / 14` V6 增量表全面启用读写分离 `FORCE RLS`（全库 **100 表 + 1 视图**，04 核心 332 条离散策略，`0 FOR ALL`，54 租户内部独占写 + 23 伙伴/收件方受控写 + 6 现场追加）、12 个数据库守卫触发器、12 张 `row_version` 乐观锁表及零 LLM 确定性引擎回归状态。
2. **连接器健康探活（Happy Path）**：点击右上角 **「探活连接器」** 后，按钮即时刷新为 **`已探活 · 142ms`**，实时呈现 `NetSuite ERP (AR / Credit Memo) 在线 · 延迟 180ms`、`Azure Entra SSO (SAML 2.0) 已连接`，以及 Phase-2 规划中的 `原厂B Subrogation EDI（暂用 ZIP 导出）` 与 `Generator Telematics IoT（暂走 OCR）` 状态。
3. **外协账号即时熔断与解耦 RBAC / 5 态账号生命周期（`user_login_security_groups` / `user_logins` / `party_identifications`）**：P9 在新增的「账号生命周期、解耦授权矩阵与可验证证照」卡片中，可在 `ACTIVE` / `INVITED` / `SUSPENDED` / `REVOKED` / `MERGED` 五态间切换验证（含游客扫码账号 `guest_qr_88412` 升级合并至正式账号并保留 `superseded_by_user_login_id` 审计链），同时将授权边界（`scope_party_id`、`can_view_pricing`、策略档位，严守 P9 `NO PRICING`）从商业关系 `party_relationships` 彻底解耦，并支持 `party_identifications`（WCB/COR 证照）到期自动阻断派工。

![P9 租户系统管理员单租户 FORCE RLS 健康基线与连接器探活（142ms）](./assets/83-desktop-p9-it-admin-connectors-healthy.png)
*图 6-4d：P9 租户 IT 治理 Happy Path 基线态——点击「探活连接器」后返回 `已探活 · 142ms`，右侧展示 NetSuite ERP 与 Azure Entra SSO 健康连通状态，左侧展示 `83/83 (+14 V6) FORCE RLS` 与 `12 TRIGGERS` 安全底盘，与第 01 章图 1-3 外协熔断态构成完整双态闭环。*

4. **跨租户 `FORCE RLS` 与乐观锁自检探针**：P9 点击 **「运行跨租户 RLS 隔离探针」** 可实时执行三组数据库隔离探针——验证 `SET LOCAL app.tenant_id = 'APEX'` 查询竞品租户返回 `0 rows`、`SET LOCAL app.scoped_party_id = 'DEALER_A'` 跨主体查询友商理赔单返回 `0 rows`，以及陈旧版本 `If-Match: v3 vs v4` 精准返回 `HTTP 412 Precondition Failed`。

![P9 运行跨租户 FORCE RLS 隔离与乐观锁探针自检通过](./assets/102-p9-rls-isolation-probe.png)
*图 6-4e：P9 跨租户 RLS 隔离与乐观锁探针结果——确认 `83 / 83 CORE + 14 / 14 V6 VERIFIED`、`0 rows leaked` 与 `HTTP 412 Precondition Failed` 乐观锁防并发覆写均正常工作。*

![P9 解耦授权矩阵、5 态账号 MERGED 生命周期与 WCB/COR 证照到期阻断（严守 NO PRICING）](./assets/218-p9-decoupled-rbac-5state-and-party-ids.png)
*图 6-4e2：P9 第三人称身份与解耦授权治理卡片——展示 `user_login_security_groups`（`scope_party_id=DEALER_A` / `TIER_L1_CAP`）、5 态账号（`MERGED` 游客合并留痕）与 `party_identifications`（WCB/COR 到期触发 `HOLD_PENDING_RENEWAL`），全程严格 NO PRICING。*

5. **Phase-2 IoT CAN-Bus 遥测小时表接入与倒拨防舞弊校验（`fixed_asset_meters`）**：P9 点击 **「模拟 IoT CAN-Bus 遥测倒拨检测」**，可验证当权威 CAN-Bus 遥测（`source_type = 'IOT_CANBUS'`）已上报 `1,842.4 HRS` 时，任何人工提交的异常低读数（`1,210.0 HRS · MANUAL_OCR · -632.4 HRS`）都会立即触发红色 **`METER_ROLLBACK_BLOCKED`** 硬拦截并推送 P1 异常审计队列（严守 P9 `NO PRICING`）。

![P9 Phase-2 IoT CAN-Bus 遥测小时表与人工低读数倒拨拦截告警](./assets/131-desktop-p9-iot-canbus-rollback-alert.png)
*图 6-4f：P9 Phase-2 IoT 遥测防舞弊校验——权威 CAN-Bus `1,842.4 HRS` 自动拦截人工低报 `1,210.0 HRS` 并返回 `METER_ROLLBACK_BLOCKED`，全程严守 `NO PRICING`。*

6. **租户组织、仓网与最小权限映射拓扑（`party_relationships × facility_assocs × facility_locations × user_logins × work_effort_party_assignments`）**：P9 点击 **「查看租户仓网拓扑」** 可在单一 `tenant_id` 内直观核查「`示范总代B OEM → 经销商A HQ → Red Deer 中心库 (BIN-A3) → 服务车 TRK-04`」组织与多级仓网隶属关系，以及 `ACTIVE USER_LOGINS` 与外协技师 `sub_tech_09` 的单机派工授权边界（`PRTYASGN_ACCEPTED`），严守 `NO PRICING`。

![P9 单租户组织仓网拓扑与外协最小权限映射视图](./assets/146-desktop-p9-org-facility-topology.png)
*图 6-4g：P9 租户组织与仓网拓扑治理——集中核查 `party_relationships`、`facility_assocs`、`facility_locations`、`user_logins` 与 `work_effort_party_assignments` 映射，全程零金额泄露。*

7. **仓库通讯路由与场站值守干系人目录（`contact_mechs × party_contact_mechs × facility_contact_mechs × facility_parties`）**：P9 点击 **「查看仓库通讯与值守目录」** 可在单一租户内维护所有关键场站（Red Deer 中心库 `FAC-AB-REDDEER-14`、Edmonton OEM 质检仓 `FAC-OEM-RMA-EDM`、原厂B Ontario 一级配套返修中心 `FAC-COEM-KB-ON`）的物理收发货地址、紧急调度电话、RMA 回执邮箱及场站负责人绑定关系，支撑多段 RMA 物流与工单派发精准触达，全程严守 `NO PRICING`。

![P9 仓库通讯地址与场站值守干系人路由目录视图（NO PRICING）](./assets/156-desktop-p9-facility-contacts-routing.png)
*图 6-4h：P9 通讯路由与值守目录——集中展示 `contact_mechs × party_contact_mechs × facility_contact_mechs × facility_parties` 绑定关系，全程严格执行 `NO PRICING`。*

## 6.5 AGT 系统主体与 Stdio MCP Server 流水线

AGT（`party_class = SYSTEM_AGENT`，`/role/system-agent`）代表 FieldTwin 的后台 AI 预审与外部 MCP 工具暴露面（支持通过 `npm run mcp:server` 以零依赖 Stdio JSON-RPC 2.0 接入 Codex 等外部 Agent）：

- **四步可审计流水线**：`01·OCR` 铭牌与小时表识别 → `02·RULES` 加载生效协议切片执行双维在保与保养校验 → `03·SRT` 工时与差旅费封顶计算 → `04·AUDIT` 写入不可变 `rule_evaluation_logs` 快照。
- **条款溯源比对闸门（`clause_provenance_json`）**：左侧展示原件 PDF 页码与逐字摘录（如 `PAGE 7 §4.2(B)` 极寒 `-25°C` 额外工时条款），右侧展示编译后的确定性 Schema `v1.1.0` JSON，状态严格锁定为 `DRAFT (LOCKED)`，必须经人类点击 **「核验通过 (VERIFIED)」** 或 **「人工修订 (HUMAN_OVERRIDDEN)」** 后才允许进入激活流。

![AGT 系统主体流水线与条款溯源比对闸门](./assets/15-desktop-agt-mcp-pipeline.png)
*图 6-5a：AGT 系统主体工作台锁定态（`PENDING_REVIEW / DRAFT (LOCKED)`），展示四步预审流水线与 `clause_provenance_json` 原文 PDF 摘录 vs. Schema `v1.1.0` JSON 的双栏人工核验闸门。*

![AGT 系统主体条款溯源人工核验通过（VERIFIED）解锁激活闸门](./assets/80-desktop-agt-clause-verified.png)
*图 6-5b：Happy Path 核验通过态——人类核对原文 PDF 与 Schema `v1.1.0` JSON 无误后点击「核验通过 (`VERIFIED`)」，徽章跃迁为绿色 `VERIFIED · READY → ACTIVE`，写入 `reviewed_by_user_login_id` 与 `reviewed_at` 并放行协议发布为 `ACTIVE`。*

![AGT 系统主体条款溯源人工修订解锁（HUMAN_OVERRIDDEN）](./assets/50-desktop-agt-clause-human-overridden.png)
*图 6-5c：人工修订解锁态——若发现 AI 提取参数需微调，点击「人工修订 (`HUMAN_OVERRIDDEN`)」后徽章切换为绿色 `HUMAN_OVERRIDDEN · READY → ACTIVE`，`agent_runs` 审计表同步写入 `reviewed_by_user_login_id = P2_MCHEN (OVERRIDDEN)`。*

- **只读 MCP 沙箱越权写库硬拦截（`BLOCKED_BY_GUARDRAIL` Security Exception Path）**：点击右上角 **「测试 AI 越权写库拦截」** 可模拟大模型试图绕过确定性引擎直接执行 `UPDATE settlement_documents`——Read-Only MCP Tool Sandbox 立即返回 `HTTP 403 / MCP_TOOL_READ_ONLY_VIOLATION`（`0 rows mutated`），并在 `agent_runs` 审计表顶部实时追加 `BLOCKED_BY_GUARDRAIL` 记录（`reviewed_by_user_login_id = SYSTEM_POLICY_GUARD`），从工程底盘守死「AI 只建议、确定性代码裁决、人工签批」铁律。

![AGT 只读 MCP 沙箱 403 拦截 AI 越权写库并实时追加 agent_runs 审计记录](./assets/121-desktop-agt-readonly-guardrail-blocked.png)
*图 6-5d：AGT 安全异常路径——LLM 越权写库被 Read-Only MCP Tool Sandbox 返回 `HTTP 403 / MCP_TOOL_READ_ONLY_VIOLATION` 零写入拦截，并实时记入 `agent_runs` 不可变审计日志。*

## 6.6 OPS SaaS 平台运维：零默认权限与限时提权审计

OPS（`/role/platform-ops`）严格遵守 **「零默认租户数据权限」** 原则：
- **默认态（Zero-Access Baseline）与跨租户 SSO 路由（`platform_user_tenant_bindings`）**：OPS 仅能查看平台级集群指标（`活跃 OEM 租户 12`、`读写分离 FORCE RLS 83/83 (+14 V6)`、`临时工单提权会话 0`），顶部明确标红 `默认零业务数据权限`，物理隔离于任何租户的合同、理赔或客户明细；同时通过 `04b` 控制面专属的 `platform_user_tenant_bindings` 面板管理多租户 SSO 登录路由与 `PLATFORM_OPS` 平台角色物理隔离（租户业务库 `04` 零 `PLATFORM_OPS` 污染）。
- **限时提权（Exception Path）**：当租户提交正式支持工单（例如 `TICKET-2026-0412`）请求排障时，OPS 必须关联审批工单号点击开启 **30 分钟限时只读提权窗口**，界面立即亮起 `AUDIT LOGGED` 审计横幅并倒计时，到期自动回收权限，全过程操作轨迹强制落盘留痕。

![OPS 平台运维默认零业务数据权限基线态](./assets/75-desktop-ops-zero-access-default.png)
*图 6-6a：OPS 平台运维默认基线态——顶部标红 `默认零业务数据权限` 且 `临时工单提权会话 = 0`，仅开放平台级多租户健康监控与工单提权入口。*

![OPS 平台运维 30 分钟限时只读提权激活态](./assets/35-desktop-ops-elevation-active.png)
*图 6-6b：OPS 平台运维工作台激活 `TICKET-2026-0412` 30 分钟限时只读提权后的实时状态，明确标注 `AUDIT LOGGED` 审计约束与到期自动回收机制。*

- **Phase-2 控制面双重数据库硬护栏（Exception Paths）**：依据 `docs/architecture/04b-platform-control-plane-ddl-phase2.sql`，OPS 控制台内置两项实时安全拦截验证与底部只追加审计流水表（`platform_support_elevations`）：
  1. **超 30 分钟提权硬拦截（`chk_elevation_max_30m`）**：尝试申请 `60 分钟` 提权时，数据库 CHECK 约束立即返回 `SQLSTATE 23514` 拒绝创建会话并记录 `BLOCKED` 审计行。
  2. **只读会话越权写入拦截（`guard_platform_support_elevation_mutation()`）**：即使处于已授权的 `TICKET-2026-0412` 提权期内，任何尝试对租户业务表执行 `UPDATE / DELETE` 或导出返利台账的操作都会被触发器直接返回 `HTTP 403` 硬拦截并写入不可篡改告警日志。

![OPS 超 30 分钟提权请求被 chk_elevation_max_30m 硬拦截](./assets/107-ops-over-30m-cap-blocked.png)
*图 6-6c：OPS 安全异常路径 1——尝试申请 60 分钟提权时被 `chk_elevation_max_30m`（`SQLSTATE 23514`）硬拦截，底部 `platform_support_elevations` 审计流水同步记录 `TICKET-2026-0499 · BLOCKED`。*

![OPS 只读提权会话越权写入被数据库触发器 403 硬拦截](./assets/108-ops-readonly-write-blocked.png)
*图 6-6d：OPS 安全异常路径 2——在 `READ_ONLY_AUDIT` 激活会话中尝试越权修改理赔单或导出返利台账时，被 `guard_platform_support_elevation_mutation()` 返回 `HTTP 403` 硬拦截并只追加落盘审计日志。*

- **工单限时提权 TTL 自动到期与一次性撤销触发器护栏（`platform_support_elevations`）**：OPS 运维台支持交互演练 `TICKET-2026-0412` 的 30 分钟 TTL 生命周期（`ACTIVE 29m → EXPIRING 02m → EXPIRED 00m Auto-Closed`）以及主动提前撤销（写入 `revoked_at` 与 `revoked_by_user_login_id = OPS_JMORGAN` 置为 `REVOKED`）；若对已撤销工单再次发起重复撤销，数据库触发器 `guard_platform_support_elevation_mutation()` 立即返回 **`Only one-time revocation allowed — HTTP 409`** 硬拦截，确保审计记录严格一次性不可篡改。

![OPS 工单提权 TTL 倒计时到期与一次性撤销重复触发 HTTP 409 拦截视图](./assets/173-desktop-ops-elevation-ttl-revocation.png)
*图 6-6e：OPS 提权 TTL 与一次性撤销护栏——展示 `TICKET-2026-0412` 撤销留痕（`REVOKED`）及二次重复撤销触发 `guard_platform_support_elevation_mutation(): Only one-time revocation allowed — HTTP 409` 硬拦截。*


![OPS 控制面跨租户 SSO 登录路由与 PLATFORM_OPS 物理隔离视图](./assets/219-ops-cross-tenant-sso-bindings.png)
*图 6-6f：OPS 平台控制面 `platform_user_tenant_bindings`（`04b` DDL）——展示 `PLATFORM_OPS` 唯一归属控制面（租户业务库 `tenant_db_rows=0`）及跨租户 SSO 会话重签 `app.tenant_id` / `app.scoped_party_id` 机制。*
- **SaaS 新租户原子化开通、409 租户码冲突与 `ACTIVE` ↔ `SUSPENDED` 只读冻结（Round 42 · Control Plane Only）**：OPS 可通过「SaaS 新租户原子化开通向导」选择租户商业模式（`DEALER_OPERATOR` / `MASTER_DISTRIBUTOR` / `DIRECT_OEM`）与品类预设（`utv_dealer` / `light_tower_mvp` / `tire_minimal` / `full_enterprise`），在单事务内原子落库 `tenants` → `parties`/`party_roles` → 首个 P9 `user_logins`/`user_login_security_groups` → `platform_user_tenant_bindings` → `tenant_module_entitlements` → `tenant_partner_masking_policies`（严格 `NO PRICING` 且零业务明细）。两条异常路径同样内置可交互验证：
  1. **租户码冲突拦截（`HTTP 409 CONFLICT`）**：提交已存在的 `tenant_code`（如 `blueforce`）时，唯一约束 `UNIQUE (tenants.tenant_code)` 立即回滚整笔 6 表开通事务（`0 partial rows created`）。
  2. **租户欠费/合规只读冻结（`tenants.status = SUSPENDED`）**：OPS 点击「只读冻结」将目标租户切至 `SUSPENDED` 状态，拦截该租户全部 `INSERT/UPDATE/DELETE` 写事务（`HTTP 423 LOCKED`），同时保留只读合规审计导出，支持随时点击「恢复激活」回到 `ACTIVE`。

![OPS SaaS 新租户原子化开通成功回执与活跃租户矩阵](./assets/222-desktop-ops-tenant-provisioned.png)
*图 6-6g：OPS 平台控制面 SaaS 新租户原子化开通（Happy Path）——单事务落库 `northstar-rental`（`DEALER_OPERATOR` × `utv_dealer`）6 张控制面与初始化表，并实时追加至活跃租户矩阵（全程 `NO PRICING`）。*

![OPS 租户编码 409 唯一约束拦截与 SUSPENDED 只读冻结态](./assets/223-desktop-ops-tenant-conflict-suspended.png)
*图 6-6h：OPS 平台控制面双异常路径——提交重复 `tenant_code = 'blueforce'` 触发 `HTTP 409 CONFLICT` 零写入回滚，同时将 `northstar-rental` 置为 `SUSPENDED`（`HTTP 423 LOCKED` 只读冻结）以阻止欠费或合规冻结期间的业务写入。*
