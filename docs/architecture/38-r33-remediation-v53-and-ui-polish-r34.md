# FieldTwin R34 / V5.3 实施规划：R33 第一性原理缺口补齐、规则 Schema v1.1.0 与双端 UI 细节打磨

> **Baseline**: `fieldtwin-prototype` `main`（提交 `73e474d`，包含 V5.2 78 表 DDL 基线与 R33 空杯架构评审 `37-first-principles-gap-analysis-and-remediation.md`）。
> **Core Principle**: 完整保留 V5.2 既有 78 张 OFBiz 规范表与 308 条 `FORCE RLS` 策略；以**增量补齐**方式落实 R33 三大真实缺口，严守「**Agent 负责审核前代做（App 内置对话 + MCP Server）、确定性规则负责裁决与例外边界（`exception_policies[]`）、人工负责签批、传统 GUI 作为人审与兜底**」四方铁律。
> **Planning Method**: 代码/文档考古 → 形成问题列表与方案 → 迭代回看查漏补缺，直至**连续 3 轮无修改（`cleanPasses = 3/3`）**后再一次性实施。

---

## 1. 考古发现的问题清单（Problem Inventory）

| ID | 维度 | 现状问题（实证位置） | 严重度 |
| :--- | :--- | :--- | :--- |
| **G1** | 规则 Schema | `docs/architecture/03-rule-engine-agreement-schema.json` 仍为 `v1.0.0`：`discount_policy` 仅支持单个 `tiers` 数组（无法同时表达整机 `WHOLEGOODS` 与备件 `PARTS` 双轨阶梯）；缺 `quarterly_weight_pct`（北美春季解冻期 Q2 低权重）；缺 `appeal_window_days` / `max_appeal_count`；缺 `comeback_window_days` / `comeback_window_hours` / `comeback_action`；缺 `exception_policies[]`（例外策略显式规则化）。 | P0 |
| **G2** | DDL — 条款溯源 | `docs/architecture/04-postgresql-ddl-draft.sql` 中 `agreement_versions`（L399）仅含 `source_data_resource_id` 与 `compiled_rule_json`，缺 `clause_provenance_json JSONB`，无法支撑审核员按页码/条款原文核验后激活 `ACTIVE`。 | P0 |
| **G3** | DDL — 申诉状态机 | `warranty_claims`（L1553）与 `cust_request_statuses`（L1702）的 `status_id` 约束均为 13 状态，锁死 `AUTO_REJECTED` / `REJECTED` 终态，缺 `APPEALED` 状态及 `appeal_count` / `appealed_at` 字段；`rls_claims_update`（L2177）与 `rls_cust_request_statuses_insert`（L3331）未允许经销商对自有被拒单据发起申诉。 | P0 |
| **G4** | DDL — Agent 运行态与外部接入 | V5.2（78 表）缺 R33 规划的 4 张运行与集成表：`agent_runs`、`integration_import_batches`、`integration_staging_rows`、`erp_sync_outbox`（含 `row_version` 乐观锁），导致 AI 异步预审纠偏飞轮与 Excel/CSV/ERP 双向对账无落库载体。 | P1 |
| **G5** | 领域模型文档 | `02-phase1-mvp-domain-model.md` 状态机仍为 13 状态（缺 `APPEALED`）；`02`、`05`、`GLOSSARY.md`、`README.md`、`AGENTS.md`、`docs/README.md`、`docs/项目概览.md`、`docs/文档索引.md`、`.agents/skills/project-docs/*` 仍停留在 V5.2（78 表 / 77 RLS / 308 策略 / 11 `row_version`）。 | P1 |
| **G6** | Archify 全景页 | `docs/architecture/archify/fieldtwin-domain-model.erd.json` 与 `candidate.archify.md` 及编译产物 `fieldtwin-big-picture.html` 尚未体现 R33 四方边界铁律、V5.3 82 表及 `clause_provenance_json` / `APPEALED` / `exception_policies[]` / ERP Outbox。 | P1 |
| **G7** | Desktop UI — 返利与规则 | `src/pages/RebatesQuotaPage.tsx`（L301–L359）JSON 预览仍输出 `schema_version: '1.0.0'` 与单轨 `tiers`，L301 注释残留 `V5.0`；未可视化展示**整机/备件双轨阶梯**、**北美春季解冻期 Q2 季节权重 `[25, 15, 25, 35]`** 及 **ERP Outbox 导出模式**。 | P1 |
| **G8** | Desktop UI — 核赔与工作台 | `src/components/warranty/AdjudicationVerdictPanel.tsx` 缺少 R33 非价格确定性规则护栏条（`Comeback 60d/200h`、`Appeal 15d`、`exception_policies[]` 边界提示）；`src/pages/RoleWorkspaces.tsx`（P9 / P10 / AGT / OPS）仍显示 V5.2 指标（`78 表`、`77/77`、`308 策略`），且 AGT 页缺「Agent / 确定性规则 / 人工签批 / 传统 GUI 兜底」四方边界卡片。 | P1 |
| **G9** | Mobile UI（`NO PRICING`） | `mobile-app/src/App.tsx` 与 `mobileData.ts` 版本标签仍为 `V5.2`，取证工单区缺少 `Comeback` / `Appeal` 确定性状态提示（严格保持零价格/零币种）。 | P2 |

---

## 2. 解决方案与目标架构（V5.3 / R34 精确契约）

### 2.1 `03-rule-engine-agreement-schema.json` 升级至 `v1.1.0`
- `$id`: `urn:fieldtwin:rules:distribution-agreement:v1.1.0`，`schema_version`: `const "1.1.0"`。
- `discount_policy`: 支持 `tier_programs[]` 双轨独立阶梯数组（每项含 `program_code`、`eligible_categories`、`discount_mode`、`tier_calc_method`、`period_type`、`attainment_basis`、`tiers`），同时保留顶层兼容说明注释（不破坏既有概念理解）。
- `exclusivity_quota`: 新增 `quarterly_weight_pct`（4 元素数组，默认 `[25, 25, 25, 25]`，示例 `[25, 15, 25, 35]` 适配 Spring Breakup）。
- `warranty_policy.coverage_clock`: 新增 `appeal_window_days`（默认 `15`）与 `max_appeal_count`（默认 `1`）。
- `warranty_policy.exclusions`: 新增 `comeback_window_days`（默认 `60`）、`comeback_window_hours`（默认 `200`）、`comeback_action`（`FLAG_FOR_HUMAN_REVIEW` / `REJECT_LABOR_ONLY` / `REJECT_ALL`）。
- `warranty_policy`: 新增 `exception_policies[]` 数组，强制声明 `reason_code`、`condition_expression_desc`、`max_temp_celsius` / `max_overage_hours` / `max_delta_amount`、`required_evidence_types[]`、`approval_tier`（`FIRST_LINE_P1` / `FOUR_EYES_P10`）。

### 2.2 `04-postgresql-ddl-draft.sql` 升级至 V5.3（82 表 = `1 tenants` + `81` 租户表）
- **既有表增量字段与约束**：
  - `agreement_versions`: 新增 `clause_provenance_json JSONB NOT NULL DEFAULT '{}'::jsonb`。
  - `warranty_claims`: `status_id` 增 `APPEALED`（13 → **14 状态**）；新增 `appeal_count INTEGER NOT NULL DEFAULT 0 CHECK (appeal_count >= 0)` 与 `appealed_at TIMESTAMPTZ`。
  - `cust_request_statuses`: `status_id` 增 `APPEALED`（13 → **14 状态**）。
  - `rls_claims_update`: 允许经销商在自有 `AUTO_REJECTED` / `REJECTED` 单据上发起申诉更新为 `APPEALED`（并受 `appeal_count` 约束，仍禁改金额/审批结论）。
  - `rls_cust_request_statuses_insert`: 允许经销商为自有处于 `APPEALED` 的单据追加 `APPEALED` 状态流水。
- **新增 4 张运行与集成平台表（均含 `tenant_id` 复合外键、无前向 FK）**：
  1. `agent_runs`（Tier B 读：OEM 全量可见，经销商仅可见自有 `WARRANTY_CLAIM` 预审记录；**OEM 独占写**）。
  2. `integration_import_batches`（**Tier B/OEM 独占读、OEM 独占写**，防跨经销商泄露原始导入文件）。
  3. `integration_staging_rows`（**Tier B/OEM 独占读、OEM 独占写**，行级错误定位与幂等去重）。
  4. `erp_sync_outbox`（**Tier B/OEM 独占读、OEM 独占写**，外键关联 `settlement_documents`，内置第 **12** 个 `row_version` 乐观锁）。
- **精确核算口径**：
  - 总表数：**82**（`tenants` + **81** 张租户表 = `M1(7) + M2(9) + M3(2) + M4(40) + M5(15) + M6(4) + Platform(4)`）。
  - `FORCE RLS` 覆盖：**81 / 81**（100%）。
  - 读隔离：`13 Tier A + 51 Tier B + 17 Tier C = 81`。
  - 写权限：`52 OEM 独占写 + 23 经销商/收件方受控写 + 6 现场追加 = 81`。
  - 离散策略：**324**（`81 × 4`，`0 FOR ALL`，严格无环 DAG）。
  - 只追加不可变触发器：**11**（不变）。
  - `row_version` 乐观锁表：**12**（`+1`: `erp_sync_outbox`）。

### 2.3 桌面端、移动端 UI 与 Archify 同步
- `src/pages/RebatesQuotaPage.tsx`: 更新 `V5.0` 注释 → `V5.3`，JSON 预览升级为 `schema_version: '1.1.0'`（含 `tier_programs[]` 与 `quarterly_weight_pct`），增加轻量 Spring Breakup 季节权重与 ERP Outbox 导出模式信息条。
- `src/components/warranty/AdjudicationVerdictPanel.tsx`: 新增非价格 R33 确定性护栏条（`Comeback 60d/200h`、`Appeal 15d`、`exception_policies[]`）。
- `src/pages/RoleWorkspaces.tsx`: 同步 P9 / P10 / AGT / OPS 指标至 V5.3（`82 表`、`81 / 81`、`324` 策略、`11 触发器`、`12 row_version`），在 AGT 页增「Agent / 确定性规则 / 人工签批 / 传统 GUI 兜底」四方边界卡。
- `mobile-app/src/App.tsx` & `mobile-app/src/data/mobileData.ts`: 同步 `V5.3`，增非价格 `Comeback` / `Appeal` 提示，严守 `NO PRICING`。
- Archify：`fieldtwin-domain-model.erd.json` + `candidate.archify.md` → 重编 `fieldtwin-big-picture.html`（`--quality showcase`）。

---

## 3. 实施清单（一次性批处理）

- [x] **Wave 1（Schema & DDL V5.3）**：升级 `03-rule-engine-agreement-schema.json` 与 `03-sample-agreement-rule.json` 至 `v1.1.0`（严格通过 Schema 校验，`additionalProperties: false`），升级 `04-postgresql-ddl-draft.sql` 至 V5.3（82 表 / 81 RLS / 324 策略 / 11 触发器 / 12 `row_version` / `APPEALED` / `clause_provenance_json`），通过 Python 静态契约审计。
- [x] **Wave 2（Docs & Archify Showcase）**：同步更新 `AGENTS.md`、`docs/README.md`、`docs/项目概览.md`、`docs/业务背景.md`、`docs/文档索引.md`、`docs/architecture/README.md`、`GLOSSARY.md`、`02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`.agents/skills/project-docs/*`，更新并编译 `fieldtwin-big-picture.html`（`--quality showcase`）。
- [x] **Wave 3（Desktop & Mobile UI）**：完成 `RebatesQuotaPage.tsx`（含 L301 注释与 `v1.1.0` JSON 预览、Spring Breakup 权重、ERP Outbox 提示）、`AdjudicationVerdictPanel.tsx`（非价格 R33 确定性护栏条）、`RoleWorkspaces.tsx`（V5.3 指标与 AGT 四方边界卡片）、`mobile-app/src/App.tsx` 与 `mobileData.ts`（`V5.3` + `NO PRICING`）细节打磨。
- [x] **Wave 4（全量验证、提交与推送）**：双端 `typecheck`/`build`、静态红线审计、隔离端口 `5189`/`5190` Playwright E2E、勾选完成本规划、`git commit && git push origin main`、关闭临时 Herdr 窗格并更新长期记忆。

---

## 4. 规划收敛记录（Continuous Clean Passes）

- **Pass 1（发现并补齐 2 处遗漏）**：全局扫描仓库后补入 `docs/architecture/03-sample-agreement-rule.json`（与 Schema `v1.1.0` 严格对齐）及 `docs/业务背景.md`（同步 V5.3 指标）。
- **Pass 2（Clean 1/3）**：复核 `03-rule-engine-agreement-schema.json` `additionalProperties: false` 与 `03-sample-agreement-rule.json` 字段映射、以及 `rls_claims_update` / `rls_cust_request_statuses_insert` 的 `APPEALED` 放行条件，无新增遗漏。
- **Pass 3（Clean 2/3）**：复核 `82 = 1 + (7+9+2+40+15+4+4)` 表计数、`81 = 13A + 51B + 17C = 52 OEM + 23 Controlled + 6 Append`、`324 = 81 × 4`、`11` 触发器、`12` `row_version` 与无环 RLS DAG，无新增遗漏。
- **Pass 4（Clean 3/3 — 收敛）**：复核桌面端/移动端 `NO PRICING` 红线、Archify 中文句长与实体宽度约束及 `AGENTS.md <= 120L` / `docs/README.md <= 100L` 预算，无新增遗漏。**连续 3 轮无修改，正式进入一次性批处理实施。**
