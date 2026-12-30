# 第 07 章 · UX → 规则引擎 → 数据模型双向校验矩阵

> **目的**：从本用户手册全部 15 类角色交互与桌面/移动端 UI 走查出发，反向核验 `src/domain/rule-engine/` 确定性引擎与 `docs/architecture/04-postgresql-ddl-draft.sql`（V5.4 / R41：**82 张表、81/81 `FORCE RLS`、324 条离散策略、12 守卫触发器、12 张 `row_version` 表**），确认每个界面按钮、状态流转与异常拦截均有真实的后端模型支撑，并显式标出 Phase-2 增量建议。

## 7.1 全链路 UX → 规则引擎 → PostgreSQL DDL 追踪矩阵（21 项核验）

| # | 用户手册章节 & UI 交互能力 | 对应确定性引擎 / MCP 契约 | PostgreSQL DDL 表 / 列 / 触发器（V5.4） | 核验结论 |
|---|----------------------------|---------------------------|-----------------------------------------|----------|
| 1 | 协议 `DRAFT → PROVENANCE_VERIFIED → ACTIVE` 人工激活与前版 `SUPERSEDED` 只读历史快照 | `fieldtwin_prepare_agreement_draft_diff`（禁止直激 `ACTIVE`） | `agreements` / `agreement_versions` (`status_id IN ('DRAFT','ACTIVE','SUPERSEDED')`, `EXCLUDE USING gist`, `clause_provenance_json`, `activated_by_user_login_id`, `row_version`) | **已落地** |
| 2 | 协议 30 天宽限期预警（P2 催单 / P12 备件违约） | `agreement_rules.cure_period` | `agreements` / `agreement_terms` (`cure_period` 规则与条款记录) | **已落地** |
| 3 | Q4 `CLIFF_RETROACTIVE` 悬崖返利、`+$400K/+$120K` 双轨冲刺与 `-$450K` 退货冲销降档 `DEBIT_MEMO CLAWBACK` | `evaluateRebateTier` (`next_tier_units_delta`, `CREDIT_RETURN` 净额扣减) | `rebate_programs`, `rebate_tiers`, `rebate_accruals`, `rebate_credit_memos` (`DEBIT_MEMO`) | **已落地** |
| 4 | 双维在保时钟（24 月 / 2,000h）、在库 6 月宽限与 R41 迟报 `45d > 30d` Fail-Closed 拦截 | `evaluateWarrantyAdjudication` (`stock_wait_months`, `claim_submission_window_days`) | `fixed_assets` (`pdi_date`, `manufacture_date`, `latest_meter_hours`), `warranty_claims` | **已落地** |
| 5 | 极寒 `-25°C` 等显式例外边界（缺失 `WEATHER_LOG` / 超 `+0.8h` 拦截）与 `SETTLED` 不可变锁定 | `evaluateExceptionPolicy` (`.eligible`, `.missing_evidence_types`) | `rule_evaluation_logs`（不可变快照）, `data_resources`（证据类型枚举） | **已落地** |
| 6 | SRT 标准工时截断、配件加价率、P5 新建草稿整机报修硬拦截（`WHOLE_UNIT_CLAIM_FORBIDDEN`）、400 km 差旅封顶 | `evaluateWarrantyAdjudication` (`parts_markup_pct`, `allow_whole_unit_claim=false`) | `claim_line_items`, `product_assocs` (SRT 基线) | **已落地** |
| 7 | 60 天 / 200 小时同机同件返修（Comeback）命中升级复核 | `evaluateWarrantyAdjudication` (`FLAG_FOR_HUMAN_REVIEW` / `PENDING_HUMAN_REVIEW`) | `warranty_claims` (`fixed_asset_id`, `failed_product_id`, `status`) | **已落地** |
| 8 | 15 天单次申诉（`APPEALED` 1/1 首次受理与二次申诉拦截） | `evaluateAppealEligibility` + `fieldtwin_prepare_claim_appeal_packet` | `warranty_claims` (`appeal_count`, `status='APPEALED'`) + `APPEALED` 离散 RLS 策略 | **已落地** |
| 9 | 经销商禁止越权修改理赔金额与状态 + 前端 `RouteGuard` 越权路由拦截 | 确定性引擎权限校验 + RBAC 路由守卫 | `guard_warranty_claim_dealer_mutation()` 数据库触发器 | **已落地** |
| 10 | 超 `$250 CAD` 四眼复核（`P10 ≠ P1`）与三态驳回补证 | `approval_tier` 分级门禁 | `warranty_claims` (`reviewed_by_user_login_id`, `second_approved_by_user_login_id`) | **已落地** |
| 11 | 统一 `Product × ProductAssoc` L0→L3 与理赔反哺 BOM 一键晋级 `L0 → L2` | L0 `fallback_policy` | `products`, `product_categories`, `product_assocs` (`from_date`, `thru_date`, `mesh_binding_json`) | **已落地** |
| 12 | 零 S3 PostgreSQL `BYTEA` 3D 资产与 `OEM_INTERNAL` 脱敏 | `GET /api/v1/products/:id/twin-manifest` | `data_resources` (`BYTEA STORAGE EXTERNAL`, `visibility_scope='OEM_INTERNAL'`) | **已落地** |
| 13 | 经销商 `< $75K CAD` 最低常备备件违约监控（P12） | `agreement_rules.minimum_parts_stock` | `agreement_terms` (`minimum_parts_stock`), `inventory_items` | **已落地** |
| 14 | 外协技师单机最小权限隔离（Mobile P6 Subcontractor） | RBAC + 单机作用域过滤 | `user_logins` / `party_roles` (`is_subcontractor`), `work_effort_party_assignments`, `party_fixed_asset_assignments` | **已落地** |
| 15 | 离线同步幂等、小时表冲突裁决（`409 Conflict`）与全局 Agent 抽屉陈旧版本提交拦截（`412 STALE_ROW_VERSION`） | 乐观锁版本校验（`expectedVersion ≠ row_version`） | 12 张核心可变表 `row_version` + `client_submission_id` 幂等键 | **已落地** |
| 16 | EU 零登录扫码 H5 与桌面查保门户：PDI 签收与一键停机报修派单 | 公开二维码令牌校验 | `work_efforts` (`work_effort_type_id='PDI_INSPECTION'`, `REPAIR_DISPATCH`) | **已落地** |
| 17 | 双向 RMA 四态验真、`INSPECTION_ON_HOLD → NO_FAULT_FOUND` 实验室复检流转与 `DEBIT_MEMO` 自动扣回（P11） | `return_items.inspection_status` 联动 | `return_headers` (`CUSTOMER_RETURN`/`VENDOR_RETURN`), `return_items` (`inspected_by_user_login_id`, `inspected_at`, `row_version`), `return_statuses` (`trg_return_statuses_append_only`), `shipments`, `shipment_receipts` | **已落地** |
| 18 | 一级配套原厂（P8）外购件穿透路由、脱敏追偿与争议退回旧件（`DISPUTED_REQUEST_CORE`） | `pass_through_routing_action` | `warranty_claims` → `return_headers` (`VENDOR_RETURN`) + `OEM_INTERNAL` 过滤 | **已落地** |
| 19 | Append-Only 财务账本、暂存异常修复与 ERP Outbox 同步（P3） | 不可变分录 + 幂等发件箱 | 11 张账本表挂接 `prevent_ledger_mutation()` + `integration_import_batches` + `erp_sync_outbox` | **已落地** |
| 20 | P9 外协账号一键熔断与单租户 `FORCE RLS` | `enabled='N'` 即时失效 | `user_logins.enabled` + 81/81 `FORCE RLS`（324 离散策略，`0 FOR ALL`） | **已落地** |
| 21 | OPS 平台运维 30 分钟限时提权工单审计（`TICKET-2026-0412`） | 平台控制面限时会话 | **见 7.2 节 Phase-2 平台控制面增量建议** | **Phase-2 规划** |

## 7.2 走查发现的唯一数据模型增量建议（Phase-2 平台控制面）

在全量 21 项 UX 反推核验中，**20/21 项业务与安全需求已 100% 落在 V5.4（82 表）PostgreSQL DDL 中**，无任何租户业务表缺口。

唯一识别出的增量项为 **OPS 平台运维 30 分钟限时提权审计记录**（对应 UI 中的 `TICKET-2026-0412` 开关）：

- **设计原则**：该表属于 **SaaS 平台控制面（Platform Plane）** 而非租户业务面，**不应混入 81 张租户 `FORCE RLS` 表集合**，从而严格保持既有 V5.4 `82 表 = 1 tenants + 81 租户 FORCE RLS 表 / 324 离散策略` 的安全契约不被破坏。
- **Phase-2 建议建表草案（`platform_support_elevations`）**：
  - `elevation_id` (UUID PK)
  - `ops_user_login_id` (TEXT NOT NULL) — 执行提权的平台运维主体
  - `target_tenant_id` (UUID NOT NULL REFERENCES `tenants(tenant_id)`) — 被授权排障的目标租户
  - `support_ticket_code` (TEXT NOT NULL) — 关联审批工单号（如 `TICKET-2026-0412`）
  - `approved_by_tenant_admin_id` (TEXT NOT NULL) — 租户侧 P9 授权人
  - `access_mode` (TEXT NOT NULL CHECK (`access_mode IN ('READ_ONLY_AUDIT')`)) — 默认仅允许只读排障
  - `granted_at` / `expires_at` / `revoked_at` (TIMESTAMPTZ) — 硬性 30 分钟到期自动失效
  - 挂接 `prevent_ledger_mutation()` 风格的不可变审计策略（仅允许追加 `revoked_at` 回收事件或采用纯 Append-Only 事件流）。

## 7.3 工程验证基线结论

- **TypeScript 静态检查**：`npm run typecheck` 通过（0 errors）。
- **确定性规则引擎与 MCP 回归测试**：`npm test` **28 / 28 PASS**（零 LLM 依赖）。
- **双端生产构建与全量截图覆盖**：桌面端（`dist/`）与移动端（`mobile-app/dist/`）均通过 Vite 生产打包，**60 张真实无头浏览器交互截图**（桌面端 47 张含 1 张北美英文双语验证图 + 移动端 13 张，覆盖全部 15 类主体、跨角色只读联查、L0/L2/L3 全降级矩阵与弱网/在线同步双路径）已全部嵌入本手册并通过 0 断链、0 孤立资源校验。
- **单文件审阅版产物**：已同步编译离线单文件带图审阅版 `docs/user-manual/dist/FieldTwin-用户手册-审阅版.html` 与 A4 分页高清打印版 `docs/user-manual/dist/FieldTwin-用户手册-审阅版.pdf`，供干系人免环境一键审阅。
