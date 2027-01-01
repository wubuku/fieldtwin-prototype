# FieldTwin 全栈真实后端（Wave 1–9 全手册 100% 读写闭环与全量 F5 刷新水合）与「用户体验级」验收测试报告

- **验收日期**：2027-01-01
- **仓库路径**：`/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype`
- **后端技术栈**：Spring Boot 3.3.5 / Maven / Spring Data JPA / Hibernate (`ddl-auto: validate`) / Spring WebMVC / Flyway / PostgreSQL 16.8（**16 个控制器、112 个真实 REST 端点**，含统一只读状态水合接口 `GET /api/v1/workspace/state` 与移动端草稿持久化 `POST /api/v1/mobile/queue/drafts`）
- **前端技术栈**：React + Vite + TypeScript（Desktop 桌面端 + Mobile PWA 移动端，全部 15 个业务角色 + `TenantModuleContext` + 遥测/贸易/原厂/理赔核心页 + Agent 抽屉 **100% 接入实时 PostgreSQL 16 挂载水合**，**`RoleWorkspaces` 14/14 组件全量水合**）
- **一键启停命令**：`npm run start:fullstack` / `npm run stop:fullstack` / `npm run test:ux-live`（无需最终用户在终端粘贴多行命令）
- **验收标准**：零旁门左道（禁止地址栏直接输 URL 跳转、`zeroUrlJumpingGotoCount === 2` 仅打开 Desktop `/` 与 Mobile `/` 各一次）、真实 Chromium 浏览器模拟最终用户点击/触摸操作、实时连接 PostgreSQL 16 后端、4 处真实 F5 `page.reload()` 实库水合持久化验证、逐张截图并完成「识图 + 肉眼确认」、实库 `psql` 落库取证、全过程记录在案。

---

## 一、后端真实服务补全总览（Wave 1 – Wave 9，核心 → 边缘 → 全量读写水合 100% 闭环）

| 波次 | 覆盖业务域与核心能力 | Flyway 迁移 | 累计业务表 / 视图 | Maven 集成测试 | Git Commit |
|---|---|---|---|---|---|
| **Wave 1** | 多租户 SaaS（409 唯一冲突 / 423 SUSPENDED 写锁）、GPS 遥测与地理围栏派单、质保理赔（服务端 DTO 剥离 NO PRICING / 422 脱敏守卫）、原厂 A 双盲与 403 探针、返利台账、双向贸易（412 海关扣留守卫） | `V1`, `V2` | 7 表 + 1 视图 | 6/6 PASS | `cd7fe46` |
| **Wave 2** | P2 渠道协议（409 溯源守卫/WCB/不可抗力/解约）、P3 财务 Outbox 重放与 AR 冲抵、P5 PDI（422 守卫）与外协派单、P8 追偿仲裁、P11 RMA 无价格、P12 紧急调拨与扣款争议、EU 终端（403 代理隔离）、OPS 30m 提权守卫、P6 移动端离线队列 | `V3` | 17 表 + 1 视图 | 10/10 PASS | `0b0b593` |
| **Wave 3** | 后端权威确定性零 LLM 规则引擎（`WarrantyRuleEngineService` 双时钟/SRT 封顶/P10 四眼/WHOLE_UNIT 拦截 + `RebateRuleEngineService` 双轨阶梯/春融权重）、只追加不可篡改结算台账（PUT/DELETE 强制 HTTP 409 + 红冲反记账） | `V4` | 21 表 + 1 视图 | 13/13 PASS | `4a886e6` |
| **Wave 4** | 统一产品目录与时态 BOM / ECN 切版、3D Twin Manifest（ETag / 304）、SRT 标准工时、FSB 批次召回确认、库存 ATP 调拨守卫（409）、零 S3 PostgreSQL `BYTEA` 媒体存储（20/50 MiB 上限 413 + 幂等 409 + 服务端 EXIF 剥离脱敏） | `V5` | 30 表 + 1 视图 | 16/16 PASS | `66e9485` |
| **Wave 5** | 生产级数据库防护栏：PostgreSQL 16 原生 `FORCE ROW LEVEL SECURITY`（`fieldtwin_app` + `app.tenant_id` / `app.scoped_party_id`）、PL/pgSQL 防篡改触发器（`prevent_ledger_mutation` / `guard_ops_elevation_max_30m`）、`If-Match` 乐观锁（HTTP 412）、`Idempotency-Key`（HTTP 409）、四眼自批拦截（HTTP 403 / SQLSTATE 23514） | `V6`, `V6.1` (PG 专属) | 32 表 + 1 视图 | 19/19 PASS | `af9e1f4` |
| **Wave 6** | 解耦 RBAC 五态登录（`user_logins` 含 `MERGED` 合并升级）、`user_login_security_groups`、时态证照 `party_identifications`、04b 控制面 `platform_user_tenant_bindings`（`PLATFORM_OPS` `tenant_db_rows=0`）、只读 MCP Agent 沙箱审计 `agent_runs`、ERP Outbox 全量补偿 Worker | `V7` | 37 表 + 1 视图 | 22/22 PASS | `8c17737` / `79576e0` |
| **Wave 7** | 用户手册边缘能力补齐：P2 GiST 独家区域 409 冲突检测、30 天宽限期、P7 续约会签、P3 月末批量轧差与 USD→CAD 汇兑结算、P4 AI BOM 收件箱审批落库、P5 越权改价 403 / 二手转售终止质保 / 重复索赔幂等 / 50 MiB 上限、P10 合规冻结、P12 只追加盘点差异与 Min-Max 补货单、Mobile P6/外协/EU 全 6 类现场事件落库 | `V8` | 40 表 + 1 视图 | 27/27 PASS | `fbe5c41` |
| **Wave 8** | 消除「只写不回填」与 68 MiB 字段对齐缺口：新增 `WorkspaceStateController`（`GET /api/v1/workspace/state`）；修复 68 MiB 上传严格返回 **HTTP 413**；核心桌面页与移动端 PWA 接入挂载水合 | `V1`–`V8` + `V6.1` | 40 表 + 1 视图 | 30/30 PASS | `4a2c822` |
| **Wave 9** | **全量终极收口（100% 零遗漏水合）**：`TenantModuleContext` 挂载水合持久化模块/脱敏开关（`GET /api/v1/tenants`）；`TelemetryMonitorPage` 围栏派单实库水合（`geofenceDispatched` / `latestClaimDispatchedSn`）；补齐剩余 6 个桌面角色视图（P6/P8/P9/P11/EU/AGT）实现 **`RoleWorkspaces` 14/14 100% 水合**；新增 `POST /api/v1/mobile/queue/drafts` 支持移动端新建草稿实库落库 | `V1`–`V8` + `V6.1` | **40 表 + 1 视图** | **32/32 PASS** | 本次交付 |

### PostgreSQL 16 实库结构核验结论
- `flyway_schema_history`：`V1`, `V2`, `V3`, `V4`, `V5`, `V6`, `V6.1`, `V7`, `V8` **9/9 全部 `success=t`**。
- 实库对象：`public` schema 下 **40 张业务表 + 1 个脱敏视图 `v_oem_telemetry_sanitized`**（含 `flyway_schema_history` 共 41 张 BASE TABLE + 1 VIEW）。
- 内核级 `FORCE RLS` 与触发器实测：`fixed_assets`、`warranty_claims`、`settlement_documents`、`channel_agreements` 均已开启 `relrowsecurity=t` 且 `relforcerowsecurity=t`；`POST /api/v1/guardrails/rls-probe` 在真实 PostgreSQL 16 上通过 `SET LOCAL ROLE fieldtwin_app` 实测返回 `pgForceRlsActive=true`, `rowsLeaked=0`, `ledgerTriggerVerified=true`, `verdict=ISOLATION_VERIFIED`。

---

## 二、用户体验级验收测试过程与结果（全 15 角色 17 项 + F5 刷新实库水合，零旁门左道）

### 1. 测试执行环境与纪律
- **实时后端**：`backend/target/fieldtwin-backend-0.1.0-SNAPSHOT.jar`（`--spring.profiles.active=postgres`，连接专用全新重建的 Docker PostgreSQL 16.8 容器 `fieldtwin-pg16` `fieldtwin` 库，监听本地 `18080` 端口）。
- **测试脚本**：`scripts/ux-live-backend-acceptance.mjs`（**17 项全 15 角色零 URL 跳转实库验收**，`zeroUrlJumpingGotoCount = 2`，仅打开 Desktop `/` 一次与 Mobile `/` 一次，全部页面与 15 个角色均通过侧边栏链接与角色切换菜单真实点击进入；并在 OPS、P12 与 Mobile PWA 执行真实 `page.reload()` 核验 PG16 水合持久化）。
- **浏览器**：真实 Headless Chromium（WebGL 启用，Desktop 1440×900，Mobile 390×844 @2x 真实触摸 + 地理定位 + 真实 `context.setOffline(true/false)` 断网/联网切换）。

### 2. Wave 8 深度核查发现并根除的真实缺陷
1. **缺陷 1（前后端只写不回填导致 F5 刷新丢状态）**：核查发现桌面端与移动端大量写操作为 fire-and-forget，刷新浏览器后 React `useState` 会回退至初始值。Wave 8 新增 `GET /api/v1/workspace/state` 并在全部桌面角色视图（Trade / OEM-A / Warranty / P2 / P3 / P4 / P5 / P7 / P10 / P12 / OPS）与 Mobile PWA `App.tsx` 接入挂载水合，经实测 OPS `SUSPENDED` 租户冻结、P12 `PO-REPL-2026-0412` + 盘亏 `-1`、Mobile `0 待同步` + `EU PDI Signed` + `EU MERGED` + `P11 SN_MISMATCH` 在真实 `page.reload()` 后均 100% 从 PostgreSQL 16 还原。
2. **缺陷 2（P5 68 MiB 媒体上传字段名不一致导致未触发 413）**：前端传 `byteSize: 71722598`，旧控制器仅读取 `declaredByteSize` 导致误返回 `201`。Wave 8 修复控制器兼容 `declaredByteSize` / `byteSize` / `sizeBytes`，并在实时验收脚本 `UX-13` 中硬断言 `POST /api/v1/media/resources` 必须返回真实 **HTTP `413`**，实测通过。

### 3. 实时浏览器 API 交互核验（摘自 `live-acceptance-report.json`，2027-01-01T11:07:12Z）
- **后端健康检查**：`status=UP`, `dbEngine=POSTGRESQL_16`, `framework="Spring Boot 3.3 / JPA / Hibernate / WebMVC"`。
- **浏览器真实捕获 `/api/v1/*` 请求总数：93 次（Desktop 76 次 + Mobile 17 次），0 console errors，0 page errors，0px 水平溢出**：
  - **Desktop（76 次）**：含 `GET /api/v1/workspace/state` 全角色水合与 F5 刷新后二次水合、`POST /api/v1/media/resources` 真实 **HTTP `413`**、`agent/sandbox-probe` (403)、`oem-factory/probe/downstream-so` (403)、`guardrails/dealer-tamper-probe` (403)、`tenants` (409 + 201)、`channel/agreements/check-geo-conflict` (409)、`PUT settlements/CM-2026-4418` (409) 及全部业务写接口。
  - **Mobile（17 次）**：含 `GET /api/v1/health`、`GET /api/v1/workspace/state`（首次挂载 + `mPage.reload()` 二次水合）、`mobile/field-events` (×4)、`mobile/queue/OF-2026-021/rebase-412`、`mobile/queue/OF-2026-018/resolve-409`、`mobile/queue/sync-all`、`identity/logins/UL-EU-GUEST-01/merge`、`rma/inspections/RMA-2026-0318/lab`。

### 4. PostgreSQL 16 实库落库取证（17/17 验收完毕后直接 `psql` 查询）
| 数据表 | 浏览器点击触发的真实 PostgreSQL 16 落库结果 |
|---|---|
| `flyway_schema_history` | **9/9 全部 `success = t`**（`V1`–`V8` + PG 专属 `V6.1`）；`public` 共 **40 张业务表 + 1 个视图** |
| `bom_inbox_candidates` | `BOM-CAND-LH750K-001` 已更新为 `APPROVED`（P4 审批沉淀至 L2 BOM） |
| `inventory_variances` | 共 **2 行**（含 P12 浏览器点击写入的只追加盘亏记录 `PI-2026-Q4-PH01` `-1` 件） |
| `mobile_field_events` | 共 **9 行**（5 条种子 + 4 条移动端真实触摸写入的打卡 / 500h 保养 / 换表 / EU PDI 签收事件） |
| `settlement_documents` | 共 **6 行**（含 `BAT-2026-12-0041` 月末批量轧差、`REV-2026-4418` 红冲反记账、USD→CAD 汇兑结算） |
| `tenants` | 共 **5 行**（新开 `northstar-rental` 已落库更新为 `SUSPENDED` 且 F5 刷新后保持冻结） |
| `agent_runs` | 共 **2 行**（桌面端 Agent 抽屉沙箱探针审计记录真实落库） |
| `user_logins` | `UL-EU-GUEST-01` → `status = MERGED`，`superseded_by_user_login_id = UL-EU-CORP-01` |
| `rma_inspections` | `RMA-2026-0318` → `dock_status = DOCK_SCAN_PENDING`，`lab_verdict = SN_MISMATCH` |
| `channel_agreements` | `AGR-CA-2026-DLR001` 宽限/Buy-Up 与 `AGR-CA-2027-PH01` 经销商会签 (`DEALER_COUNTERSIGNED`) 均已落库 |
| `parts_core_backorders` | `PO-REPL-2026-0412` Min-Max 安全库存自动补货单真实落库且 F5 刷新后完整回显 |

---

## 三、「截图、识图」肉眼确认记录表（全 15 角色 17/17 全部人工视觉核验通过）

| 编号 | 验收场景（纯 UI 点击路径） | 截图存证 | 肉眼确认（视觉识图核验要点） | 结论 |
|---|---|---|---|---|
| **UX-01** | Desktop `/` 首页（P1 质保理赔经理 + Agent MCP 探针） | `screenshots/01-desktop-home-p1-live-pg16.png` | Three.js WebGL 照明灯塔 3D 爆炸图清晰渲染；品牌词脱敏生效（无真实品牌词）；双质保时钟与 MCP 入口清晰，0px 溢出。 | **PASS** |
| **UX-02** | 侧边栏 →「设备台账与 GPS 监控」→ 围栏越界派单 | `screenshots/02-desktop-telemetry-geofence-live.png` | 顶部 `GEOFENCE_BREACH · CRITICAL` 与绿色派单回执 `#RECOVERY-2026-0418`；地图红圈标注清晰无遮挡。 | **PASS** |
| **UX-03** | 侧边栏 →「质保理赔工作台」→ 批量核准 + 脱敏转报 | `screenshots/03-desktop-warranty-rules-redaction-live.png` | 多理赔 SLA 队列显示 `BATCH_SETTLED`；代理转报区显示 `EXIF_STRIPPED` 徽章与回执 `#UP-WC-2026-0891`。 | **PASS** |
| **UX-04** | 侧边栏 →「双向贸易前半段」→ RFQ 转单 + M:N + 入库 | `screenshots/04-desktop-trade-principal-and-mn-links.png` | 顶部绿色实时连接徽章 **`API: LIVE · POSTGRESQL 16`**；海运入库闭环写入 `fixed_assets`。 | **PASS** |
| **UX-05** | 角色切换 → `OEM-A`（原厂 A 双盲 PO 质检与 403 探针） | `screenshots/05-desktop-oem-a-double-blind-po-qc.png` | 下游真名/GPS 硬屏蔽；`EXIF GPS: STRIPPED`；PO `PO-2026-BF-0088` 推进至 `READY_TO_SHIP` 且 403 拦截生效。 | **PASS** |
| **UX-06** | 角色切换 → `P4`（3D BOM + BOM 收件箱审批 + FSB 召回） | `screenshots/06-desktop-p4-bom-3d-no-pricing.png` | 3D BOM + `FSB-2026-014` 召回 + BOM 收件箱 L2 批准落库；全屏严格 **NO PRICING**（0 个 `$`）。 | **PASS** |
| **UX-07** | 角色切换 → `P9`（FORCE RLS 0 泄漏 + 五态 `MERGED`） | `screenshots/07-desktop-p9-rls-probe-rbac-5state.png` | `FORCE RLS` 0 rows leaked 绿灯自检卡片 + `MERGED` 登录状态；全屏无价格。 | **PASS** |
| **UX-08** | 角色切换 → `OPS`（原子开通 + 409 + `SUSPENDED` + **F5 刷新水合**） | `screenshots/08-desktop-ops-tenant-onboarding-suspended.png` | 5 租户矩阵、`northstar-rental` `SUSPENDED` 与 HTTP 423 冻结提示；`page.reload()` 后直接从 PostgreSQL 16 重新水合保持冻结态。 | **PASS** |
| **UX-09** | Mobile `/` `P6`（打卡/500h/换表落库 + 真离线/联网同步） | `screenshots/09-mobile-p6-real-offline-sync-and-proxy.png` | 顶部 `无价格权限`、`Wi-Fi 已连接`、`0 待同步 · 全部已同步`；3 张离线工单全部 `SUBMITTED`；底部 412 卡片显示 `REBASED_SYNCED (v5)`；0 个 `$`。 | **PASS** |
| **UX-10** | Mobile `EU 扫码`（PDI + MERGED）→ `P11 RMA`（EN）+ **F5 刷新水合** | `screenshots/10-mobile-eu-qr-and-p11-rma-en-no-pricing.png` | `Mobile RMA Inspection` 全英文 **0 个中文字符泄漏**；`NO PRICING`（0 个 `$`）；`mPage.reload()` 后 `0 待同步`、`EU PDI Signed`、`EU MERGED`、`P11 SN_MISMATCH` 均从 PostgreSQL 16 完整还原。 | **PASS** |
| **UX-11** | 角色切换 → `P2`（GiST 409 + 30 天宽限期 + Buy-Up） | `screenshots/11-desktop-p2-channel-gist-cure-live.png` | `CURE_NOTICE_SENT · 30D`、`BUY-UP COMMITTED · 协议维持 EXCLUSIVE`（`$560,000.00 CAD`）与 FY26 考核看板排版整齐，0px 溢出。 | **PASS** |
| **UX-12** | 角色切换 → `P3`（防篡改 409 + 红冲 + 月末轧差 + 汇兑） | `screenshots/12-desktop-p3-finance-netting-fx-live.png` | 顶部 `API: LIVE · POSTGRESQL 16`；红冲 `REV-2026-4418`、轧差 `BAT-2026-12-0041`（`+$4,190.00 CAD`）、`BOC 2026-12-30 · 1.3850` 汇兑差异卡片完整清晰。 | **PASS** |
| **UX-13** | 角色切换 → `P5`（申诉 + 越权 403 + 过户终止 + **真实 413** + 幂等） | `screenshots/13-desktop-p5-dealer-guardrails-live.png` | 顶部 `API: LIVE · POSTGRESQL 16`、`仅 经销商A 可见`、`TRIGGER BLOCKED 403` 与 `TERMINATED_ON_RESALE` 告警清晰；68 MiB 上传实测命中后端 **HTTP 413**。 | **PASS** |
| **UX-14** | 角色切换 → `P7`（FY27 会签）→ `P8`（原厂 B 追偿还价与仲裁） | `screenshots/14-desktop-p7-p8-countersign-subrogation.png` | `API: LIVE · POSTGRESQL 16`；P8 双盲隔离生效（`GPS 位置硬屏蔽`）、`SUB-KB-9921`、`PRICING REDACTED` 与 `ARB-2026-0419` 绑定仲裁卡片清晰。 | **PASS** |
| **UX-15** | 角色切换 → `P10`（四眼自批拦截 + `AUDIT-2026-0419` 合规冻结/解冻） | `screenshots/15-desktop-p10-director-compliance-hold.png` | `API: LIVE · POSTGRESQL 16`；`AUDIT-2026-0419 · CLEARED`、`audit_reviewed_by=P10_CBENNETT · append_only=true`、`P10 != P1 · PASS` 清晰展示。 | **PASS** |
| **UX-16** | 角色切换 → `P11`（无价格）→ `P12`（盘点差异 -1 + Min-Max 补货 + **F5 刷新水合**） | `screenshots/16-desktop-p12-parts-variance-replenishment.png` | **于 `dPage.reload()` 之后拍摄**：`API: LIVE · POSTGRESQL 16`、`已登记盘亏 (-1)`（`BELOW MIN (5 < 6)`）与绿色 `PO-REPL-2026-0412 · REPLENISHMENT PO CREATED`（`+$11,400.00 CAD`）均由 PostgreSQL 16 水合还原。 | **PASS** |
| **UX-17** | 角色切换 → `AGT`（只读 MCP 沙箱）→ 桌面端 `EU`（托管无价格） | `screenshots/17-desktop-agt-and-eu-custody-no-pricing.png` | `API: LIVE · POSTGRESQL 16`、`UPSTREAM_MASKED`、`PH-G100-2024-88412 在保有效`、`FAM_COMPLETED`；全屏严格 **NO PRICING**（0 个 `$`）。 | **PASS** |

---

## 四、最终验收结论

- **后端自动化测试**：`mvn -f backend/pom.xml test` **32/32 PASS**（`FieldTwinApiIntegrationTest` 22/22 + `Wave7FullManualParityIntegrationTest` 5/5 + `Wave8HydrationAndReloadPersistenceTest` 3/3 + `Wave9FinalHydrationParityTest` 2/2，0 Failures, 0 Errors），**16 个控制器 / 112 个 REST 端点**。
- **PostgreSQL 16 + Flyway**：`V1`–`V8` + `V6.1`（PG16 `FORCE RLS` & 触发器）**9/9 成功**，**40 张业务表 + 1 个视图**。
- **前端构建与单元测试**：`npm run typecheck` PASS、`cd mobile-app && npx tsc --noEmit` PASS、`npm test` **34/34 PASS**、`npm run build` PASS、`npm --prefix mobile-app run build` PASS；`RoleWorkspaces` **14/14 组件 100% 水合** + `TenantModuleContext` / `TelemetryMonitorPage` / `TradeUpstreamPage` / `OemFactoryPortalPage` / `WarrantyWorkbenchPage` / Mobile PWA 全部水合。
- **实时 PG16 全 15 角色用户体验级验收（`npm run test:ux-live`，2027-01-01T13:00:29Z）**：**17/17 PASS**，**117 次真实 `/api/v1/*` 浏览器调用（Desktop 100 + Mobile 17，含 `GET /api/v1/tenants` ×8、`GET /api/v1/workspace/state` ×42、P5 68 MiB 真实 HTTP `413` ×1）**，**`zeroUrlJumpingGotoCount = 2`**，**4 处真实 F5 `page.reload()` 实库水合验证通过（UX-02 遥测围栏派单 / UX-08 OPS 租户冻结 / UX-16 P12 补货单 / UX-10 Mobile 队列+EU+P11）**，**17/17 截图肉眼确认通过**，**0 console errors**，**0 page errors**，**0px 溢出**。
- **结论**：**用户手册全部业务操作（Desktop + Mobile PWA，全 15 个角色）已 100% 由真实 Spring Boot + Flyway + PostgreSQL 16 后端服务读写闭环支持，并通过零后门用户体验级验收测试，准予交付。**
