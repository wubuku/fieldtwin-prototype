# R41 架构反思、确定性规则引擎 Schema v1.1.0 闭环、Archify 零告警重编与双端 UI 精修规划

> **状态**：已完成（全部 12 项执行清单与双端构建、28/28 单测、Archify Showcase 零告警验证全部通过）
> **基线**：`main @ b41236f`（V5.4 · R40）
> **硬红线**：不破坏 82 表 PostgreSQL DDL 基线（`tenants` + 81 租户表、81/81 `FORCE RLS`、324 条离散策略、12 守卫触发器、12 张 `row_version` 乐观锁表）；不修改 `docs/architecture/04-postgresql-ddl-draft.sql`、根 `README.md` 与 `docs/drafts/`；不将 `Fleet` 译为「车队」；零 `<iframe>`；严守 Industrial Swiss 视觉语言与移动端/工程/RMA/终端 `NO PRICING` 隔离；`AGENTS.md <= 120` 行、`docs/README.md <= 100` 行；不触碰 `5179`/`5181` 端口。

---

## 1. 空杯考古问题清单与根因分析

### 1.1 架构师与全栈视角：确定性规则引擎 Schema v1.1.0 剩余未落地字段

逐字段核对 `docs/architecture/03-rule-engine-agreement-schema.json`、`docs/architecture/03-sample-agreement-rule.json` 与 `src/domain/rule-engine/warrantyEngine.ts` / `src/domain/mcp/tools.ts` 后，发现 4 处已写入协议 Schema 却尚未在可执行引擎中闭环的契约字段：

| 编号 | 问题点 | 现状与风险 | 解决方案 |
| --- | --- | --- | --- |
| **E1** | `coverage_clock.claim_submission_window_days` 未执行 | PowerHaus 协议约定维修完工后 `30` 天内须提交索赔，但 `WarrantyClaimInput`、`warrantyEngine.ts` 与 `MCP_TOOL_MANIFEST` 均未消费该字段，超期单据可能被误判为 `AUTO_APPROVED`。 | 在 `WarrantyClaimInput` 与 MCP `evaluate_warranty_adjudication` 入参 Schema 增加可选 `days_since_repair_completion?: number`（向后兼容）。引擎新增 `WARRANTY_SUBMISSION_WINDOW` 审计轨迹：当传入值大于 `claim_submission_window_days` 时，置 `requires_human_review = true` 并写入 `SUBMISSION_WINDOW_EXCEEDED`（Fail-Closed，绝不自动批准）。 |
| **E2** | `labor_reimbursement.parts_markup_pct` 未生效 | Schema 支持 `0..50%` 配件管理加价率（PowerHaus 默认 `0%`），但 `warrantyEngine.ts` 对 `PART` 行直接取 `claimedAmount`，未来签约含配件加价的经销商将出现金额静默偏差。 | 对 `APPROVED` 与 `PENDING_HUMAN_REVIEW` 状态的 `PART` 行按 `1 + (parts_markup_pct ?? 0) / 100` 计算核定额（`roundCurrency`），`0%` 场景与原金额完全一致。 |
| **E3** | `fallback_policy.allow_whole_unit_claim` 未拦截 | 当协议显式配置 `allow_whole_unit_claim: false` 时，`catalog_match_status === 'WHOLE_UNIT'` 的 `PART` 行目前仍落入 `APPROVED`。 | 在 `warrantyEngine.ts` 中对 `WHOLE_UNIT` 部件行检查 `fallback_policy.allow_whole_unit_claim === false`：命中时确定性拒赔（`status: 'REJECTED'`, `approved_amount: 0`, `reason_code: 'WHOLE_UNIT_CLAIM_NOT_ALLOWED'`）。 |
| **E4** | `pass_through_oems[].routing_action` 被静默丢弃 | PowerHaus 协议明确区分 Kubota/Kohler/ComAp（`ROUTE_TO_OEM_PARTNER`）与 Stamford/Nidec Leroy-Somer（`MANUAL_SPLIT_CLAIM`），但 `WarrantyLineAdjudication` 只返回 `pass_through_oem` 而未透出 `routing_action`，下游审批与 UI 无法区分自动穿透与手工拆单。 | 在 `WarrantyLineAdjudication` 新增 `pass_through_routing_action: 'ROUTE_TO_OEM_PARTNER' | 'MANUAL_SPLIT_CLAIM' | null` 并在匹配 `pass_through_oems` 时原样透出；保持全行穿透时 `verdict === 'OEM_PASS_THROUGH'` 不变。 |
| **E5** | 回归单测基线扩充 | 当前 `npm test` 为 `24/24`，尚未覆盖 E1–E4。 | 在 `src/domain/__tests__/ruleEngineAndMcp.test.ts` 新增 4 组单测，基线提升至 **`28/28`**。 |

### 1.2 架构师与文档 / Archify 视角

| 编号 | 问题点 | 现状与风险 | 解决方案 |
| --- | --- | --- | --- |
| **A1** | Archify Showcase 存在 3 条长句告警且停留在 R40 | `docs/architecture/archify/candidate.archify.md` 在 L98（235 字）、L159（253 字）、L160（290 字）触发 `explainer/writing-sentence-length` 告警，且来源引用与 ERD 仍标注 R40 / 24 单测。 | 精炼拆分 L98、L159、L160 三处超长句，补充 `@source r41plan`，同步 `fieldtwin-domain-model.erd.json` 并用 `--quality showcase` 重编 `docs/architecture/archify/fieldtwin-big-picture.html`，达成 **0 errors / 0 warnings**。 |
| **A2** | 顶层文档版本与测试数漂移 | `docs/项目概览.md`（L72/L76）、`docs/业务背景.md`（L133）、`docs/缺口清单.md`（L22）仍停留在 `R39` / `21/21 npm test`；其余索引文档需同步至 `R41` / `28/28`。 | 一次性同步 `docs/项目概览.md`、`docs/业务背景.md`、`docs/缺口清单.md`、`AGENTS.md`、`docs/README.md`、`docs/architecture/README.md`、`docs/architecture/02-phase1-mvp-domain-model.md` 与 `docs/文档索引.md`。 |

### 1.3 产品经理与双端 UI 精修视角

| 编号 | 问题点 | 现状与风险 | 解决方案 |
| --- | --- | --- | --- |
| **U1** | 移动端 `WorkEffort` 工单号全机型硬编码 | `mobile-app/src/App.tsx` 第 619 行无论切换哪台设备都固定显示 `WorkEffort: WE-2026-0891`，与 `BF-4LTHB7P`、`LT20-LED`、`LH-750K` 资产上下文脱节。 | 在 `mobile-app/src/data/mobileData.ts` 为每台 `MobileAsset` 增加 `workEffortId`（如 `WE-2026-0918`、`WE-2026-0891`、`WE-2026-0874`、`WE-2026-0912`），并在 `mobile-app/src/App.tsx` 动态渲染（严守 `NO PRICING`）。 |
| **U2** | 核赔裁决明细行未展示穿透路由动作 | `src/components/warranty/AdjudicationVerdictPanel.tsx` 仅展示 `[ComAp]`，未呈现 `ROUTE_TO_OEM_PARTNER` / `MANUAL_SPLIT_CLAIM`，与 E4 单一事实源未完全贯通。 | 在 `PASS_THROUGH` 行项的规则备注尾部透出 `pass_through_routing_action`（如 `[ComAp · ROUTE_TO_OEM_PARTNER]`），提升核赔可解释性。 |
| **U3** | P9 租户管理台规则引擎与模型版本徽章滞后 | `src/pages/RoleWorkspaces.tsx`（L1510–1511）仍显示 `V5.4 · R40` 与 `ZERO-LLM · 24 TESTS`。 | 同步为 `V5.4 · R41` 与 `ZERO-LLM · 28 TESTS`，并补充 `claim_submission_window_days` / `parts_markup_pct` / `allow_whole_unit_claim` / `routing_action` 能力说明。 |
| **U4** | 角色切换器弹出菜单缺少无障碍标签 | `src/components/layout/PersonaSwitcher.tsx` 第 100 行 `role="menu"` 容器缺少 `aria-label`。 | 补充中英双语 `aria-label`，完善读屏体验。 |

---

## 2. 迭代考古复检记录（连续 3 轮零实质修改收敛门禁）

- **Pass 1（初稿成文）**：汇总 E1–E5、A1–A2、U1–U4 共 11 项高价值改进；排除多行 `<button>` 正则假阳性（`HeroDigitalTwin.tsx:330` 与 `mobile-app/src/App.tsx:970` 均已有 `type="button"`）。
- **Pass 2（零实质修改）**：全文复检 `src/domain/rule-engine/types.ts`、`warrantyEngine.ts` 与 `src/domain/mcp/tools.ts`，确认 E1–E4 字段名、枚举及 MCP `input_schema` 精确对齐，无遗漏字段。
- **Pass 3（零实质修改）**：复检 `docs/项目概览.md`、`docs/业务背景.md`、`docs/缺口清单.md` 与 `fieldtwin-domain-model.erd.json`，确认全部漂移行号与计数准确。
- **Pass 4（零实质修改）**：复检 `AGENTS.md`、`docs/README.md`、`docs/architecture/README.md`、`docs/文档索引.md` 与移动端 `mobileData.ts`，连续 3 轮无实质变更，满足收敛门禁。

---

## 3. 执行清单

- [x] **E1**：`warrantyEngine.ts` + `types.ts` + `tools.ts` 落地 `claim_submission_window_days`（`days_since_repair_completion`）确定性超期复核门禁
- [x] **E2**：`warrantyEngine.ts` 落地 `labor_reimbursement.parts_markup_pct` 配件加价率计算
- [x] **E3**：`warrantyEngine.ts` 落地 `fallback_policy.allow_whole_unit_claim === false` 确定性拒赔分支
- [x] **E4**：`types.ts` + `warrantyEngine.ts` 透出 `pass_through_routing_action`
- [x] **E5**：`ruleEngineAndMcp.test.ts` 新增 4 组回归测试（达成 `28/28`）
- [x] **A1**：精炼 `candidate.archify.md` 3 处长句并更新 `fieldtwin-domain-model.erd.json`，重编 `fieldtwin-big-picture.html`（`--quality showcase`，0 errors / 0 warnings）
- [x] **A2**：同步 `docs/项目概览.md`、`docs/业务背景.md`、`docs/缺口清单.md`、`AGENTS.md`、`docs/README.md`、`docs/architecture/README.md`、`docs/architecture/02-phase1-mvp-domain-model.md`、`docs/文档索引.md`
- [x] **U1**：移动端 `mobileData.ts` + `App.tsx` 动态绑定各资产 `workEffortId`
- [x] **U2**：桌面端 `AdjudicationVerdictPanel.tsx` 展示 `pass_through_routing_action`
- [x] **U3**：桌面端 `RoleWorkspaces.tsx`（P9）同步 `V5.4 · R41` 与 `28 TESTS`
- [x] **U4**：桌面端 `PersonaSwitcher.tsx` 为 `role="menu"` 增加 `aria-label`
- [x] **V1**：桌面端与移动端 `typecheck` / `test` / `build`、红线巡检、清理 `tsconfig.tsbuildinfo`、`git commit` 与 `git push origin main`
