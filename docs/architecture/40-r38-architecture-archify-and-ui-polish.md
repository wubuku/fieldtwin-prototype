# R38 架构文档收口、Archify V5.4 实编同步与双端 UI/SSOT 精修规划

> **基准版本**：`HEAD: 6b2bbfb`（V5.4 / R37），含工作区待提交的 3 项 R37 微瑕修复。
> **规划方法**：严格遵循 `PLANNING.md` 三视角深度考古（资深架构师 / 资深产品经理 / 全栈开发工程师）+ 连续 3 轮审视零实质修改收敛后一次性实施。
> **硬红线（零容忍）**：严禁破坏 82 表 DDL 基线（`tenants` + 81 租户表、81/81 `FORCE RLS`、324 条离散策略、12 个守卫触发器、12 张 `row_version` 乐观锁表）；严禁将 `Fleet` 译为「车队」；严禁引入 `<iframe>` 与非瑞士色值（`violet-*`/`sky-*`/`#0d131d`/`#121720`/`#EAE8E2`/`#E8E6E0`）；严禁触碰根 `README.md` 与 `docs/drafts/`；保持 `AGENTS.md ≤ 120 行`、`docs/README.md ≤ 100 行`；坚守 `mobile-app/`、P4/P11/EU 的 `NO PRICING` 隔离。

---

## 一、`37-first-principles-gap-analysis-and-remediation.md` 复检结论

经逐条核对 R33 提出的 4 类核心缺口（`37-first-principles-gap-analysis-and-remediation.md`），确认如下：

1. **P0（Agent 运行态与条款溯源，3 表 + `agreement_versions` 3 列）**：已于 R34（V5.3）落地至 `04-postgresql-ddl-draft.sql`，并于 R35（V5.4）补齐 `agent_runs` HITL 审计列与复合外键；R36/R37 落地零 LLM 确定性引擎（`src/domain/rule-engine/`）与 Stdio JSON-RPC 2.0 MCP Server（`src/domain/mcp/server.ts`）。**结论：已闭环。**
2. **P1（业务规则 5 处缝隙与 `APPEALED` 状态）**：已于 R34 升级规则 Schema `v1.1.0`（`exception_policies[]`、`comeback_window_*`、`appeal_window_days`、`max_appeal_count`、`max_overage_hours`、`max_delta_amount`），R35/R36 加固 `guard_warranty_claim_dealer_mutation()` 与 `claim_contents.evidence_type` 枚举，R37 修复引擎 4 处 Fail-Open / `stock_grace_limit_months` / `>500h` PM 门禁 / `INCREMENTAL` `min_units` 边界。**结论：已闭环；仅剩前端 `SystemAgentPipelineView` 与 `RebatesQuotaPage` 的展示层静态 Mock 未切换至 `SAMPLE_AGREEMENT_RULE` / `MCP_TOOL_MANIFEST` 单一事实源（纳入本次 R38 修复）。**
3. **P2（Excel/ERP 接入对账 `integration_import_batches` + `erp_sync_outbox`）**：已于 R34 落库、R35 补齐 `OEM_INTERNAL` RLS 隔离与复合外键。**结论：已闭环。**
4. **P3（Agent vs 确定性规则 vs 人审 vs GUI 四方边界铁律）**：已固化于 `AGENTS.md` §5、`docs/业务背景.md`、`src/domain/mcp/tools.ts`（`FORBIDDEN_AGENT_FINAL_STATUSES`）。**结论：已闭环。**

---

## 二、R38 三视角深度考古问题清单与解决方案

### A. R37 尾项微瑕收口（已实施于工作区，纳入本次统一回归与提交）

| 编号 | 位置 | 问题描述 | 解决方案 |
| :--- | :--- | :--- | :--- |
| **R38-01** | `src/domain/mcp/server.ts`、`src/domain/__tests__/node-test.d.ts`、`ruleEngineAndMcp.test.ts` | 文件末尾无条件调用 `startStdioServer()`，若其他模块 `import { handleJsonRpcMessage }` 会自动挂载 `process.stdin` 导致进程挂起 | 使用 `pathToFileURL(process.argv[1]).href === import.meta.url` 主入口守卫，仅直接执行时启动 Stdio 监听，并补齐防挂起回归单测 |
| **R38-02** | `src/components/warranty/AdjudicationVerdictPanel.tsx`、`src/pages/WarrantyWorkbenchPage.tsx`、`src/hooks/useWarrantyAdjudication.ts` | 裁决金额已由确定性引擎 SSOT 实时产出，但 `AdjudicationVerdictPanel` 仍留有冗余 `finalPayout` prop，且 `useWarrantyAdjudication.ts` 仍保留死代码 `finalPayout` 计算 | 移除组件与页面层的冗余 `finalPayout` prop（已改），并同步清理 `src/hooks/useWarrantyAdjudication.ts` 中的死代码 `finalPayout`（R38 补清） |
| **R38-03** | `src/components/warranty/AdjudicationVerdictPanel.tsx` | 传给规则引擎的 `attached_evidence_types` 曾为全场景写死常量（恒含 `WEATHER_LOG` 与 `MAINTENANCE_LOG`），导致异常路径未被真实证据组合驱动 | 按场景动态推导 `scenarioEvidenceTypes`（仅 `supportsColdWeatherOverride` 场景附 `WEATHER_LOG`，`filter` 场景仅申诉后附 `MAINTENANCE_LOG`），移交引擎 Fail-Closed 门禁判定 |

### B. 产品经理与 UI/UX 视角（桌面端 + 移动端细节拾掇与 SSOT 消除漂移）

| 编号 | 位置 | 问题描述 | 解决方案 |
| :--- | :--- | :--- | :--- |
| **R38-04** | `src/pages/RebatesQuotaPage.tsx:531, 535` | **线上显示 Bug**：`formatCadWhole(38500)` 已默认返回 `"$38,500 CAD"`，JSX 末尾又拼接 ` CAD`，导致页面直接渲染 `$38,500 CAD CAD` 与 `$29,800 CAD CAD` | 删除两处多余后缀 ` CAD`，恢复规范瑞士货币格式 `$38,500 CAD` / `$29,800 CAD` |
| **R38-05** | `src/pages/RebatesQuotaPage.tsx:542-610` | **SSOT 断裂**：底部可折叠 `Rule JSON` 预览块手工拼装旧版简略对象（缺 `exception_policies[]`、`appeal_window_days`、`max_appeal_count`、`comeback_window_*`，且 `pass_through_oems` 误写为字符串数组） | 直接导入 `SAMPLE_AGREEMENT_RULE` 并叠加当前试算器 `calcMode` / `quarterly_weight_pct` 实时渲染，与 `03-sample-agreement-rule.json` 100% 单一事实源对齐 |
| **R38-06** | `src/pages/RoleWorkspaces.tsx`（`SystemAgentPipelineView`、`WarrantyDirectorView`、`ItAdminConsoleView`） | 1）`SystemAgentPipelineView` 的条款溯源 Diff 卡片（含 PDF 原文摘录与编译后 JSON）仍写死旧字段 `max_extra_hrs: 1.5` / `requires_exif_voice: true`；MCP 工具门面卡片仅列 5 条纸面 REST 路径，未展示真实可运行的 4 个 `MCP_TOOL_MANIFEST` 工具与 `FORBIDDEN_AGENT_FINAL_STATUSES` 守卫；2）`WarrantyDirectorView`（P10）仍标 `V5.3 OFBiz DDL` 及旧代码 `SEVERE_COLD_CORROSION`；3）`ItAdminConsoleView`（P9）仍标 `R35` 且未体现 R36–R38 零 LLM 规则引擎与 Stdio MCP Server | 1）在 `SystemAgentPipelineView` 中直接导入 `SAMPLE_AGREEMENT_RULE` 与 `MCP_TOOL_MANIFEST`，使 PDF 摘录与编译规则双侧 100% 对齐 `EX_COLD_WEATHER_EXTRACTION`（`max_overage_hours: 0.8`、`max_delta_amount: 250`、`required_evidence_types: ["WEATHER_LOG", "FAILED_PART_PHOTO"]`、`approval_tier: "FIRST_LINE_P1"`），并实时渲染 4 个可运行 Stdio MCP 工具及 `npm run mcp:server` / `FORBIDDEN_AGENT_FINAL_STATUSES` 守卫；2）更新 P10 为 `V5.4 OFBiz DDL` 与 Schema `v1.1.0` 标准例外码；3）更新 P9 至 `V5.4 / R38` 并新增 `deterministic_rule_engine_and_mcp` 策略条目 |
| **R38-07** | `mobile-app/src/App.tsx:348,816,1182-1183`、`mobile-app/src/data/mobileData.ts:618,624` | 移动端顶栏、3D 缓存角标、离线包校验提示与包元数据仍停留在 `V5.3`，与桌面端及 DDL `V5.4` 漂移 | 统一升级为 `V5.4`（严守 `NO PRICING` 隔离，零价格字段引入） |

### C. 资深架构师视角（领域模型文档一致性、Archify V5.4 实编与活文档同步）

| 编号 | 位置 | 问题描述 | 解决方案 |
| :--- | :--- | :--- | :--- |
| **R38-08** | `docs/architecture/02-phase1-mvp-domain-model.md` | 1）L14 模块四写 `36 张租户表`，与 L8 总式 `1 + 7 + 9 + 2 + 40 + 15 + 4 + 4 = 82` 矛盾（V5.2 新增 `party_fixed_asset_assignments`/`work_effort_party_assignments`/`work_effort_statuses`/`work_effort_good_standards` 4 表已为 40 张）；2）L183 状态跃迁合法矩阵仍把 `AUTO_REJECTED`、`REJECTED` 写成终态，与上方 Mermaid 状态图（`AUTO_REJECTED/REJECTED → APPEALED → PENDING_HUMAN_REVIEW`）直接矛盾；3）第五节未补充 R36/R37 已落地的 4 个可运行 Stdio JSON-RPC 2.0 MCP 工具（`src/domain/mcp/server.ts`）与 `FORBIDDEN_AGENT_FINAL_STATUSES` 守卫 | 1）修正模块四表数为 `40 张租户表` 并补齐 V5.2 新增 4 表枚举；2）修正状态跃迁合法矩阵，明确 `AUTO_REJECTED`/`REJECTED` 在 `appeal_window_days` 窗口期内可跃迁至 `APPEALED → PENDING_HUMAN_REVIEW`，仅 `SETTLED` 为绝对终态；3）第五节补充 Stdio JSON-RPC 2.0 MCP Server 4 工具契约与防绕过守卫 |
| **R38-09** | `docs/architecture/archify/candidate.archify.md`、`fieldtwin-domain-model.erd.json`、`fieldtwin-big-picture.html`、`src/domain/__tests__/ruleEngineAndMcp.test.ts` | 1）`candidate.archify.md` 仍保留未勾选待办 `- [ ] 用 PowerHaus FY26 规则 JSON（含 fallback_policy）跑通 L3...与 L0...回归测试`，且未体现 R36–R38 已落地的零 LLM 规则引擎、Stdio MCP Server 与 16+ 项回归测试；2）`fieldtwin-domain-model.erd.json` 仍标 `R35`；3）`fieldtwin-big-picture.html` 需通过 Archify CLI 重新编译同步 | 1）在 `ruleEngineAndMcp.test.ts` 补齐 L3（`ST-4420-12V` + Kubota 透传）与 L0（`IGN-MOD-750` 缺失 SRT 走 `fallback_policy`）端到端回归单测（确保勾选 100% 由真实测试背书）；2）更新 `candidate.archify.md` 与 `fieldtwin-domain-model.erd.json` 至 V5.4 / R38 并勾选该验收项；3）调用 `/Users/yangjiefeng/.agents/skills/archify/bin/archify.mjs finalize explainer` 重编 `fieldtwin-big-picture.html` 并验证零告警 |
| **R38-10** | `docs/缺口清单.md`、`docs/architecture/README.md`、`docs/文档索引.md`、`AGENTS.md` | 1）`docs/缺口清单.md` §2 P1 仍称「仓库 `package.json` 无 `test` 脚本」，已过时（R36/R37 已有 `npm test` 与 `npm run mcp:server`）；2）`docs/architecture/README.md`、`docs/文档索引.md` 尚未登记 `40-r38-architecture-archify-and-ui-polish.md` 与 R36–R38 里程碑；3）`AGENTS.md` 第 8 行仍写 `R36 闭环加固完成` | 1）更新 `docs/缺口清单.md`，区分已闭环的规则引擎/MCP 单测（`npm test`）与尚待补齐的 Playwright 浏览器自动化 E2E；2）在 `docs/architecture/README.md` 与 `docs/文档索引.md` 登记 R36–R38 文档与成果；3）更新 `AGENTS.md` 至 R38（保持 `≤ 120` 行） |

---

## 三、三轮收敛自审记录（`PLANNING.md` 规范）

| 轮次 | 审视焦点 | 核查结果 | 实质修改 | 连续无修改计数 |
| :--- | :--- | :--- | :--- | :--- |
| 第 1 轮（补修） | **冷读者与代码行号核验**：对照 `RebatesQuotaPage.tsx`、`RoleWorkspaces.tsx`、`sampleRule.ts`、`mcp/tools.ts`、`candidate.archify.md` 逐行核对 | 发现 `SystemAgentPipelineView` 左侧 PDF 原文摘录也需与右侧 `EX_COLD_WEATHER_EXTRACTION` 同步对齐，且 P9 需补入 `deterministic_rule_engine_and_mcp` 条目 | 已补入 R38-06 | `0/3`（重置） |
| 第 2 轮 | **冷读者与需求闭环**：重核用户全部要求（3 项 R37 微瑕、复检 `37` 号文档、架构师领域模型/Archify、PM 双端 UI 精修、`git commit && push`） | 10 项（R38-01 至 R38-10）全量闭环，零遗漏 | 无 | `1/3` |
| 第 3 轮 | **代码与数据可行性**：核实导入路径（`@/domain/rule-engine/sampleRule`、`@/domain/mcp/tools`）、`02` 模块四真实 40 表构成、Archify CLI 命令与路径 | 全部导出符号、路径、类型与表数 100% 匹配代码库现状 | 无 | `2/3` |
| 第 4 轮 | **验证与交付风险**：核实双端构建、单测（目标 `18/18`）、Archify `finalize explainer`、红线零违规、`tsconfig.tsbuildinfo` 恢复与 `git push` | 全部验证门禁与回滚防护完备，无阻塞风险 | 无 | **`3/3`（收敛通过）** |

---

## 四、验收与验证方案

1. **桌面端与确定性引擎**：`npm run typecheck && npm test && npm run build`（要求 `18/18` 或以上全绿，零 TS/Vite 报错）。
2. **移动端**：`cd mobile-app && npm run typecheck && npm run build`（零报错，确认无 `CAD`/价格泄露）。
3. **Archify 全景页实编**：`node /Users/yangjiefeng/.agents/skills/archify/bin/archify.mjs finalize explainer docs/architecture/archify/candidate.archify.md docs/architecture/archify/fieldtwin-big-picture.html --json`（验证 `status: ok`）。
4. **红线与文档长度核验**：确认 0 处 `CAD CAD`、0 处 `V5.3`（`src/` 与 `mobile-app/src/`）、0 处 `车队` / `<iframe>` / 禁色，`AGENTS.md ≤ 120` 行，`docs/README.md ≤ 100` 行，根 `README.md` 与 `docs/drafts/` 未被触碰，82 表 DDL 基线未变动。
5. **交付收口**：`git checkout -- tsconfig.tsbuildinfo` → `git status` 检查 → `git commit` → `git push origin main` → 工作区完全干净。

---

## 五、实施进度（实施阶段实时更新）

- [x] R38-01：`src/domain/mcp/server.ts` 主入口守卫与防挂起单测
- [x] R38-02：`useWarrantyAdjudication.ts` 死代码 `finalPayout` 清理（组件与页面层已完成）
- [x] R38-03：`AdjudicationVerdictPanel.tsx` 场景化 `attached_evidence_types` 推导
- [x] R38-04：`RebatesQuotaPage.tsx` 修复 `CAD CAD` 重复渲染 Bug
- [x] R38-05：`RebatesQuotaPage.tsx` Rule JSON 预览切换至 `SAMPLE_AGREEMENT_RULE` SSOT
- [x] R38-06：`RoleWorkspaces.tsx`（`SystemAgentPipelineView` SSOT、`WarrantyDirectorView` V5.4、`ItAdminConsoleView` R38）
- [x] R38-07：`mobile-app` 版本徽章统一升级至 `V5.4`
- [x] R38-08：`02-phase1-mvp-domain-model.md` 模块四表数（40 表）、状态机矩阵与第五节 MCP 工具同步
- [x] R38-09：补齐 L3/L0 `fallback_policy` 回归单测 + 更新并实编 Archify V5.4 全景页
- [x] R38-10：更新 `docs/缺口清单.md`、`docs/architecture/README.md`、`docs/文档索引.md`、`AGENTS.md` 并执行全量验证与 `git commit && push`
