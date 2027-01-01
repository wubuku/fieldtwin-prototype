# FieldTwin 全栈真实后端（Wave 1–6）与「用户体验级」验收测试报告

- **验收日期**：2027-01-01
- **仓库路径**：`/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype`
- **后端技术栈**：Spring Boot 3.3.5 / Maven / Spring Data JPA / Hibernate (`ddl-auto: validate`) / Spring WebMVC / Flyway / PostgreSQL 16.8
- **前端技术栈**：React + Vite + TypeScript（Desktop 桌面端 + Mobile PWA 移动端，通过 `/api` 代理直连 `localhost:18080` 实时后端）
- **验收标准**：零旁门左道（禁止地址栏直接输 URL 跳转、禁止要求用户在终端粘贴一坨命令）、真实 Chromium 浏览器模拟最终用户点击/触摸操作、实时连接 PostgreSQL 16 后端、逐张截图并进行「识图 + 肉眼确认」、全过程记录在案。

---

## 一、后端真实服务补全总览（Wave 1 – Wave 6，核心 → 边缘）

| 波次 | 覆盖业务域与核心能力 | Flyway 迁移 | 累计业务表 / 视图 | 集成测试 | Git Commit |
|---|---|---|---|---|---|
| **Wave 1** | 多租户 SaaS（409 唯一冲突 / 423 SUSPENDED 写锁）、GPS 遥测与地理围栏派单、质保理赔（服务端 DTO 剥离 NO PRICING / 422 脱敏守卫）、原厂 A 双盲与 403 探针、返利台账、双向贸易（412 海关扣留守卫） | `V1`, `V2` | 7 表 + 1 视图 | 6/6 PASS | `cd7fe46` |
| **Wave 2** | P2 渠道协议（409 溯源守卫/WCB/不可抗力/解约）、P3 财务 Outbox 重放与 AR 冲抵、P5 PDI（422 守卫）与外协派单、P8 追偿仲裁、P11 RMA 无价格、P12 紧急调拨与扣款争议、EU 终端（403 代理隔离）、OPS 30m 提权守卫、P6 移动端离线队列 | `V3` | 17 表 + 1 视图 | 10/10 PASS | `0b0b593` |
| **Wave 3** | 后端权威确定性零 LLM 规则引擎（`WarrantyRuleEngineService` 双时钟/SRT 封顶/P10 四眼/WHOLE_UNIT 拦截 + `RebateRuleEngineService` 双轨阶梯/春融权重）、只追加不可篡改结算台账（PUT/DELETE 强制 HTTP 409 + 红冲反记账） | `V4` | 21 表 + 1 视图 | 13/13 PASS | `4a886e6` |
| **Wave 4** | 统一产品目录与时态 BOM / ECN 切版、3D Twin Manifest（ETag / 304）、SRT 标准工时、FSB 批次召回确认、库存 ATP 调拨守卫（409）、零 S3 PostgreSQL `BYTEA` 媒体存储（20/50 MiB 上限 413 + 幂等 409 + 服务端 EXIF 剥离脱敏） | `V5` | 30 表 + 1 视图 | 16/16 PASS | `66e9485` |
| **Wave 5** | 生产级数据库防护栏：PostgreSQL 16 原生 `FORCE ROW LEVEL SECURITY`（`fieldtwin_app` + `app.tenant_id` / `app.scoped_party_id`）、PL/pgSQL 防篡改触发器（`prevent_ledger_mutation` / `guard_ops_elevation_max_30m`）、`If-Match` 乐观锁（HTTP 412）、`Idempotency-Key`（HTTP 409）、四眼自批拦截（HTTP 403 / SQLSTATE 23514） | `V6`, `V6.1` (PG 专属) | 32 表 + 1 视图 | 19/19 PASS | `af9e1f4` |
| **Wave 6** | 解耦 RBAC 五态登录（`user_logins` 含 `MERGED` 合并升级）、`user_login_security_groups`、时态证照 `party_identifications`、04b 控制面 `platform_user_tenant_bindings`（`PLATFORM_OPS` `tenant_db_rows=0`）、只读 MCP Agent 沙箱审计 `agent_runs`、ERP Outbox 全量补偿 Worker | `V7` | **37 表 + 1 视图** | **22/22 PASS** | `8c17737` |

### PostgreSQL 16 实库核验结论
- `flyway_schema_history`：`V1`, `V2`, `V3`, `V4`, `V5`, `V6`, `V6.1`, `V7` **8/8 全部 `success=t`**。
- 实库对象：`public` schema 下 **37 张业务表 + 1 个视图 `v_oem_telemetry_sanitized`**（含 `flyway_schema_history` 共 38 张 BASE TABLE + 1 VIEW）。
- 内核级 `FORCE RLS` 与触发器实测：
  - `fixed_assets`、`warranty_claims`、`settlement_documents`、`channel_agreements` 均已开启 `relrowsecurity=t` 且 `relforcerowsecurity=t`。
  - `POST /api/v1/guardrails/rls-probe` 在真实 PostgreSQL 16 上通过 `SET LOCAL ROLE fieldtwin_app` 实测返回：`pgForceRlsActive=true`, `rowsLeaked=0`, `ledgerTriggerVerified=true`, `verdict=ISOLATION_VERIFIED`。

---

## 二、用户体验级验收测试过程与结果（零旁门左道）

### 1. 测试执行环境与纪律
- **实时后端**：`backend/target/fieldtwin-backend-0.1.0-SNAPSHOT.jar`（`--spring.profiles.active=postgres`，连接 Docker PostgreSQL 16.8 `fieldtwin` 库，监听 `127.0.0.1:18080`）。
- **测试脚本**：
  1. `scripts/ux-live-backend-acceptance.mjs`（10 项零 URL 跳转核心到边缘实库验收，`zeroUrlJumpingGotoCount = 2`，仅进入 Desktop `/` 一次与 Mobile `/` 一次）。
  2. `scripts/ux-e2e-acceptance.mjs`（30 项全量桌面 + 移动端回归套件，在实时 PG16 后端运行下复测）。
- **浏览器**：真实 Headless Chromium（WebGL 启用，移动端 390×844 @2x 真实触摸 + 地理定位 + 真实 `context.setOffline(true/false)` 断网/联网切换）。

### 2. 验收过程中发现并当场修复的真实缺陷
- **缺陷发现（UX-01 首次运行）**：实时零跳转验收在首页 `/`（P1 3D 数字孪生）检出真实品牌名泄漏 `ComAp`（来自 3D 覆盖层直接渲染 `manifest` 的网格匹配前缀及移动端 manifest 文案）。
- **修复措施**：
  - 在 `src/components/home/HeroDigitalTwin.tsx` 展示层对网格前缀做中性化映射（`ComAp` → `OEM_D`），保留内部 3D 网格绑定不受影响；
  - 同步清理 `mobile-app/public/twins/blueforce-4lthb7/blueforce-4lthb7-twin-manifest.json` 中的可见品牌文案。
- **复测结果**：修复后重跑 **10/10 实时 PG16 零跳转验收 PASS**，且重跑 **30/30 全量 UX E2E 回归 PASS**，0 console errors，0 page errors，0px 横向溢出。

### 3. 实时浏览器 API 交互核验（摘自 `live-acceptance-report.json`）
- 后端健康检查：`status=UP`, `dbEngine=POSTGRESQL_16`, `framework="Spring Boot 3.3 / JPA / Hibernate / WebMVC"`。
- 浏览器实际观测到 **18 次** 实时 `/api/v1/*` 请求直达 PostgreSQL 16 后端，包含：
  - `GET /api/v1/health` → `200`（页面顶部绿色徽章实时显示 `API: LIVE · POSTGRESQL 16`）
  - `POST /api/v1/telemetry/alarms/geofence-dispatch` → `200`
  - `POST /api/v1/warranty/claims/batch-auto-approve` → `200`
  - `POST /api/v1/warranty/claims/WC-2026-0891/proxy-submit` → `200`
  - `POST /api/v1/trade/rfq/convert` → `200`、`POST /api/v1/trade/shipments/intake` → `200`
  - `POST /api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage` → `200`
  - `GET /api/v1/oem-factory/probe/downstream-so` → `403`（预期双盲隔离拦截）
  - `POST /api/v1/tenants` → `409`（预期唯一租户码冲突拦截）、`PATCH /api/v1/tenants/northstar-rental/status` → `200`

---

## 三、「截图、识图」肉眼确认记录表（10/10 全部人工视觉核验通过）

| 编号 | 验收场景（纯 UI 点击路径） | 截图存证 | 肉眼确认（视觉识图核验要点） | 结论 |
|---|---|---|---|---|
| **UX-01** | Desktop `/` 首页（P1 质保理赔经理） | `screenshots/01-desktop-home-p1-live-pg16.png` | Three.js WebGL 1.37 MiB 照明灯塔 3D 爆炸图清晰渲染；`#07 左侧机罩与 原厂D 控制柜` 品牌词脱敏生效（无 ComAp）；`$427.50 CAD` 与双质保时钟对齐工整，0px 溢出。 | **PASS** |
| **UX-02** | 侧边栏点击「设备台账与 GPS 监控」→ 模拟围栏越界并派单 | `screenshots/02-desktop-telemetry-geofence-live.png` | 顶部展示 `GEOFENCE_BREACH · CRITICAL` 与绿色派单回执 `#RECOVERY-2026-0418`；地图红圈标注 `围栏越界 +18.4km`；右侧 4 台设备明细表格清晰无遮挡。 | **PASS** |
| **UX-03** | 侧边栏点击「质保理赔工作台」→ 批量核准 + 脱敏转报原厂 | `screenshots/03-desktop-warranty-rules-redaction-live.png` | 多理赔 SLA 队列显示 `#WC-2026-0920 BATCH_SETTLED`；代理转报区显示 `EXIF_STRIPPED` 徽章与绿色回执 `#UP-WC-2026-0891`。 | **PASS** |
| **UX-04** | 侧边栏点击「双向贸易前半段」→ RFQ 转单 + M:N 关联 + 海运入库 | `screenshots/04-desktop-trade-principal-and-mn-links.png` | 顶部绿色实时连接徽章清晰可见 **`API: LIVE · POSTGRESQL 16`**；海运入库闭环提示已写入 `fixed_assets (BF-LT20-2026-9001 ~ 9010)`。 | **PASS** |
| **UX-05** | 角色切换器 → `OEM-A`（原厂 A 双盲协同台） | `screenshots/05-desktop-oem-a-double-blind-po-qc.png` | 双盲隔离栏明确标注下游真名/GPS 硬屏蔽；脱敏件显示 `EXIF GPS: STRIPPED`、`DEALER LOGO: BLURRED`；Phase D PO `PO-2026-BF-0088` 推进至 `READY_TO_SHIP`。 | **PASS** |
| **UX-06** | 角色切换器 → `P4`（售后工程与 BOM 管理员） | `screenshots/06-desktop-p4-bom-3d-no-pricing.png` | 顶部显示 `API: LIVE · POSTGRESQL 16`；`FSB-2026-014` 召回看板命中 14 台受影响机组；全屏严格 **NO PRICING**（0 个 `$` 金额符号）。 | **PASS** |
| **UX-07** | 角色切换器 → `P9`（租户 IT 管理员） | `screenshots/07-desktop-p9-rls-probe-rbac-5state.png` | `FORCE RLS 已启用`；绿色自检卡片显示 `PostgreSQL FORCE RLS 跨租户与乐观锁自检通过 (0 rows leaked)`；下方账号生命周期卡片显示 `MERGED` 状态；全屏无价格。 | **PASS** |
| **UX-08** | 角色切换器 → `OPS`（SaaS 平台运维）+ `page.reload()` 刷新 | `screenshots/08-desktop-ops-tenant-onboarding-suspended.png` | 顶部 `API: LIVE · POSTGRESQL 16`；矩阵显示 `5 TENANTS`，新开租户 `northstar-rental` 状态切换为 `SUSPENDED` 并触发 HTTP 423 冻结提示；刷新页面后角色与中文状态完整保持。 | **PASS** |
| **UX-09** | Mobile PWA `/`（390×844 @2x 触摸 + 真离线/联网切换） | `screenshots/09-mobile-p6-real-offline-sync-and-proxy.png` | 顶部显示 `无价格权限`、`Wi-Fi 已连接`、`0 待同步 · 全部已同步`；3 张离线工单全部 `SUBMITTED`；底部 HTTP 412 乐观锁卡片显示 `REBASED_SYNCED (v5)`；0 个 `$`，0px 溢出。 | **PASS** |
| **UX-10** | Mobile 角色标签 → `EU 扫码`（Guest→MERGED）→ `P11 RMA`（切 EN） | `screenshots/10-mobile-eu-qr-and-p11-rma-en-no-pricing.png` | `Mobile RMA Inspection` 全英文界面 **0 个中文字符泄漏**；`NO PRICING` 徽章生效（0 个 `$`）；`CORE_SWAP_DETECTED · Serial Swap Blocked` 红色告警卡片排版清晰无截断。 | **PASS** |

---

## 四、最终验收结论

- **后端自动化测试**：`mvn -f backend/pom.xml test` **22/22 PASS**（0 Failures, 0 Errors）。
- **PostgreSQL 16 + Flyway**：`V1`–`V7` + `V6.1`（PG16 `FORCE RLS` & 触发器）**8/8 成功**，**37 张业务表 + 1 个视图**。
- **前端单元测试与构建**：`npm run typecheck` PASS、`npm test` **34/34 PASS**、`npm run build` PASS。
- **实时 PG16 用户体验级验收**：
  - 零 URL 跳转实库验收（`ux-live-backend-acceptance.mjs`）：**10/10 PASS**，**10/10 截图肉眼确认通过**，0 console/page errors；
  - 全量 UX E2E 回归（`ux-e2e-acceptance.mjs`）：**30/30 PASS**，0 console/page errors。
- **结论**：**验收合格，准予交付。**
