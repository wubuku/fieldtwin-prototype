# FieldTwin 全业务真后端补齐与用户体验级验收总规划

> **状态**：Completed（Waves 10–15 全部完成并通过 3/3 自审 + `w45:p2` 三轮对抗式终审 `VERDICT: ZERO_SUBSTANTIVE_ISSUES` + 38/38 Maven 集成测试 + Flyway 16/16 + 49/49 全量真 PG16 用户体验级验收与视觉肉眼确认）  
> **适用范围**：`/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype`（桌面端 `src/`、移动端 `mobile-app/`、Spring Boot 后端 `backend/`、PostgreSQL 16.13 迁移与验收套件 `scripts/`）  
> **方法论对齐**：严格遵循 `PLANNING-QUALITY.md`（探索先行、自包含六要素、低风险渐进、三轮不同视角自审 + 与 `w45:p2` 多轮对抗式审核直至零实质缺陷）  
> **真相源基准**：`docs/user-manual/07-ux-to-data-model-traceability.md`（147 项 UX→DDL 追踪、100 表 + 1 脱敏视图）、`docs/architecture/04*.sql`（84 + 2 + 14 = 100 表 + 1 视图）、`docs/architecture/GLOSSARY.md`、`AGENTS.md`

---

## 1. 为什么改：问题、差距与成功定义

### 1.1 背景、基线差距与当前工作区实证状态
`fieldtwin-prototype` 在 V6.0 原型阶段已经沉淀了完整的产品契约（**16 桌面角色** `p1`–`p12` / `oem_a` / `eu` / `agt` / `ops`、20 桌面路由、4 移动角色；**10 章**用户手册，其中 7 个含图章节共 **225 张**交互截图；147 项 UX→DDL 追踪矩阵；100 张规范 PostgreSQL DDL 表 + 1 张脱敏视图）。在 Waves 1–9（基线 commit `c89086b`）中，项目已完成 Spring Boot 3.3.5 + Maven + Spring Data JPA + Flyway + PostgreSQL 16.13 真实后端主体建设（基线 `c89086b`：16 Controller、112 REST 端点、40 表 + 1 视图、32/32 后端集成测试、17/17 真后端 UX 验收）。

按「**用户手册描述的每个业务操作背后都是真家伙、100 张规划 DDL 规范表全部真实落地并开启 `FORCE RLS`、前端零未消费响应的假状态、用户体验级全量验收记录在案**」的严苛标准审计后，识别出的 **4 类客观缺口** 及 **当前工作区闭环状态** 如下：

| 缺口维度 | 规划/手册真相源基线 | 基线 `c89086b` 差距 | 当前工作区状态（Wave 10–11 完成，待 Wave 12 验收与提交） |
| :--- | :--- | :--- | :--- |
| **1. PostgreSQL 16.13 规范表与 `FORCE RLS`** | 100 张规范表 + 1 脱敏视图（`04` 84 表 + `04b` 2 表 + `04c` 14 表 + `v_oem_telemetry_sanitized`），全部含 `tenant_id` 租户表开启 `FORCE RLS` | Flyway `V1`–`V8` 共 40 张表，仅 23 张匹配规范表名，缺 77 张规范表；早期 `V6_1` 仅对部分表开启 RLS | **Wave 10 已闭环**：新增 `V9` (29) / `V10` (36) / `V11` (12) + PG 专属 `V11_1` + `V11_2`（共 **14/14** 条 Flyway 迁移 `success=t`）；实库验证 `totalPlanned=100, existingCount=100, populatedCount=100, tenantScopedTableCount=100, rlsEnabledCount=100`；后端增至 **17 Controller / 115 REST 端点 / 35/35 Maven 测试 PASS** |
| **2. 前端真后端水合与 `docs:lint`** | 全部 16 桌面角色与 4 移动角色挂载/交互均消费真实 `/api/v1/*` 响应并回显关键状态（同时保留离线安全/交互试算本地推演钩子）；`npm run docs:lint` 0 告警 | `HomePage` 3 组件 `api_calls=0`；`RebatesQuotaPage` / `WarrantyWorkbenchPage` 丢弃部分 API 响应；`HeroDigitalTwin.tsx:195` 触发 `docs:lint` 品牌词告警 | **Wave 11 已闭环**：`HomePage` 挂载请求 `home-pulse` 与 `schema-audit`，`HeroDigitalTwin`（实时小时数 + 协议号 + `PG16 100/100 DDL` 徽章）、`AlbertaFieldPulse`（实时 `actionQueue` + 净采购额 + 设备数）、`SemanticBindingRail`（实时 `semanticLayers` 表名/行数）真实水合；`RebatesQuotaPage`（回显 `getRebatesSummary` 与 `evaluateRebateRule` 服务端核算，保留 `useRebateSimulator` 本地试算）与 `WarrantyWorkbenchPage`（合并 `listWarrantyClaims` + `getWorkspaceState` 至 SLA 队列，保留 `useWarrantyAdjudication` 场景推演）均不再丢弃响应；`HeroDigitalTwin.tsx` 品牌词告警已消除，`docs:lint` 0 告警 |
| **3. 真浏览器 UX 验收覆盖度** | 用户手册 10 章（7 含图章 **225 图**）/ 147 项 UX→DDL / 原脚本 `ux-e2e-acceptance.mjs`（基线 `c89086b` 1,936 行，30 场景） | `ux-live-backend-acceptance.mjs` 仅跑 17 场景 / 17 图；`ux-e2e-acceptance.mjs` 尚未切到真 100 表 PG16、且 `D17` 含 2 处 `goto(/trade)` 快捷跳转 | **脚本升级已完成，待 Wave 12 实跑**：`ux-e2e-acceptance.mjs` 已消除 `D17` 跳转（`gotoCount === 2`）、新增 `D25`（校验 `PG16 100/100 DDL` 徽章与 `100/100/100/100` `canonicalSchemaAudit`）、补充 `server5xx === 0` 与 `statusDistribution` 统计并输出 `full-31-e2e-live-report.json`；Wave 12 将在干净 PG16 实跑 **31/31 + 17/17 = 48 场景、74 张真后端截图**（`saveShot=9` + `saveManualShot=48` + `live=17`）并完成逐批肉眼确认 |
| **4. 生产级外部与鉴权边界** | 16 桌面角色 + 4 移动角色真实 RBAC + 外部 ERP/IoT/存储契约 | 后端已有 `user_logins` / `user_login_security_groups` / `platform_user_tenant_bindings` 5 态表，但前端采用 `X-Persona-Id` / `X-Tenant-Id` 请求头切换角色；ERP/IoT/媒体在 PG16 内闭环 | **Wave 10–12 必须 100% 闭环**；Wave 13（真实账密/JWT 登录页替换演示切换器）作为可选生产加固阶段单独列项 |

### 1.2 成功定义（Definition of Done）
只有同时满足以下 6 项可量化标准，才视为「全部完成」：
1. **100/100 规范表与 100/100 `FORCE RLS` 实证落地**：PostgreSQL 16.13 容器中 100 张规划 DDL 规范表 + `v_oem_telemetry_sanitized` 视图全部存在、Flyway 迁移 **14/14** `success=t`（版本号 `1`–`11` + `6.1` + `11.1` + `11.2`）、Hibernate `ddl-auto: validate` 通过、`GET /api/v1/canonical/schema-audit` 返回 `totalPlanned=100, existingCount=100, populatedCount=100, tenantScopedTableCount=100, rlsEnabledCount=100`，且在 `SET LOCAL ROLE fieldtwin_app` 下验证跨租户泄漏为 0。
2. **核心写链路真实落入规范表**：用户手册 147 项核心写操作（协议/配额、理赔/覆写/代报、遥测/围栏、贸易 RFQ/M:N 关联/海运/里程碑、租户模块与屏蔽策略、平台 30m 提权、库存/RMA/追偿/移动端队列）均实时读写 PG16 并通过 F5 刷新保真。
3. **前端全量接入真后端与 `docs:lint` 零告警**：`HomePage` 3 组件（`AlbertaFieldPulse`、`HeroDigitalTwin`、`SemanticBindingRail`）、`RebatesQuotaPage`、`WarrantyWorkbenchPage` 及全部 **16 桌面角色 + 4 移动角色**均消费真实 `/api/v1/*` 响应并回显实时 PG16 状态（本地 what-if 试算模拟器保留作为离线安全降级），且 `npm run docs:lint` 0 告警。
4. **双端测试与构建全绿**：`mvn -f backend/pom.xml test` 100% PASS（35/35 集成测试）、`npm run typecheck` + `mobile-app` `tsc --noEmit` + `npm test` 34/34 PASS + 双端 `vite build` PASS。
5. **全量零旁门左道真浏览器验收**：在真实 PG16 + Spring Boot 环境下同时跑通 `scripts/ux-e2e-acceptance.mjs`（31/31：`D01`–`D25` + `M01`–`M06`，零 URL 跳转 `gotoCount=2`，`server5xx=0`，`canonicalSchemaAudit: 100/100/100/100`，57 张图）和 `scripts/ux-live-backend-acceptance.mjs`（17/17：`UX-01`–`UX-17`，`gotoCount=2`，120+ 次实时 API，4+ 处 F5 刷新，17 张图），0 控制台/页面报错、0px 横向溢出、0 真实品牌泄露、0 CJK 英文泄露、严守 `NO PRICING`（0 `$`）。
6. **截图“肉眼确认”、对抗式审核签核与档案留痕**：完成 `w45:p2` 对抗式审核直至 `VERDICT: ZERO_SUBSTANTIVE_ISSUES`，对验收产物截图执行逐批视觉审阅，将完整测试过程、实时 API 统计、100 表/100 RLS 审计与截图核验结论写入 `docs/acceptance-test/UX-ACCEPTANCE-REPORT.md` 与双 JSON 证据（`full-31-e2e-live-report.json` + `live-acceptance-report.json`），`git add` 全部变更（含本规划文档）并推送 `origin/main`。

---

## 2. 改什么：目标架构与全量清零矩阵

### 2.1 目标运行时架构
```text
Browser (Desktop :15179 / Mobile PWA :15181)
  │  纯 UI 点击/触摸（零地址栏跳转、一键 npm run start:fullstack）
  ▼  Vite /api 反向代理
Spring Boot 3.3.5 / WebMVC / Spring Data JPA (Hibernate ddl-auto: validate, :18080)
  ├── 16 既有业务 Controller（112 端点） + CanonicalDomainController（3 端点，合计 17 Controller / 115 端点）
  ├── 确定性规则引擎服务（WarrantyRuleEngineService / RebateRuleEngineService）
  ├── CanonicalDualWriteService（核心写链路同步双写 100 张规范表，零破坏既有集成测试）
  └── Flyway V1–V11 (H2+PG16) + PG16 专属 V6_1 / V11_1 / V11_2 (100/100 FORCE RLS + Append-Only/TTL 触发器)
        ▼
PostgreSQL 16.13 (Docker `fieldtwin-pg16`, 127.0.0.1:55480)
  └── 100 张 V6.0 规划规范表（100/100 含 tenant_id 且 FORCE RLS）+ 1 张脱敏视图 v_oem_telemetry_sanitized (+ 17 张兼容表)
```

### 2.2 100 张规划 DDL 规范表逐域现状与补齐清单

按 `07-ux-to-data-model-traceability.md` 第 7.2 节的 8 大领域归口（`23` 张基线精确存在 + `77` 张在 Wave 10 补齐 = **100/100**，全部含 `tenant_id` 并由 `V6_1` + `V11_1` + `V11_2` 开启 `FORCE RLS`）：

| 业务域 | 规划表数 | 基线精确存在（23 张） | Wave 10 补齐（77 张）与落盘迁移文件 | 优先级 |
| :--- | :---: | :--- | :--- | :---: |
| **1. 多租户、主体、RBAC、地理与通讯** | 13 | `tenants`, `user_logins`, `user_login_security_groups`, `party_identifications` (4) | `V9`: `parties`, `party_roles`, `party_relationships`, `contact_mechs`, `party_contact_mechs`, `communication_events`, `geos`, `geo_assocs`, `geo_points` (9) | **P0 核心** |
| **2. 经销协议、授权与年度配额** | 8 | `agreement_versions`, `sales_transactions` (2) | `V10`: `agreements`, `agreement_terms`, `agreement_geographical_appls`, `agreement_product_appls`, `warranty_policy_templates`, `annual_quotas` (6) | **P0 核心** |
| **3. 统一产品、时态 BOM 与维保模板** | 12 | `products`, `product_assocs`, `standard_repair_times` (3) | `V9`: `product_categories`, `product_category_members`, `product_features`, `product_feature_appls`, `good_identifications`, `product_contents`, `product_prices`, `supplier_products`, `product_maints` (9) | **P0 核心** |
| **4. 资产孪生、质保时钟与现场派工** | 12 | `fixed_assets` (1) | `V10`: `party_fixed_asset_assignments`, `fixed_asset_idents`, `fixed_asset_registrations`, `asset_warranty_coverages`, `fixed_asset_meters`, `fixed_asset_geo_points`, `fixed_asset_maints`, `work_efforts`, `work_effort_party_assignments`, `work_effort_statuses`, `time_entries` (11) | **P0 核心** |
| **5. 仓库、批次、备件库存与调拨盘点** | 14 | `inventory_items`, `inventory_transfers` (2) | `V9`: `facilities`, `facility_contact_mechs`, `facility_parties`, `facility_assocs`, `facility_locations`, `product_facilities`, `lots` (7)；`V10`: `inventory_item_details`, `physical_inventories`, `inventory_item_variances`, `item_issuances`, `work_effort_good_standards` (5) | **P1 重要** |
| **6. 质保理赔、多级关联、RMA 与发运** | 15 | `warranty_claims`, `claim_line_items` (2) | `V10`: `claim_assocs`, `cust_request_parties`, `claim_contents`, `claim_adjudication_overrides`, `cust_request_statuses`, `return_headers`, `return_items`, `return_statuses`, `shipments`, `shipment_items`, `shipment_route_segments`, `shipment_statuses`, `shipment_receipts` (13) | **P0 核心** |
| **7. 财务凭证、二进制存储与平台控制面** | 12 | `settlement_documents`, `data_resources`, `data_resource_blobs`, `rule_evaluation_logs`, `agent_runs`, `platform_user_tenant_bindings` (6) | `V9`: `uom_conversions_dated`, `document_number_generators`, `integration_import_batches`, `integration_staging_rows` (4)；`V10`: `erp_sync_outbox` (1)；`V11`: `platform_support_elevations` (1) | **P1 重要** |
| **8. V6.0 模块化、GPS 遥测、双盲隔离与贸易** | 14+1视图 | `telematics_alarms`, `media_redaction_records`, `trade_orders` (3) + `v_oem_telemetry_sanitized` | `V11`: `tenant_module_entitlements`, `product_line_module_profiles`, `telematics_devices`, `telematics_snapshots`, `identity_masking_policies`, `party_external_aliases`, `upstream_warranty_submissions`, `trade_rfqs`, `trade_order_links`, `order_payment_milestones`, `ocean_shipments` (11) | **P0 核心** |

> 核对总数：`9 + 9 + 7 + 4 = 29`（`V9`）+ `6 + 11 + 5 + 13 + 1 = 36`（`V10`）+ `1 + 11 = 12`（`V11`）= **77 张新规范表**；`23 + 77 = 100` 张，与 `04` (84) + `04b` (2) + `04c` (14) 逐表精确一致；经 PG16 实库核验，全部 100 张表均含 `tenant_id` 且均已开启 `ENABLE/FORCE ROW LEVEL SECURITY`（`X=100, Y=0`）。

### 2.3 147 项用户手册业务操作覆盖矩阵（10 章，其中 7 含图章共 225 图）

| 手册章节 | 含图数 | 对应追踪条目 | 后端与前端水合现状 | 验收闭环波次 |
| :--- | :---: | :--- | :--- | :--- |
| Ch 01 快速上手与 16 角色 | 13 | #1, #12, #24, #32, #35, #140–145 | 已接真后端 + **Wave 11 已完成** `HomePage` 3 组件真实水合 | Wave 12 (`D01`, `D25`, `UX-01`) |
| Ch 02 渠道协议与返利配额 | 19 | #1–4, #17, #30, #33, #39, #49, #63, #72, #74, #77, #82 | **Wave 10 已双写** + **Wave 11 已完成** `RebatesQuotaPage` 响应消费 | Wave 12 (`D04`, `D05`, `UX-02`, `UX-04`) |
| Ch 03 质保理赔与例外裁决 | 32 | #5–13, #26–29, #36, #41, #52, #61, #67, #70, #83, #88 | **Wave 10 已双写** + **Wave 11 已完成** `WarrantyWorkbenchPage` 队列合并 | Wave 12 (`D03`, `D18`, `UX-03`, `UX-13`) |
| Ch 04 工程 BOM 与 3D 孪生 | 10 | #14–15, #31, #41, #47, #58, #60, #68, #73 | **Wave 10 已补齐** `product_*`/`lots` 规范表与 PG `BYTEA` | Wave 12 (`D07`, `D19`, `UX-12`) |
| Ch 05 经销商与移动端现场 | 70 | #16, #18–20, #37–38, #46, #48, #51, #54–56, #62, #66, #69, #71, #76, #84–87, #90–91, #93, #95–96, #139, #142–143 | 已接真后端（PDI 422、68MiB HTTP 413、离线队列/409/412/外协/EU/RMA） | Wave 12 (`D08`–`D10`, `M01`–`M06`, `UX-09`–`UX-11`, `UX-16`) |
| Ch 06 财务、RMA、追偿与治理 | 40 | #21–25, #34–36, #40, #42–45, #50, #53, #57, #59, #64–65, #75, #78–80, #88–89, #92, #94, #140–141, #144–145 | **Wave 10 已补齐** `erp_sync_outbox`/`return_*`/`shipment_*`/`platform_support_elevations` | Wave 12 (`D06`, `D11`, `D22`, `D23`, `UX-08`, `UX-14`, `UX-15`, `UX-17`) |
| Ch 07 UX→DDL 双向追溯矩阵 | 0 | #1–147 完整映射（1–147 连续无缺号） | 100/100 规范表与 100/100 `FORCE RLS` 实库对齐 | Wave 10/12 (`schema-audit`) |
| Ch 08 V6.0 多租户/GPS/双盲/贸易 | 41 | #97–138, #146–147 | **Wave 10 已双写**全部 14 张 V6.0 规范表 | Wave 12 (`D13`–`D21`, `D24`, `UX-05`–`UX-07`) |

---

## 3. 不改什么（明确边界与不可破坏红线）

1. **绝不修改根目录 `README.md`**、`docs/drafts/` 历史独立 PoC 与 `docs/architecture/01-domain-knowledge-and-product-proposal.md` 历史原稿。
2. **绝不破坏既有稳定资产**：既有 16 个 Controller 的 112 个 REST 契约、35 个后端 Maven 集成测试、34 个前端规则引擎单测、20 个桌面路由与 4 个移动角色、以及 3D Three.js 原生渲染（禁 `<iframe>`）必须 100% 保持兼容。
3. **术语、脱敏与禁价红线不可妥协**：`Fleet` 禁译「车队」；零真实农机/引擎/控制器商号（只用 `OEM-A/B/C/D`、`DLR-001` 等）；P4/P6/P9/P11/EU/OPS/OEM-A 与全部移动端视图严守 `NO PRICING`（0 `$`）。
4. **不引入外部第三方生产凭证**：本阶段不连接真实外部 SAP/NetSuite 生产接口、真实 AWS S3（遵循 Phase 1 PostgreSQL-First 零 S3 原则）或真实物理 IoT MQTT 硬件网关；ERP 发件箱、遥测快照/告警与媒体二进制均在本地 PostgreSQL 16.13 内实现真实事务闭环。
5. **不强行拆除 16 角色一键切换体验**：为了兼容用户手册与 `ux-e2e-acceptance.mjs` 的零门槛端到端走查，Wave 10–12 保留 `PersonaSwitcher`（基于后端 `user_logins` 5 态表 + `X-Persona-Id` / `X-Tenant-Id` 上下文校验）；真实账密登录页 + OIDC/JWT 令牌改造单列为可选 Wave 13。

---

## 4. 如何实现：分波次文件级实施导航

### 4.1 Waves 1–9（已完成并推送 `c89086b`）
- **资产**：`backend/` 16 Controller / 112 端点 / Flyway `V1`–`V8` + `V6_1` / 40 表 + 1 视图 / 32 Maven 测试；前端 14/14 `RoleWorkspaces` + Trade/OEM/Warranty/Telemetry/Tenant/Mobile 队列水合；一键脚本 `npm run start:fullstack` / `stop:fullstack` / `test:ux-live`。

### 4.2 Wave 10：100 张规范 DDL 补齐 + 100/100 PG16 `FORCE RLS` + 双写 + 审计 API（已完成 · 实库验证通过，待提交）
- **落盘文件**：
  - `backend/src/main/resources/db/migration/V9__canonical_v6_party_geo_facility_product.sql`（29 表）
  - `backend/src/main/resources/db/migration/V10__canonical_v6_assets_agreements_work_return_shipment.sql`（36 表）
  - `backend/src/main/resources/db/migration/V11__canonical_v6_telemetry_trade_agency_governance.sql`（12 表）
  - `backend/src/main/resources/db/migration-pg/V11_1__pg_canonical_100_tables_force_rls.sql`（77 张新规范表 `FORCE RLS`）
  - `backend/src/main/resources/db/migration-pg/V11_2__pg_remaining_tenant_tables_force_rls.sql`（补齐剩余 20 张既有规范表 `FORCE RLS`，实现 **100/100 规范表 `FORCE RLS`**）
  - `backend/src/main/java/com/fieldtwin/bootstrap/CanonicalV6TableSeeder.java`（77 张新表幂等真实种子）
  - `backend/src/main/java/com/fieldtwin/service/CanonicalDualWriteService.java`（双写接入 `TradeController`、`TelemetryController`、`WarrantyController`、`TenantController`、`OpsGovernanceController`）
  - `backend/src/main/java/com/fieldtwin/web/controller/CanonicalDomainController.java`（`/api/v1/canonical/schema-audit` 含 `tenantScopedTableCount` 与 `rlsEnabledCount`、`/api/v1/canonical/home-pulse`、`/api/v1/canonical/tables/{tableName}`）
  - `backend/src/test/java/com/fieldtwin/Wave10Canonical100TableParityTest.java`
- **实证结果**：`mvn -f backend/pom.xml test` **35/35 PASS**；PG16.13 实库 **14/14** Flyway `success=t`，`schema-audit` 返回 `100/100/100/100/100`，`fieldtwin_app` 跨租户泄漏 `0`。

### 4.3 Wave 11：前端全量真后端水合清零 + `docs:lint` 零告警（已完成 · 待复跑门禁与提交）
- **落盘文件**：
  - `src/api/fieldtwinApi.ts`：新增 `getCanonicalSchemaAudit()`、`getCanonicalHomePulse()`、`queryCanonicalTable(tableName)` 及 TypeScript 接口
  - `src/pages/HomePage.tsx`：挂载请求 `home-pulse` 与 `schema-audit`，水合 2D 回退台账并透传给 3 个首页子组件
  - `src/components/home/HeroDigitalTwin.tsx`：消费 `homePulse.assets` 实时小时数（3D + 2D）与协议号，展示 `home-canonical-schema-badge`（`PG16 100/100 DDL`），并消除品牌正则字面量触发 `docs:lint` 告警
  - `src/components/home/AlbertaFieldPulse.tsx`：消费 `homePulse.actionQueue`、净采购额与 `liveFleetUnits`（严守 `NO PRICING`）
  - `src/components/home/SemanticBindingRail.tsx`：消费 `homePulse.semanticLayers` 实时表名与行数并展示于架构透视抽屉
  - `src/pages/RebatesQuotaPage.tsx`：消费 `getRebatesSummary` 与 `evaluateRebateRule` 真实响应并回显 PG16 实时核算状态
  - `src/pages/WarrantyWorkbenchPage.tsx`：消费 `listWarrantyClaims` 与 `getWorkspaceState` 真实响应并合并至 SLA 工作队列
  - `docs/文档索引.md`、`docs/UX_ACCEPTANCE_TEST.md`、`docs/README.md`：修正 `04b`（2 表）/`04c`（14 表）与 `31/31` E2E 基线计数

### 4.4 Wave 12：全量真 PG16 用户体验级验收（已完成 · 48/48 PASS + 视觉肉眼确认通过）
- **已完成脚本升级**：
  - `scripts/ux-e2e-acceptance.mjs`：已消除 `D17` 2 处 `goto(/trade)`（`gotoCount === 2`）；新增 `D25`（校验 `PG16 100/100 DDL` 徽章并实时拉取 `canonicalSchemaAudit` 强制断言 `100/100/100/100`）；新增 `server5xx === 0` 断言与 `statusDistribution` 统计；输出 `docs/acceptance-test/full-31-e2e-live-report.json` 及 **57 张**截图（`saveShot=9` + `saveManualShot=48`）。
  - `scripts/ux-live-backend-acceptance.mjs`：已新增 100 表审计 pre-flight 与 `UX-01` 首页 canonical 水合断言；输出 `docs/acceptance-test/live-acceptance-report.json` 及 **17 张**截图（双套件合计 **48 场景 / 74 张真后端截图**）。
- **待执行验收与归档**：
  1. 重置 `fieldtwin-pg16` → 启动 Wave 10/11 JAR → 实跑 `node scripts/ux-e2e-acceptance.mjs`（目标 31/31 PASS、`gotoCount=2`、`server5xx=0`、`canonicalSchemaAudit=100/100/100/100`）。
  2. 重置 `fieldtwin-pg16` → 重启 JAR → 实跑 `node scripts/ux-live-backend-acceptance.mjs`（目标 17/17 PASS、`gotoCount=2`、真实 HTTP 413、4 处 F5 刷新保真）。
  3. 停止临时 `:18080` 进程，逐批使用 `client:view_file` 对验收截图执行“肉眼确认”，更新 `docs/acceptance-test/UX-ACCEPTANCE-REPORT.md` 并将全部文件（含本规划文档）提交推送 `origin/main`。

### 4.5 Wave 13（已完成 · 38/38 Maven + 49/49 真 PG16 UX 验收通过，`5657c3c`）：真实账密/JWT 登录认证
- **落盘文件**：`V12__wave13_user_login_credentials.sql`、`JwtTokenService.java`（PBKDF2-HMAC-SHA256 100k + HS256 JWT + `jti` 吊销）、`AuthController.java`（`/auth/login` 五态与 5 次错密自动锁定、`/auth/me`、`/auth/logout`、`/auth/demo-accounts`）、`Wave13AuthCredentialSeeder.java`、`RequestContextFilter.java`（Bearer 防伪造 + `fieldtwin.auth.allow-demo-headers`）、`Wave13AuthJwtIntegrationTest.java`、桌面端 `AuthContext.tsx` / `AuthLoginModal.tsx` / `PersonaSwitcher.tsx` / `fieldtwinApi.ts`（`Authorization: Bearer` + `VITE_STRICT_AUTH`）及 `UX-18` 真浏览器验收用例。

### 4.6 Wave 14（已完成 · Flyway 16/16 + 38/38 Maven + 49/49 真 PG16 UX 验收通过，`25c991c`）：JWT 吊销 DB 持久化 + X-Ray 实时表采样
- **落盘文件**：`V13__wave14_jwt_revocation_persistence.sql`（`revoked_jwt_tokens` + `idx_revoked_jwt_expires_at`）、`RevokedJwtTokenEntity.java`、`RevokedJwtTokenRepository.java`、`JwtTokenService.java`（移除内存 `ConcurrentHashMap`，改为 DB 持久化吊销并清理过期行）、`Wave13AuthJwtIntegrationTest.java`（新增 `JdbcTemplate` 校验 `revoked_jwt_tokens` COUNT == 1）、`src/components/home/SemanticBindingRail.tsx`（展开 X-Ray 时实时调用 `queryCanonicalTable` 并渲染 `xray-live-table-sample`）及 `scripts/ux-live-backend-acceptance.mjs`（`UX-01` 实时表采样断言）。

### 4.7 Wave 15（已完成 · 49/49 真 PG16 UX 验收通过 · 77 唯一端点 / 440+150 实时调用）：3 个专用域总览接口直连桌面端
- **落盘文件**：`src/pages/TelemetryMonitorPage.tsx`（直连 `GET /api/v1/telemetry/assets` 水合实时小时数、围栏告警与派单号）、`src/pages/TradeUpstreamPage.tsx`（直连 `GET /api/v1/trade/overview` + `trade-live-overview-badge`）、`src/pages/OemFactoryPortalPage.tsx`（直连 `GET /api/v1/oem-factory/overview` + `oem-a-live-overview-badge`）及 `scripts/ux-live-backend-acceptance.mjs`（`UX-02` / `UX-04` / `UX-05` 实时 200 断言与徽章校验）。
- **实证结果**：`fieldtwinApi` 104 个方法中已有 **89 个**被前端直接调用（剩余 15 个为低层列表/工具辅助方法），后端 `.java` 源码内存暂存/`TODO`/`mock` 命中数为 **0**；Suite A **31/31 PASS**（440 次调用 / 77 唯一端点 / 0 5xx）、Suite B **18/18 PASS**（150 次调用）。

---

## 5. 如何验收（可执行检查清单）

1. **数据库与迁移门禁**：重置 `fieldtwin-pg16`（port `55480`）→ 启动打包 JAR（port `18080`）→ 查 `flyway_schema_history` **14/14** `success=t`（`1`–`11` + `6.1` + `11.1` + `11.2`）→ 查 `GET /api/v1/canonical/schema-audit` 确认 `totalPlanned=100, existingCount=100, populatedCount=100, tenantScopedTableCount=100, rlsEnabledCount=100`。
2. **后端自动化门禁**：`mvn -f backend/pom.xml test` 100% PASS（35/35 集成测试）。
3. **前端与文档门禁**：`npm run typecheck && npm --prefix mobile-app exec tsc -- --noEmit && npm test && npm run build && npm --prefix mobile-app run build && npm run docs:lint`。
4. **真浏览器零旁门左道 UX 验收**：
   - 运行 `node scripts/ux-e2e-acceptance.mjs`（连真实 `:18080` 后端）→ 校验 `31/31 PASS`、`gotoCount=2`、`liveBackendApiCalls.total > 100`、`server5xx=0`、`canonicalSchemaAudit: 100/100/100/100`（产物 `docs/acceptance-test/full-31-e2e-live-report.json`）。
   - 运行 `node scripts/ux-live-backend-acceptance.mjs`（连真实 `:18080` 后端）→ 校验 `17/17 PASS`、`gotoCount=2`、真实 HTTP `413`、4 处 F5 `page.reload()` 保真（产物 `docs/acceptance-test/live-acceptance-report.json`）。
5. **截图“肉眼确认”规程**：使用 `client:view_file` 实际打开并视觉检视本次验收生成的关键截图（覆盖首页 3D+`PG16 100/100 DDL` 徽章+实时脉搏、围栏越界 F5 后、质保裁决、贸易双盲、原厂A 403、P4 禁价、P9 RLS、OPS 冻结 F5 后、移动端离线/队列 F5 后/EU/P11 禁价/无电轮胎等），确认渲染完整、无报错弹窗、无乱码与溢出。

---

## 6. 如何继续：顺序、协作分工与风险控制

### 6.1 执行顺序与前后端并行分工
- **宿主机协作者（`w45:p2`）**：负责 Maven 编译测试、Docker PG16.13 重置与启动、Wave 10 后端 Java/SQL 实现、规划多轮对抗式审核、前端全门禁构建、Playwright 浏览器验收执行与最终 `git push`。
- **前台主控（Gemini）**：持续监控 `w45:p2` 执行状态不中断，并行完成规划自审、吸收对抗式审核意见并修订、Wave 11 前端全量水合改造、Wave 12 验收脚本升级、截图逐批“肉眼确认”以及最终报告归档。

### 6.2 主要风险与降级/回滚策略
- **风险 1（H2 vs PG16 SQL 方言差异）**：`V9`–`V11` 若混入 PG 专属语法会导致 H2 单元测试失败。**对策**：`V9`–`V11` 严守标准 ANSI/H2+PG 兼容 DDL，所有 PG16 专属 `FORCE RLS` 与触发器统一放入 `db/migration-pg/V6_1` / `V11_1` / `V11_2`。
- **风险 2（100 表种子数据违反只追加账本触发器）**：对 `settlement_documents` 等只追加表做 `UPDATE` 会触发 `prevent_ledger_mutation()`。**对策**：`CanonicalV6TableSeeder` 全部采用幂等 `INSERT ... WHERE NOT EXISTS`（或按行计数插入），绝不 `UPDATE/DELETE` 账本表。
- **风险 3（两套真浏览器验收间状态残留）**：顺序跑两套写库验收可能导致状态互相污染。**对策**：跑每套验收前均执行干净 PG16.13 重置（`DROP SCHEMA public CASCADE; CREATE SCHEMA public;` + 重启 JAR），确保从确定性干净基线启动。
