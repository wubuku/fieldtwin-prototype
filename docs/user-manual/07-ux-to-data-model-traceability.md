# 第 07 章 · UX → 规则引擎 → 数据模型双向校验矩阵

> **目的**：从本用户手册全部 15 类角色交互与桌面/移动端 UI 走查出发，反向核验 `src/domain/rule-engine/` 确定性引擎与 `docs/architecture/04-postgresql-ddl-draft.sql`（V5.4 / R41：**82 张表、81/81 `FORCE RLS`、324 条离散策略、12 守卫触发器、12 张 `row_version` 表**），确认每个界面按钮、状态流转与异常拦截均有真实的后端模型支撑，并显式标出 Phase-2 增量建议。

## 7.1 全链路 UX → 规则引擎 → PostgreSQL DDL 追踪矩阵（51 项核验）

| # | 用户手册章节 & UI 交互能力 | 对应确定性引擎 / MCP 契约 | PostgreSQL DDL 表 / 列 / 触发器（V5.4） | 核验结论 |
|---|----------------------------|---------------------------|-----------------------------------------|----------|
| 1 | 协议 `DRAFT → PROVENANCE_VERIFIED → ACTIVE` 人工激活与前版 `SUPERSEDED` 只读历史快照 | `fieldtwin_prepare_agreement_draft_diff`（禁止直激 `ACTIVE`） | `agreements` / `agreement_versions` (`status_id IN ('DRAFT','ACTIVE','SUPERSEDED')`, `EXCLUDE USING gist`, `clause_provenance_json`, `activated_by_user_login_id`, `row_version`) | **已落地** |
| 2 | 协议 30 天宽限期预警、年终 `Buy-up` 差额保底（维持 `EXCLUSIVE`）vs. 降级 `NON_EXCLUSIVE` + 取消返利（P2） | `exclusivity_quota.cure_period_days`, `allow_buy_up`, `buy_up_penalty_pct`, `non_compliance_actions` | `agreements` (`exclusivity_type IN ('EXCLUSIVE','NON_EXCLUSIVE','SEMI_EXCLUSIVE')`), `agreement_terms` | **已落地** |
| 3 | Q4 `CLIFF_RETROACTIVE` 悬崖返利、`+$400K/+$120K` 双轨冲刺与 `-$450K` 退货冲销降档 `DEBIT_MEMO CLAWBACK` | `evaluateRebateTier` (`next_tier_units_delta`, `CREDIT_RETURN` 净额扣减) | `rebate_programs`, `rebate_tiers`, `rebate_accruals`, `rebate_credit_memos` (`DEBIT_MEMO`) | **已落地** |
| 4 | 大客户直采（House Account Carve-out）50% 折算配额、排除返利基数与 3.0% 区域服务分佣 | `house_account_attainment_credit_pct`, `exclude_house_accounts_from_rebate`, `house_account_commission_pct` | `sales_transactions` (`is_house_account`), `settlement_documents` (`HOUSE_ACCOUNT_COMMISSION`) | **已落地** |
| 5 | 双维在保时钟（24 月 / 2,000h）、在库 6 月宽限与 R41 迟报 `45d > 30d` Fail-Closed 拦截 | `evaluateWarrantyAdjudication` (`stock_wait_months`, `claim_submission_window_days`) | `fixed_assets` (`pdi_date`, `manufacture_date`, `latest_meter_hours`), `warranty_claims` | **已落地** |
| 6 | >500h 缺失定期保养记录（`has_maintenance_log=false`）拒赔/复核拦截 | `exclusions.require_maintenance_log_above_hours = 500` | `product_maints`, `fixed_asset_maints` (`PREVENTIVE_500H`) | **已落地** |
| 7 | OCR 低置信度（`0.78 < 0.92`）阻断自动免审并强制转人工复核 | `approval_thresholds.min_ocr_confidence = 0.92` | `warranty_claims.ai_ocr_min_confidence`, `fixed_asset_meters.ocr_confidence` | **已落地** |
| 8 | 极寒 `-25°C`（`FIRST_LINE_P1`）与应急停井无预授权（`EX_EMERGENCY_NO_PREAUTH` → `FOUR_EYES_P10`）双例外策略 + `480km > 400km` 差旅封顶 | `evaluateExceptionPolicy`, `travel_reimbursement.max_round_trip_km = 400` | `rule_evaluation_logs`（不可变快照）, `data_resources`（证据类型枚举） | **已落地** |
| 9 | SRT 标准工时截断、配件加价率、P5 新建草稿整机报修硬拦截（`WHOLE_UNIT_CLAIM_FORBIDDEN`） | `evaluateWarrantyAdjudication` (`parts_markup_pct`, `allow_whole_unit_claim=false`) | `claim_line_items`, `product_assocs` (SRT 基线) | **已落地** |
| 10 | 60 天 / 200 小时同机同件返修（Comeback）命中升级复核 | `evaluateWarrantyAdjudication` (`FLAG_FOR_HUMAN_REVIEW` / `PENDING_HUMAN_REVIEW`) | `warranty_claims` (`fixed_asset_id`, `failed_product_id`, `status`) | **已落地** |
| 11 | 15 天单次申诉（`APPEALED` 1/1 首次受理与二次申诉拦截） | `evaluateAppealEligibility` + `fieldtwin_prepare_claim_appeal_packet` | `warranty_claims` (`appeal_count`, `status='APPEALED'`) + `APPEALED` 离散 RLS 策略 | **已落地** |
| 12 | 经销商禁止越权修改理赔金额与状态 + 前端 `RouteGuard` 越权路由拦截 | 确定性引擎权限校验 + RBAC 路由守卫 | `guard_warranty_claim_dealer_mutation()` 数据库触发器 | **已落地** |
| 13 | 超 `$250 CAD` 四眼复核（`P10 ≠ P1`）与三态驳回补证 | `approval_tier` 分级门禁 | `warranty_claims` (`reviewed_by_user_login_id`, `second_approved_by_user_login_id`) | **已落地** |
| 14 | 统一 `Product × ProductAssoc` L0→L3 与理赔反哺 BOM 一键晋级 `L0 → L2` | L0 `fallback_policy` | `products`, `product_categories`, `product_assocs` (`from_date`, `thru_date`, `mesh_binding_json`) | **已落地** |
| 15 | 零 S3 PostgreSQL `BYTEA` 3D 资产与 `OEM_INTERNAL` 脱敏 | `GET /api/v1/products/:id/twin-manifest` | `data_resources` (`BYTEA STORAGE EXTERNAL`, `visibility_scope='OEM_INTERNAL'`) | **已落地** |
| 16 | 在库设备转入经销商自持租赁设备池（`IN_DEALER_STOCK → IN_RENTAL_FLEET`）立即锁死质保时钟（P5） | `coverage_clock.rental_fleet_auto_start = true` | `fixed_assets` (`lifecycle_status = 'IN_RENTAL_FLEET'`), `party_fixed_asset_assignments` (`role_type_id = 'RENTAL_HOUSE'`) | **已落地** |
| 17 | 经销商 `< $75K CAD` 最低常备备件违约监控（P12） | `agreement_rules.minimum_parts_stock` | `agreement_terms` (`minimum_parts_stock`), `inventory_items` | **已落地** |
| 18 | 外协技师单机最小权限隔离（Mobile P6 Subcontractor） | RBAC + 单机作用域过滤 | `user_logins` / `party_roles` (`is_subcontractor`), `work_effort_party_assignments`, `party_fixed_asset_assignments` | **已落地** |
| 19 | 离线同步幂等、小时表冲突裁决清零（`409 Conflict`）与全局 Agent 抽屉陈旧版本拦截（`412 STALE_ROW_VERSION`） | 乐观锁版本校验（`expectedVersion ≠ row_version`） | 12 张核心可变表 `row_version` + `fixed_asset_meters.client_submission_id` 幂等键 | **已落地** |
| 20 | EU 零登录扫码 H5 与桌面查保门户：PDI 签收与一键停机报修派单 | 公开二维码令牌校验 | `work_efforts` (`work_effort_type_id='PDI_INSPECTION'`, `REPAIR_DISPATCH`) | **已落地** |
| 21 | 双向 RMA 四态验真、`INSPECTION_ON_HOLD → NO_FAULT_FOUND` / `VERIFIED_DEFECTIVE` 实验室复检闭环与 `DEBIT_MEMO` 自动扣回（P11） | `return_items.inspection_status` 联动 | `return_headers` (`CUSTOMER_RETURN`/`VENDOR_RETURN`), `return_items` (`inspected_by_user_login_id`, `inspected_at`, `row_version`), `return_statuses` (`trg_return_statuses_append_only`), `shipments`, `shipment_receipts` | **已落地** |
| 22 | 一级配套原厂（P8）外购件穿透路由、脱敏证据 ZIP 导出、确认追偿与争议退回旧件（`DISPUTED_REQUEST_CORE`） | `pass_through_routing_action` | `warranty_claims` → `return_headers` (`VENDOR_RETURN`) + `OEM_INTERNAL` 脱敏过滤 | **已落地** |
| 23 | Append-Only 财务账本、暂存异常修复与 `erp_sync_outbox` NetSuite 失败凭证幂等重试（P3） | 不可变分录 + 幂等发件箱重试 | 11 张账本表挂接 `prevent_ledger_mutation()` + `integration_import_batches` + `erp_sync_outbox` (`FAILED_RETRYABLE → RECONCILED`, `UNIQUE(tenant_id, settlement_doc_id, erp_target)`) | **已落地** |
| 24 | P9 单租户 `FORCE RLS` 基线、连接器健康探活（`142ms`）与外协账号一键熔断 | `enabled='N'` 即时失效 + 集成探活 | `user_logins.enabled` + 81/81 `FORCE RLS`（324 离散策略，`0 FOR ALL`） | **已落地** |
| 25 | AGT 条款溯源闸门与 HITL 三态审核（`PENDING_REVIEW` / `VERIFIED` / `HUMAN_OVERRIDDEN`） | `fieldtwin_prepare_agreement_draft_diff` | `agent_runs`, `agreement_versions.clause_provenance_json` (`reviewed_by_user_login_id`, `reviewed_at`) | **已落地** |
| 26 | 大额直批阈值拦截（`>$1,500 CAD → PENDING_HUMAN_REVIEW`）与高值备件必退 RMA（`>$250`） | `approval_thresholds.auto_approve_max_amount`, `rma_required_above_part_cost` | `warranty_claims`, `claim_line_items`, `return_headers` | **已落地** |
| 27 | R41 外购发电机人工拆单追偿（`ALTERNATOR · Stamford → MANUAL_SPLIT_CLAIM`） | `pass_through_oems[].routing_action = MANUAL_SPLIT_CLAIM` | `warranty_claims`, `claim_line_items`, `rule_evaluation_logs` | **已落地** |
| 28 | 首次申诉超 15 天窗口拦截（`21d > 15d → APPEAL_WINDOW_EXPIRED`） | `evaluateAppealEligibility` (`appeal_window_days = 15`) | `warranty_claims` (`appeal_count`, `reviewed_at`) | **已落地** |
| 29 | 双维时钟「小时表先到过保」（`2,140h > 2,000h` 而日历 `18.3m ≤ 24.0m` 仍在保，`CHK-01` 绿 / `CHK-02` 红） | `evaluateWarrantyAdjudication` (`whichever_comes_first = true`) | `fixed_assets` (`latest_meter_hours`), `fixed_asset_meters`, `warranty_claims` | **已落地** |
| 30 | `INCREMENTAL` 超额累进算法对比与「达额缺台」`min_units` 硬门控（`$1.54M ≥ $1.50M` 但 `18 < 20 台` 锁定第 2 档） | `evaluateRebateTier` (`calculation_mode = INCREMENTAL`, `min_units`, `nextTierUnitsDelta`) | `rebate_programs`, `rebate_tiers` (`min_units`), `rebate_accruals` | **已落地** |
| 31 | P4 理赔反哺 BOM 候选驳回（`REJECTED`）防脏数据污染，保持 `LH-750K` 处于 `L0`（0 条边） | L0 `fallback_policy`（候选审核驳回门禁） | `products`, `product_assocs`（未核准不写入子件边） | **已落地** |
| 32 | 全局 AI 代做助手 5/5 铁律闭环（含 `DRAFT_PREPARED`、越权直激、极寒超额 `+1.2h > +0.8h` `EXCEPTION_POLICY_DENIED`、二次申诉 `1/1` `APPEAL_POLICY_REJECTED`、`412 STALE_ROW_VERSION`）与桌面端 P6 移动离线桥接页（`/role/field-mobile`） | `fieldtwin_prepare_agreement_draft_diff` / `fieldtwin_adjudicate_warranty_claim` / `fieldtwin_prepare_claim_appeal_packet` + RBAC 17/17 全路由守卫 | `agent_runs`, `agreement_versions` (`status_id='DRAFT'`, `clause_provenance_json`), `rule_evaluation_logs` | **已落地** |
| 33 | `/rebates` 独家代理治理卡片、`AgreementProductAppl` SKU 专属净价/返利资格与实时 Schema `v1.1.0` 可执行规则 JSON 审计面板 | `03-sample-agreement-rule.json`（Schema `v1.1.0` 与推演器实时同步） | `agreement_versions` (`rule_json`, `source_document_sha256`), `agreement_product_appls` | **已落地** |
| 34 | P8 脱敏证据 ZIP 一键导出（`AWAITING_RECOVERY`）与 P9 外部连接器实时探活（`NetSuite ERP` / `Azure Entra SSO`） | Phase-1 脱敏导出契约 + 连接器健康探针 | `data_resources` (`visibility_scope != 'OEM_INTERNAL'`), `erp_sync_outbox` | **已落地** |
| 35 | OPS 平台运维默认零业务数据权限基线、30 分钟限时提权（`TICKET-2026-0412`）、超 30m 硬拦截（`chk_elevation_max_30m`）与只读越权写入拦截（`403`） | 平台控制面限时会话与双护栏演练 | `docs/architecture/04b-platform-control-plane-ddl-phase2.sql`：`platform_support_elevations`（`chk_elevation_max_30m`、`READ_ONLY_AUDIT`、`guard_platform_support_elevation_mutation()` 只追加守卫） | **已落地（独立控制面 DDL）** |
| 36 | P10 四眼原则自批硬拦截（`P1 == P1 → SQLSTATE 23514`）与 `APPEALED` 重大争议申诉仲裁（改判特批 / 维持原驳回） | 确定性四眼门禁与争议仲裁 | `warranty_claims`（`chk_override_four_eyes`、`guard_warranty_claim_dealer_mutation()`）、`cust_request_statuses` | **已落地** |
| 37 | P12 仓车备件调拨（`XFER-2026-0912`、`row_version v1→v2`）与周期盘点差异只追加登记（`PI-2026-Q4-PH01` 盘亏跌破 `Min 6` 告警） | 乐观锁库存调拨与只追加盘点账本 | `inventory_transfers`（`row_version`）、`physical_inventories`、`inventory_item_variances`、`inventory_items` | **已落地** |
| 38 | EU 免登录门户（桌面 + 移动双端）多场景路由（在保正常派单 / 超保+逾期保养转付费报价 `#SQ-2026-4108` / 大客户直采 `HOUSE_ACCOUNT_CARVEOUT` 直派 OEM 总部）与 P9 跨租户 `FORCE RLS` 隔离自检探针（`0 rows leaked` / `HTTP 412`） | 场景化路由与多租户安全自检 | `fixed_assets`、`fixed_asset_maints`、`agreement_terms`（`HOUSE_ACCOUNT_CARVEOUT`）、81/81 `FORCE RLS` 策略 | **已落地** |
| 39 | P2 独家区域/有效期重叠 GiST 排他冲突拦截（`CA-AB` 重叠签批失败） | 排他协议地理与时间窗防重叠 | `agreements`、`agreement_geographical_appls`、`geos`、`geo_assocs`（`EXCLUDE USING gist · SQLSTATE 23P01`） | **已落地** |
| 40 | P3 已过账历史账本防篡改硬拦截（`prevent_ledger_mutation()`）与红冲调账凭证追加（`REV-2026-4418` + `CM-2026-4418-R1`） | Append-Only 会计不可变与红冲调账 | `settlement_documents`（11 张只追加账本表挂接 `prevent_ledger_mutation()`）、`uom_conversions_dated`、`integration_staging_rows` | **已落地** |
| 41 | P4 工程变更通知 ECN 时态 BOM 切版（`ST-4420-12V` 归档 `thru_date` + `ST-4420-12V-REV2` 生效 `from_date`、SRT 2.0h→1.5h，历史理赔零破坏）与 P5 端内发起 `REJECTED → APPEALED` 申诉及越权改价 `403` 硬拦截 | 时态 BOM 切版与经销商防篡改守卫 | `product_assocs`（`from_date`, `thru_date`）、`standard_repair_times`、`warranty_claims`（`guard_warranty_claim_dealer_mutation()`）、`claim_contents`、`claim_adjudication_overrides` | **已落地** |
| 42 | P8 一级配套原厂（Kubota）70%/30% 反报价部分追偿折让分摊（`PARTIAL_RECOVERY` · `$994.00` 追偿贷记 + `$426.00` 厂商吸收差异）与双边协商记录 | 部分追偿分摊核算与双分录预览 | `communication_events`、`settlement_documents`（`SUBROGATION_RECOVERY_CREDIT` / `MANUFACTURER_ABSORBED_VARIANCE`） | **已落地** |
| 43 | AGT 只读 MCP 沙箱硬拦截 AI 越权写库（`UPDATE settlement_documents → HTTP 403 / MCP_TOOL_READ_ONLY_VIOLATION`、`0 rows mutated`）并实时落盘审计 | Read-Only MCP Tool Sandbox 边界护栏 | `agent_runs`（`BLOCKED_BY_GUARDRAIL`、`reviewed_by_user_login_id='SYSTEM_POLICY_GUARD'`） | **已落地** |
| 44 | P3 `erp_sync_outbox` 死信队列（`5/5 RETRIES · HTTP 503`）复用原幂等键 `IDEM-CM-2026-8839` 手工重推至 `REDRIVEN → RECONCILED` 且零重复入账 | 事务发件箱死信幂等重推契约 | `erp_sync_outbox`（`idempotency_key`、`retry_count`、`UNIQUE(tenant_id, settlement_doc_id, erp_target)`） | **已落地** |
| 45 | P11 桌面端 30 天超期未寄回旧件与 `shipment_receipts` 到货破损短装差异（`quantity_accepted=0 / quantity_rejected=1`）自动触发 `OVERDUE_CLAWBACK_QUEUED`（严守 `NO PRICING`） | RMA 超期与收货差异自动追缴触发 | `shipment_receipts`、`return_items`、`return_statuses`（`trg_return_statuses_append_only`） | **已落地** |
| 46 | 移动端 P11 仓库扫码验真第 5 态 `SN_MISMATCH`（实扫 `ST-4420-SN-9901 ≠ ST-4420-SN-8842` 序列号调包反舞弊拦截，严守 `NO PRICING`） | 返厂旧件序列号绑定一致性校验 | `fixed_asset_idents`、`return_items`、`return_statuses`（`SN_MISMATCH_CLAWBACK`） | **已落地** |
| 47 | P4 批次质量召回通告（`FSB-2026-014 · LOT-KB-2026-Q3-088`），自动命中 14 台受影响机组并对 3 台超保机组启用 `recall_bypass_warranty_expiry=true` 豁免（严守 `NO PRICING`） | 质量批次召回与超保豁免门禁 | `lots`、`product_assocs`、`fixed_assets` | **已落地** |
| 48 | P5 二手转售过户登记（`PH-G100-2024-88412 → Northern Basin Rentals`），依据 `warranty_transferable=false` 自动终止原厂质保（`TERMINATED_ON_RESALE`） | 质保不可转让条款自动终止 | `fixed_asset_registrations`、`party_fixed_asset_assignments`、`asset_warranty_coverages` | **已落地** |
| 49 | P2 经销商 WCB/COR 油田安全资质过期合规冻结（`WCB-AB-884120 · thru_date < CURRENT_DATE → COMPLIANCE_HOLD`），冻结新派工并暂缓 Q4 返利放款 | 经销商合规资质到期自动冻结 | `party_identifications`、`agreements`、`settlement_documents` | **已落地** |
| 50 | P3 月末多单轧差批量结算（`3× CREDIT_MEMO +$4,820` 抵扣 `1× RMA DEBIT -$630` → 净应付 `+$4,190 CAD`）并锁定租户连续无跳号序列 `BAT-2026-12-0041` | 批量净额轧差与无跳号序列生成 | `settlement_documents`、`document_number_generators`（`SEQ#0041 · GAP_FREE_LOCKED`） | **已落地** |
| 51 | 移动端 P6 跨区井场 GPS 电子围栏偏离拦截（`Fort McMurray` vs `Grande Prairie` 偏离 `518 km > 50 km`、`OUT_OF_FENCE`、`requires_p1_override=true`，严守 `NO PRICING`） | 井场地理围栏与跨区派工覆写校验 | `fixed_asset_geo_points`、`geo_points`、`agreement_geographical_appls` | **已落地** |

## 7.2 全量 82 张 PostgreSQL 核心表 + Phase-2 控制面表按领域映射总览（100% 覆盖）

为确保「UI/UX 反推数据模型」不遗漏任何支撑性规范表，下表将 V5.4（R41）全量 **82 张租户/全局核心表**（`1 tenants` + `81` 张读写分离 `FORCE RLS` 租户表）与 **1 张 Phase-2 平台控制面表** 完整归口至 7 大业务领域与对应手册章节：

| 业务领域 | 表数 | 包含完整 PostgreSQL 表名（全部可执行落地） | 对应手册章节与 UI 触点 |
|----------|------|------------------------------------------|------------------------|
| **1. 多租户、主体、地理与通讯** | 12 | `tenants`、`parties`、`party_roles`、`party_relationships`、`user_logins`、`party_identifications`、`geos`、`geo_assocs`、`geo_points`、`contact_mechs`、`party_contact_mechs`、`communication_events` | Ch 01 / Ch 06（15 类主体、RLS 隔离、P9 熔断、EU/井场 GeoPoint 坐标） |
| **2. 经销协议、授权与年度配额** | 8 | `agreements`、`agreement_versions`、`agreement_terms`、`agreement_geographical_appls`、`agreement_product_appls`、`warranty_policy_templates`、`annual_quotas`、`sales_transactions` | Ch 02 / Ch 05（P2 协议激活/GiST 冲突/宽限期、`/rebates` 悬崖推演、P7 高管简报） |
| **3. 统一产品、时态 BOM 与维保模板** | 12 | `products`、`product_categories`、`product_category_members`、`product_features`、`product_feature_appls`、`good_identifications`、`product_contents`、`product_assocs`、`product_prices`、`supplier_products`、`standard_repair_times`、`product_maints` | Ch 04（P4 L0→L3 统一模型、ECN 时态切版、SRT 基线、多原厂料号与价格屏蔽） |
| **4. 资产孪生、质保时钟与现场派工** | 12 | `fixed_assets`、`party_fixed_asset_assignments`、`fixed_asset_idents`、`fixed_asset_registrations`、`asset_warranty_coverages`、`fixed_asset_meters`、`fixed_asset_geo_points`、`fixed_asset_maints`、`work_efforts`、`work_effort_party_assignments`、`work_effort_statuses`、`time_entries` | Ch 03 / Ch 05（在管设备池、P5 自持租赁池启保、Mobile P6 离线采证/409 小时表裁决、EU 扫码 PDI/维保） |
| **5. 仓库、批次、备件库存与调拨盘点** | 14 | `facilities`、`facility_contact_mechs`、`facility_parties`、`facility_assocs`、`facility_locations`、`product_facilities`、`lots`、`inventory_items`、`inventory_item_details`、`inventory_transfers`、`physical_inventories`、`inventory_item_variances`、`item_issuances`、`work_effort_good_standards` | Ch 05（P12 `$75K` 最低备件考核、仓车调拨 `row_version`、周期盘点差异、服务车领料） |
| **6. 质保理赔、RMA 与双向发运收货** | 14 | `warranty_claims`、`cust_request_parties`、`claim_line_items`、`claim_contents`、`claim_adjudication_overrides`、`cust_request_statuses`、`return_headers`、`return_items`、`return_statuses`、`shipments`、`shipment_items`、`shipment_route_segments`、`shipment_statuses`、`shipment_receipts` | Ch 03 / Ch 05 / Ch 06（P1 核赔、13 大异常拦截、P10 四眼/仲裁、P5 申诉/发运、P11 四态验真、P8 追偿） |
| **7. 财务凭证、二进制存储与审计集成** | 10+1 | `settlement_documents`、`uom_conversions_dated`、`document_number_generators`、`data_resources`、`data_resource_blobs`、`rule_evaluation_logs`、`agent_runs`、`integration_import_batches`、`integration_staging_rows`、`erp_sync_outbox` + Phase-2 独立平台控制面表 `platform_support_elevations`（`04b` 脚本） | Ch 01 / Ch 04 / Ch 06（P3 不可变账本/红冲/Outbox、PG `BYTEA` 零 S3、AGT 条款溯源、OPS 30m 提权双护栏） |

> 合计：`12 + 8 + 12 + 12 + 14 + 14 + 10 = 82` 张 V5.4 核心表 + `1` 张 Phase-2 独立控制面表，实现 **100% 表级可追溯**。

## 7.3 工程验证基线结论

- **TypeScript 静态检查**：桌面端与移动端 `tsc --noEmit` 全部通过（0 errors）。
- **确定性规则引擎与 MCP 回归测试**：`npm test` **28 / 28 PASS**（零 LLM 依赖）。
- **双端生产构建与全量截图覆盖**：桌面端（`dist/`）与移动端（`mobile-app/dist/`）均通过 Vite 生产打包，**129 张真实无头浏览器交互截图**（桌面端 102 张含 **17/17 全路由 100% 覆盖**、三层 15 类主体切换器展开态、全部 15 类主体全深度交互、批次召回 `lots`、二手过户、WCB 合规冻结、月末批量轧差、只读 MCP 沙箱 403 护栏、ERP 死信幂等重推、P8 折让分摊、P11 超期收货差异与北美英文双语验证图 + 移动端 27 张含 **移动端 EN 双语**、**跨区井场 GPS 围栏偏离拦截**、**语音听写/多图/服务车领料**、**3D 爆炸图 100% 展开选件**、**EU 三场景完整路由**、**P11 序列号调包反舞弊 `SN_MISMATCH`** 与 **新建离线草稿 `OF-2026-023` 入队闭环**）已全部嵌入本手册并通过 0 断链、0 孤立资源校验与 SHA256 零重复校验。
- **单文件审阅版产物**：已同步编译离线单文件带图审阅版 `docs/user-manual/dist/FieldTwin-用户手册-审阅版.html` 与 A4 分页高清打印版 `docs/user-manual/dist/FieldTwin-用户手册-审阅版.pdf`，供干系人免环境一键审阅。
