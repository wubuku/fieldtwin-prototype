# R40 空杯架构反思、领域模型/ER/Archify 同步与双端 UI 精修规划

> **基线状态**：`HEAD: 183f471`（V5.4 · R39），82 表（`tenants` + 81 租户表）、81/81 `FORCE RLS`、324 条离散策略（0 `FOR ALL`）、12 个守卫触发器、12 张 `row_version` 乐观锁表、规则 Schema `v1.1.0`、零依赖 Stdio JSON-RPC 2.0 MCP Server、`21/21 npm test` 全绿。
> **红线约束**：严禁破坏 82 表 DDL 基线；严禁将 `Fleet` 译为「车队」；严禁引入 `<iframe>`；严守 Industrial Swiss 色板；严禁触碰根 `README.md`、`docs/drafts/` 与运行中的开发服务端口（`5179` / `5181`）；`AGENTS.md <= 120` 行、`docs/README.md <= 100` 行；移动端与 P4/P11/EU 严守 `NO PRICING` 隔离。

---

## 一、三视角空杯考古发现的问题清单

### 1. 架构师视角：领域模型文档、Mermaid ER 图与导航索引漂移
- **[A1] `docs/architecture/02-phase1-mvp-domain-model.md` 的 Mermaid ER 图停留在 V5.0**：
  - 文档第一节已完整列出 V5.4 82 表（含 `ProductFeature`、`WorkEffort × TimeEntry`、`Shipment` 全家桶、`PartyFixedAssetAssignment` 及 AI/集成平台层 4 表），但第二节 Mermaid ER 图仍标注 `V5.4（R35）` 且缺失了上述 **17 张 V5.1–V5.4 实体**（`WarrantyPolicyTemplate`、`ProductFeature`、`ProductFeatureAppl`、`PartyFixedAssetAssignment`、`WorkEffort`、`WorkEffortPartyAssignment`、`WorkEffortStatus`、`WorkEffortGoodStandard`、`TimeEntry`、`Shipment`、`ShipmentItem`、`ShipmentRouteSegment`、`ShipmentStatus`、`AgentRun`、`IntegrationImportBatch`、`IntegrationStagingRow`、`ErpSyncOutbox`）。
  - 同时文档标题与首段仍停留 `R38`、引用 `40-r38-architecture-archify-and-ui-polish.md`，需统一升级至 `R40`。
- **[A2] Archify 全景页与 ERD JSON 同步**：
  - `docs/architecture/archify/candidate.archify.md` 与 `fieldtwin-domain-model.erd.json` 需登记 `@source r40plan`、更新至 `R40` 及最新单测数（`24/24`），并执行 `archify.mjs finalize explainer` 实编 `fieldtwin-big-picture.html`（确保 `status: pass`、`quality: showcase`）。
- **[A3] 顶层索引与导航文档小幅漂移**：
  - `docs/README.md` 第 40 行仍标注 `R1–R36 架构演进索引`；`AGENTS.md`、`docs/architecture/README.md`、`docs/文档索引.md` 需同步登记 R40 规划与最新验证指标。

### 2. 全栈架构师视角：确定性规则引擎与 MCP 工具门面精修
- **[E1] 返利引擎双门槛（金额 + `min_units`）台数缺口不可观测（`src/domain/rule-engine/types.ts` & `rebateEngine.ts`）**：
  - `evaluateTierProgram` 已按 `min_amount` 且 `min_units` 共同判定 `activeTier`，但返回值仅暴露 `next_tier_amount_delta` 而未暴露 `next_tier_units_delta`。当经销商金额已达标（如 `$1.55M >= $1.50M`）但台数不足（如 `18 < 20`）时，`next_tier_amount_delta === 0`，调用方（UI 或外部 Agent）无法分辨“已达最高档”与“因台数缺口被封顶在上一档”。
- **[E2] MCP `tools/list` 入参 Schema 缺少已落地的风控字段（`src/domain/mcp/tools.ts`）**：
  - `MCP_TOOL_MANIFEST` 中 `fieldtwin_adjudicate_warranty_claim.input_schema.properties` 遗漏了确定性引擎已支持的 `stock_wait_months`、`has_maintenance_log`、`ocr_min_confidence` 字段及 `lines` 元素中的 `pass_through_oem_name` 声明，导致外部 Agent 通过 MCP `tools/list` 自发现时无法传递库龄宽限、保养日志与多原厂穿透参数。
- **[E3] 回归测试覆盖补齐（`src/domain/__tests__/ruleEngineAndMcp.test.ts`）**：
  - 需补齐 `next_tier_units_delta` 双门槛边界、MCP `tools/list` 完整入参 Schema 契约，以及经由 `fieldtwin_adjudicate_warranty_claim` 触发 `stock_wait_months` 超库龄自动拒赔的 3 组新单测（总计 `24/24`）。

### 3. 产品经理视角：桌面端 UI 细节“拾掇”与 SSOT 收口
- **[U1] 首页 3D 灯塔模式质保时钟硬编码（`src/components/home/HeroDigitalTwin.tsx`）**：
  - `bf_3d` 模式下序列号（`PH-BF4L-2026-00418`）与双维质保时钟（`6.2 / 12.0 MOS`、`51.7%`、`486.0 / 1,500 HRS (32.4%)`）硬编码在 JSX 中，未从 `WARRANTY_SCENARIOS.lighttower_3d` 单一事实源派生。
- **[U2] 理赔证据面板质保时钟徽章与库龄宽限比较符静态化（`src/components/warranty/FieldEvidencePanel.tsx`）**：
  - `Calendar Clock` 徽章固定为 `moss` + `inWarranty`，库龄宽限固定写死 `≤`，应按 `effectiveMonths = monthsElapsed + Math.max(0, stockWaitMonths - stockGraceMonths)` 与 `hoursLogged <= hoursLimit` 动态渲染状态与符号。
- **[U3] 理赔工作台顶栏上下文强化（`src/pages/WarrantyWorkbenchPage.tsx`）**：
  - 顶栏右侧并列展示当前活动场景的单号与成熟度徽章（如 `WC-2026-0891 · L3` / `WC-2026-0912 · L0`），让核赔员切换 5 个场景时一眼确认当前工单与降级层级。
- **[U4] 返利页面双门槛台数缺口提示（`src/hooks/useRebateSimulator.ts` & `src/pages/RebatesQuotaPage.tsx`）**：
  - 透出 `nextTierUnitsDelta`；仅当 `nextTierDeltaCad === 0 && nextTierUnitsDelta === 0` 时展示“已解锁第 3 档”，若存在台数缺口则精准提示还差 `N` 台解锁下一档。
- **[U5] 租户 IT 治理页版本与单测指标漂移（`src/pages/RoleWorkspaces.tsx`）**：
  - `ItAdminConsoleView`（P9）仍展示 `V5.4 · R39` 与 `ZERO-LLM · 21 TESTS`，需同步至 `V5.4 · R40` 与 `ZERO-LLM · 24 TESTS`（并反映 `next_tier_units_delta` 与完整 MCP 入参 Schema）。

---

## 二、一次性实施方案与验收清单

- [x] **A1**：补全 `docs/architecture/02-phase1-mvp-domain-model.md` 第二节 Mermaid ER 图（纳入 V5.1–V5.4 全部 17 张缺失实体），更新顶部版本/引用及第五节 MCP 入参契约至 `V5.4 / R40`。
- [x] **E1**：扩展 `RebateProgramEvaluation` 新增 `next_tier_units_delta: number`，更新 `evaluateTierProgram` 计算与 trace 详情。
- [x] **E2**：补全 `MCP_TOOL_MANIFEST` 中 `fieldtwin_adjudicate_warranty_claim.input_schema.properties`（`stock_wait_months`、`has_maintenance_log`、`ocr_min_confidence`、`lines.items`）。
- [x] **E3**：在 `src/domain/__tests__/ruleEngineAndMcp.test.ts` 新增 3 组 R40 回归测试（`24/24` 全绿）。
- [x] **U1**：`HeroDigitalTwin.tsx` 改由 `WARRANTY_SCENARIOS.lighttower_3d` 派生 3D 灯塔序列号与双维质保时钟。
- [x] **U2**：`FieldEvidencePanel.tsx` 动态计算双维在保与库龄宽限状态及徽章色。
- [x] **U3**：`WarrantyWorkbenchPage.tsx` 顶栏新增当前场景 `claimNumber · maturityLevel` 上下文徽章。
- [x] **U4**：`useRebateSimulator.ts` 与 `RebatesQuotaPage.tsx` 接入 `nextTierUnitsDelta` 双门槛提示。
- [x] **U5**：`RoleWorkspaces.tsx`（P9）同步 `V5.4 · R40` 与 `ZERO-LLM · 24 TESTS`。
- [x] **A2**：更新 `candidate.archify.md`、`fieldtwin-domain-model.erd.json`，实编 `fieldtwin-big-picture.html`（`status: pass`、`quality: showcase`）。
- [x] **A3**：同步 `docs/README.md`、`AGENTS.md`、`docs/architecture/README.md`、`docs/文档索引.md`。
- [x] **验证收口**：通过桌面端 `typecheck + test + build`、移动端 `typecheck + build`、全套红线检查、`git commit` 与 `git push origin main`。

---

## 三、空杯复检收敛记录（连续 3 次零实质修改门禁）

- **复检 Pass 0（修订）**：全量核对 `RoleWorkspaces.tsx` P9 指标后，补充 **U5**（`V5.4 · R39` / `21 TESTS` → `V5.4 · R40` / `24 TESTS`），重置连续零修改计数。
- **复检 Pass 1（1/3 零修改）**：逐一核对 `types.ts`、`rebateEngine.ts`、`tools.ts`、`ruleEngineAndMcp.test.ts`、`HeroDigitalTwin.tsx`、`FieldEvidencePanel.tsx`、`WarrantyWorkbenchPage.tsx`、`useRebateSimulator.ts`、`RebatesQuotaPage.tsx`，确认行号、类型与行为契约无遗漏。
- **复检 Pass 2（2/3 零修改）**：核对 `02-phase1-mvp-domain-model.md`（17 张待补 ER 实体）、Archify 源文件及 `mobile-app/src/`（0 价格泄露、0 禁词、0 `<iframe>`），无新增修改项。
- **复检 Pass 3（3/3 零修改 — 收敛通过）**：核对全部红线约束（不触碰 `04-postgresql-ddl-draft.sql`、根 `README.md`、`docs/drafts/`、端口 `5179`/`5181`；`AGENTS.md <= 120` 行、`docs/README.md <= 100` 行），规划冻结，进入一次性实施。
