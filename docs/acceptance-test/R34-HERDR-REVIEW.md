# HEAD 799701f 真实业务差距审计（只读）

## P0 高
1. [前端 P6] `src/pages/RoleWorkspaces.tsx:3701-3717` “保存至离线队列”仅 `setSaved`，未调 `saveOfflineDraft`/队列接口且写死 `#OF-2026-020`，刷新即丢；→ 接 `fieldtwinApi.saveOfflineDraft` + `listMobileQueue`。
2. [前端 P2] `src/pages/RoleWorkspaces.tsx:919-928` 行内“发起 30 天宽限期”仅 `setCureStarted`（同页 `:633/:646/:669` 已有真实 `runChannelAgreementCure`）；→ 统一调 `START_CURE` API 并回读状态。
3. [前端 Telemetry] `src/pages/TelemetryMonitorPage.tsx:367-375` 倒拨按钮仅 `setAnomalyMode`，但 `:405-417` 告警文案宣称“已写入 telematics_alarms”，未调用已存在的 `TelemetryController.java:153-208` 探针；→ 接 `runIotRollbackProbe`，按响应提示，禁止伪造已写入文案。
4. [前端 Telemetry 硬编码] `src/pages/TelemetryMonitorPage.tsx:37-149` 4 台设备/DTC/在线状态/GPS/质保月数全部写死；`:219-232` 仅合并 `engineHours`，`:477-879` KPI/表格/报警仍用 mock（`alarmCount` 取 mock 与 live 的 max）；→ 全量由 `GET /telemetry/assets` 驱动，失败才降级。
5. [后端] `backend/src/main/java/com/fieldtwin/web/controller/ChannelFinanceController.java:217-254` `offsetArWithRebate` 硬编码初始 AR `48200.00` 与固定 `OFFSET-2026-1201`，只写 outbox 负事件、不落真实 AR/结算余额；→ 从 AR/结算表聚合余额，生成唯一凭证并持久化。
6. [后端] `backend/src/main/java/com/fieldtwin/web/controller/RuleEngineController.java:169,179,198,208` 月末轧差固定 `BAT-2026-12-0041`/`4190.00`、FX 固定 `FX-2026-1201`/`-14.20` 与文案；→ 按租户未结凭证真实聚合计算并走唯一序列落库。

## P1 中
7. [前端 P4] `src/pages/RoleWorkspaces.tsx:2197-2208` 审核后“重置演示”仅 `setInboxStatus('PENDING')`，不回滚后端已 APPROVED 的候选/产品 L2，刷新即反跳；→ 调后端重置或删除本地重置，从 `listBomInbox`/workspace state 水合。
8. [前端 P10] `src/pages/RoleWorkspaces.tsx:5664-5668` 与 `:5729-5735` 总监 `APPROVED/REJECTED`、上诉维持/改判按钮仅 `setDecision`/`setAppealVerdict`，无 `overrideWarrantyClaim`/`settleClaim` 调用；→ 接真实理赔裁决 API 并处理失败回滚。
9. [前端 P11] `src/pages/RoleWorkspaces.tsx:6215`（INSPECTION_ON_HOLD）与 `:6291`（逐行 verdict 选择）仅 `setVerdicts`，未调 `updateRmaLab`；→ 所有 RMA 判定统一调 `/rma/inspections/{rmaNo}/lab` 并回读。
10. [前端 P12] `src/pages/RoleWorkspaces.tsx:6829` 对账确认仅 `setReconciledMemos`；`:6480` `setSimulateShortfall` 等缺口/补库态为纯本地，未接 dispute/replenishment/variance 写入；→ 接 `submitDebitMemoDispute`/补库/盘点 API 并 F5 水合。
11. [前端 EU] `src/pages/RoleWorkspaces.tsx:7151,7163` `eu-downtime-dispatch-btn` 仅 `setPdiSigned` 本地翻转，未调 `dispatchEndUserTicket`/PDI 签收；→ 改真实派单/签收 API，成功后再更新状态。
12. [前端 P6 同步] `src/pages/RoleWorkspaces.tsx:3780-3806` 冲突裁决/Wi-Fi 同步调 API 但不等待、不检查 `res.ok`，失败仍乐观显示已同步；→ 校验响应并回滚/刷新 `listMobileQueue`。
13. [前端 Telemetry] `src/pages/TelemetryMonitorPage.tsx:447-453,735-742` 围栏派单与一键理赔先本地置成功 toast 后 fire-and-forget，失败仍显示成功；→ 等响应/报错提示并刷新 `getTelemetryAssets`。
14. [后端] `backend/src/main/java/com/fieldtwin/web/controller/TelemetryController.java:98-99,125-132` 理赔号固定 `WC-OCR-2026-0942`/`WC-GPS-2026-0942`，工单/告警固定 `RECOVERY-2026-0418`/`ALM-GEO-2026-0418`，重复派单覆盖同告警且未创建真实 `warranty_claims`；→ 生成唯一编号并写理赔/工单表。
15. [后端] `backend/src/main/java/com/fieldtwin/web/controller/OemFactoryPortalController.java:38-53,57-78` `decideProxyClaim` 忽略路径 `claimNo`、`advancePoStage` 忽略 `poNo`，只改单行 portal 并硬编码 QC/唛头默认值；→ 按业务单号定位并关联 `warranty_claims`/`trade_orders`。
16. [后端] `backend/src/main/java/com/fieldtwin/web/controller/TradeController.java:53-62,109` `convertRfqToPoSo` 不接收参数；入库硬编码 `mintedSnRange="BF-LT20-2026-9001..9010"`，不创建 `fixed_assets` 新序列号；→ 按数量生成 SN 资产并落库。
17. [后端] `backend/src/main/java/com/fieldtwin/web/controller/ServiceRmaPartsController.java:265,291` 补库固定 `PO-REPL-2026-0412` 且 `estimatedValueCad=11400.00`、明细固定 2 行；→ 按 Min-Max 库存计算并写明细。
18. [后端] `backend/src/main/java/com/fieldtwin/web/controller/GuardrailsController.java:173,198` 篡改探针固定 403、四眼检查仅比较入参字符串且未接入真实 override；`CanonicalDomainController.java:175-176` home-pulse 硬编码 `DLR-001`/`NorthWest Rentals Ltd.`；→ 以真实表/流程驱动或明确标注负向探针。

## 已确认（HEAD 799701f 已修复，非缺陷）
- `TelemetryController.java:153-208` IoT 倒拨探针已含 p9/ops 权限、资产租户校验与动态读数；`OpsGovernanceController.java:96-156` expire/reactivate 已加事务与撤销不可逆守卫；`TenantController.java:45-61,128-149` 已收口租户读作用域并给 modules 加 `requireTenantScope`。
