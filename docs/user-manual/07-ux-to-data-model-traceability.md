# 第 07 章 · UX → 规则引擎 → 数据模型双向校验矩阵

> **目的**：从本用户手册全部 15 类角色交互与桌面/移动端 UI 走查出发，反向核验 `src/domain/rule-engine/` 确定性引擎与 `docs/architecture/04-postgresql-ddl-draft.sql`（V5.4 / R41：**82 张表、81/81 `FORCE RLS`、324 条离散策略、12 守卫触发器、12 张 `row_version` 表**），确认每个界面按钮、状态流转与异常拦截均有真实的后端模型支撑，并显式标出 Phase-2 增量建议。

## 7.1 全链路 UX → 规则引擎 → PostgreSQL DDL 追踪矩阵（35 项核验）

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
| 38 | EU 免登录门户多场景路由（在保正常派单 / 超保+逾期保养转付费报价 `#SQ-2026-4108` / 大客户直采 `HOUSE_ACCOUNT_CARVEOUT` 直派 OEM 总部）与 P9 跨租户 `FORCE RLS` 隔离自检探针（`0 rows leaked` / `HTTP 412`） | 场景化路由与多租户安全自检 | `fixed_assets`、`fixed_asset_maints`、`agreement_terms`（`HOUSE_ACCOUNT_CARVEOUT`）、81/81 `FORCE RLS` 策略 | **已落地** |

## 7.2 走查发现的唯一数据模型增量建议（Phase-2 平台控制面）

在全量 38 项 UX 反推核验中，**37/38 项租户业务与安全需求已 100% 落在 V5.4（82 表）PostgreSQL DDL 中**，第 35 项平台控制面提权审计表与双护栏（`chk_elevation_max_30m` + `guard_platform_support_elevation_mutation()`）也已以独立可执行 DDL（`docs/architecture/04b-platform-control-plane-ddl-phase2.sql`）落地并在 OPS 工作台完成实机交互验证，实现 **38/38 全链路可执行 DDL 闭环**。

唯一识别出的增量项为 **OPS 平台运维 30 分钟限时提权审计记录**（对应 UI 中的 `TICKET-2026-0412` 开关）：

- **设计原则**：该表属于 **SaaS 平台控制面（Platform Plane）** 而非租户业务面，**不应混入 81 张租户 `FORCE RLS` 表集合**，从而严格保持既有 V5.4 `82 表 = 1 tenants + 81 租户 FORCE RLS 表 / 324 离散策略` 的安全契约不被破坏。
- **Phase-2 建表落地要点（`platform_support_elevations`）**：
  - `elevation_id` (UUID PK)
  - `ops_user_login_id` (TEXT NOT NULL) — 执行提权的平台运维主体
  - `target_tenant_id` (UUID NOT NULL REFERENCES `tenants(tenant_id)`) — 被授权排障的目标租户
  - `support_ticket_code` (TEXT NOT NULL) — 关联审批工单号（如 `TICKET-2026-0412`）
  - `approved_by_tenant_admin_id` (TEXT NOT NULL) — 租户侧 P9 授权人
  - `access_mode` (TEXT NOT NULL CHECK (`access_mode IN ('READ_ONLY_AUDIT')`)) — 默认仅允许只读排障
  - `granted_at` / `expires_at` / `revoked_at` (TIMESTAMPTZ) — 硬性 30 分钟到期自动失效（`chk_elevation_max_30m`）
  - 挂接 `guard_platform_support_elevation_mutation()` 不可变审计守卫触发器（拦截任何业务写入与历史篡改）。

## 7.3 工程验证基线结论

- **TypeScript 静态检查**：`npm run typecheck` 通过（0 errors）。
- **确定性规则引擎与 MCP 回归测试**：`npm test` **28 / 28 PASS**（零 LLM 依赖）。
- **双端生产构建与全量截图覆盖**：桌面端（`dist/`）与移动端（`mobile-app/dist/`）均通过 Vite 生产打包，**108 张真实无头浏览器交互截图**（桌面端 87 张含 **17/17 全路由 100% 覆盖**、全部 15 类主体全深度交互与北美英文双语验证图 + 移动端 21 张含 **移动端 EN 双语** 与 **新建离线草稿 `OF-2026-023` 入队闭环**，覆盖 13 大确定性异常/升级路径、AI 代做抽屉 **5/5 铁律全态**、P2 宽限期三态、P4 BOM 收件箱批准/驳回双态、P7 高管三栏风控联动、P8 追偿 3 动作全态含脱敏 ZIP 导出、P9 连接器探活/跨租户 RLS 探针/外协熔断三态、P10 四眼自批 DB 硬拦截与 `APPEALED` 申诉仲裁、P12 仓车调拨 `row_version` 与周期盘点差异、EU 在保/超保付费/大客户直采三场景路由、`/rebates` 实时 Schema `v1.1.0` 规则 JSON 审计面板、AGT `PENDING_REVIEW / VERIFIED / HUMAN_OVERRIDDEN` 三态、ERP 发件箱幂等重试、小时表 409 冲突在线/离线双态裁决，以及 OPS 零默认权限/限时提权/超 30m 拦截/只读越权写入拦截四态）已全部嵌入本手册并通过 0 断链、0 孤立资源校验。
- **单文件审阅版产物**：已同步编译离线单文件带图审阅版 `docs/user-manual/dist/FieldTwin-用户手册-审阅版.html` 与 A4 分页高清打印版 `docs/user-manual/dist/FieldTwin-用户手册-审阅版.pdf`，供干系人免环境一键审阅。
