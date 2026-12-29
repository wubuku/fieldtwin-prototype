# FieldTwin R39 架构反思、确定性引擎精修、Archify 同步与 UI/文档收口规划

> **规划基准**：`HEAD: f865020`（V5.4 · R38，`main` 分支）  
> **考古视角**：资深产品经理 + 资深架构师 + 全栈开发工程师  
> **规划收敛方法**：遵循 `PLANNING.md`，执行多轮空杯考古与交叉复核，直至连续 3 轮无实质性修改（`3/3`）后一次性实施并验证。  
> **不可突破红线**：保持 82 表基线（`tenants` + 81 租户表、81/81 `FORCE RLS`、324 条离散策略、12 守卫触发器、12 表 `row_version`）；不改动 `04-postgresql-ddl-draft.sql`、根 `README.md` 与 `docs/drafts/`；`Fleet` 禁止译为「车队」；零 `<iframe>`；严守 Industrial Swiss 色板与 `NO PRICING` 隔离。

---

## 一、空杯考古发现的问题清单（R39）

### A. 确定性规则引擎边界与契约精修（架构师 × 全栈视角）

1. **[R39-01a] 多原厂穿透质保误归因（`warrantyEngine.ts:249–253, 304–308`）**
   - **现状**：`03-sample-agreement-rule.json` 在 `pass_through_oems[]` 中为 `DIESEL_ENGINE` 声明了 `Kubota` 与 `Kohler` 两家原厂，为 `ALTERNATOR` 声明了 `Stamford` 与 `Nidec Leroy-Somer` 两家原厂；但 `warrantyEngine.ts` 仅凭 `p.component_group === line.component_group` 匹配第一项，导致 `Kohler` 发动机（如 `BF-4LTHB7P-ASM04`）与 `Nidec Leroy-Somer` 发电机头（`BF-4LTHB7P-ASM05`）永远被误路由至 `Kubota` / `Stamford`。
   - **方案**：在 `WarrantyLineInput` 中新增可选 `pass_through_oem_name?: string`，并在 `PART` / `LABOR` 穿透匹配时校验 `(!line.pass_through_oem_name || p.oem_name.toLowerCase() === line.pass_through_oem_name.toLowerCase())`。

2. **[R39-01b] `travel.max_round_trip_km` 往返里程上限未参与计算（`warrantyEngine.ts:378–383`）**
   - **现状**：`03-sample-agreement-rule.json` 明确配置 `max_round_trip_km: 400`、`retainer_free_radius_km: 200`、`rate_per_km: 0.85`、`max_claim_cap_amount: 250.0`，但引擎直接用 `rtKm - freeRadius` 计费而忽略了 `max_round_trip_km`。例如往返 `600 km` 时被算成 `(600 - 200) * 0.85 = $340` 再截顶 `$250`，而非合法上限 `(min(600, 400) - 200) * 0.85 = $170`。
   - **方案**：先执行 `effectiveRtKm = travel.max_round_trip_km !== undefined ? Math.min(rtKm, travel.max_round_trip_km) : rtKm`，再计算 `billableKm = Math.max(0, effectiveRtKm - freeRadius)`。

3. **[R39-01c] `fallback.missing_srt_action` 未按枚举分支执行（`warrantyEngine.ts:340–353`）**
   - **现状**：Schema `v1.1.0` 定义了 `missing_srt_action: 'ROUTE_TO_HUMAN_REVIEW' | 'APPLY_DEFAULT_CAP_THEN_REVIEW'`，但引擎无条件对缺失 SRT 的人工行套用 `default_labor_cap_hours` 截断。
   - **方案**：仅当 `missing_srt_action === 'APPLY_DEFAULT_CAP_THEN_REVIEW'` 时按 `default_labor_cap_hours` 截断（`FALLBACK_DEFAULT_LABOR_CAP`）；当 `missing_srt_action === 'ROUTE_TO_HUMAN_REVIEW'` 时保留申报工时（仅受协议小时费率约束）、标记 `requiresHumanReview = true` 与 `reason_code: 'FALLBACK_MISSING_SRT_REVIEW'`。

4. **[R39-02] 单元测试覆盖补齐（18/18 → 21/21）**
   - **方案**：在 `src/domain/__tests__/ruleEngineAndMcp.test.ts` 中新增 3 条回归用例，分别验证多原厂穿透路由（`Kohler` / `Nidec Leroy-Somer`）、`max_round_trip_km = 400` 里程上限与 `missing_srt_action = 'ROUTE_TO_HUMAN_REVIEW'` 分支。

### B. 桌面端 UI 细节与单一事实源收口（产品经理 × 全栈视角）

5. **[R39-03] `AdjudicationVerdictPanel.tsx` 工单条硬编码与证据源不一致**
   - **现状**：
     - `WorkEffort V5.4` 审计条在全部 5 个理赔场景下均硬编码显示 `WE-2026-0891`、`WEGS_PROD_NEEDED: ST-4420-12V × 1`、`TimeEntry: STANDARD_LABOR 1.5h`，切换到 `BF-4LTHB7P`（3D 灯塔）或 `LH-750K`（L0 加热器）时严重穿帮；
     - `coldGatePreview` 传入硬编码 `['WEATHER_LOG', 'FAILED_PART_PHOTO']`，未复用 `scenarioEvidenceTypes`；
     - `buildScenarioEngineLines` 未显式传递 `pass_through_oem_name`。
   - **方案**：动态派生 `WE-${scenario.claimNumber.replace('WC-', '')}`、场景对应备件与 `engineEval` 实算工时；`coldGatePreview` 统一复用 `scenarioEvidenceTypes`；为 `KB-V3800-FR09`/`LBR-ENG-310` 传入 `'Kubota'`，为 `BF-4LTHB7P-ASM07` 传入 `'ComAp'`。

6. **[R39-04] `RoleWorkspaces.tsx` P8/P9 交互与版本标识精修**
   - **现状**：P8 `EngineOemSubrogationView` 的导出 ZIP 按钮点击后无法重置演示状态；P9 `ItAdminConsoleView` 仍标注 `V5.4 · R38`。
   - **方案**：将 P8 导出按钮改为可切换演示状态；更新 P9 为 `V5.4 · R39` 并补充多原厂穿透与差旅里程封顶说明。

### C. 架构文档、领域词汇表与 Archify 全景页校准（架构师视角）

7. **[R39-05] `docs/architecture/05-user-personas-and-domain-model-reflection.md` 结构错误与表数矛盾**
   - **现状**：
     - 第三节模块 4 仍写 `36 张租户表`（漏列 V5.2 四表），且缺失第 7 条「AI 运行态与外部集成平台层（4 张租户表）」，与同段公式 `1 + 7 + 9 + 2 + 40 + 15 + 4 + 4 = 82` 自相矛盾；
     - 第三节 Mermaid ER 图停留在 V4.9（缺少 `AgreementProductAppl`、`ProductCategory`、`ProductFeature`、`WorkEffort`、`TimeEntry`、`Shipment`、`AgentRun`、`IntegrationImportBatch`、`ErpSyncOutbox`）；
     - 第四节条目 15（V5.2）与 16（V5.3–V5.4）被误放在「留待 Phase 1.5 / Phase 2 演进」小节末尾，且 Phase 2 第 4 条仍称 `WorkEffortGoodStandard` 延后至 Phase 2，与条目 15 冲突。
   - **方案**：一次性修正表数分项（40 + 4 = 补齐 82 表公式）、升级 Mermaid ER 图至 V5.4、将条目 15–16 移回 Phase 1 MVP 并删除矛盾措辞，同时补充条目 17（R36–R39 零 LLM 确定性引擎与 Stdio MCP Server 闭环）。

8. **[R39-06] `docs/architecture/GLOSSARY.md` 补齐 R34–R39 规范术语**
   - **现状**：`DataResource` 仍仅列 3 种作用域（漏 `OEM_INTERNAL`）；缺少 `ExceptionPolicy`、`FallbackPolicy`、`ComebackWindow`、`APPEALED`、`clause_provenance_json` × `AgentRun`、`IntegrationImportBatch` × `ErpSyncOutbox` 及零 LLM 确定性引擎 / Stdio MCP Server 条目。
   - **方案**：按既有模块结构补齐全部 R34–R39 规范术语，保持与 DDL/Schema/代码 1:1 对齐。

9. **[R39-07] 顶层文档、索引与 `AGENTS.md` 同步**
   - **现状**：`docs/项目概览.md` §2 仍称桌面端后端为「无（前端 mock + 静态 3D 资源）」、§6 停留在 `R33–R36`；`docs/业务背景.md` §4.3 停留在 `R35/R36`；`docs/缺口清单.md` 与 `AGENTS.md` 停留在 `R38` / `18/18`。
   - **方案**：同步上述文件并登记本规划文档至 `docs/architecture/README.md` 与 `docs/文档索引.md`（保持 `AGENTS.md <= 120` 行、`docs/README.md <= 100` 行）。

10. **[R39-08] Archify V5.4 源文档与 `fieldtwin-big-picture.html` 实编同步**
    - **方案**：更新 `docs/architecture/archify/candidate.archify.md` 与 `fieldtwin-domain-model.erd.json`（引入 `@source r39plan`，同步 `R39` 与 `21/21` 测试基线），运行 `archify.mjs finalize explainer` 重编 `fieldtwin-big-picture.html`。

---

## 二、3 轮规划自审记录（PLANNING.md 收敛闸门）

| 复核轮次 | 考古核对范围 | 实质性变更 | 收敛计数 |
| :--- | :--- | :--- | :--- |
| **Pass 1** | 交叉比对 `03-sample-agreement-rule.json`、`warrantyEngine.ts`、`rebateEngine.ts`、`AdjudicationVerdictPanel.tsx` 与 `RoleWorkspaces.tsx` | 确认 `pass_through_oem_name`、`max_round_trip_km`、`missing_srt_action` 与 `WorkEffort V5.4` 动态化无遗漏；`rebateEngine.ts` 无残余边界缺口 | `1/3`（零修改） |
| **Pass 2** | 交叉比对 `05` 反思文档、`GLOSSARY.md`、`docs/项目概览.md`、`docs/业务背景.md`、`docs/缺口清单.md`、`AGENTS.md` 与 `docs/README.md` | 确认全部 82 表口径、`OEM_INTERNAL`、`APPEALED` 与 R39 索引条目一致；确认不触碰根 `README.md`、`docs/drafts/` 与 `04-postgresql-ddl-draft.sql` | `2/3`（零修改） |
| **Pass 3** | 交叉比对 `candidate.archify.md`、`fieldtwin-domain-model.erd.json`、红线检查清单与验证命令 | 确认全部 8 项任务（R39-01 ~ R39-08）闭环无冲突，可一次性实施 | `3/3`（收敛通过） |

---

## 三、实施与验收追踪清单

- [x] **R39-01**：修复 `types.ts` 与 `warrantyEngine.ts`（多原厂穿透匹配、`max_round_trip_km` 封顶、`missing_srt_action` 分支）
- [x] **R39-02**：在 `ruleEngineAndMcp.test.ts` 新增 3 条回归单测（`npm test` 21/21 全绿）
- [x] **R39-03**：修复 `AdjudicationVerdictPanel.tsx` 动态 `WorkEffort V5.4` 审计条、`coldGatePreview` 证据源与 `pass_through_oem_name`
- [x] **R39-04**：精修 `RoleWorkspaces.tsx` P8 导出重置与 P9 `V5.4 · R39` 标识
- [x] **R39-05**：修正 `docs/architecture/05-user-personas-and-domain-model-reflection.md` 表数、Mermaid ER 图与 Phase 1/2 章节错位
- [x] **R39-06**：更新 `docs/architecture/GLOSSARY.md`（`OEM_INTERNAL` 与 R34–R39 规范术语）
- [x] **R39-07**：同步 `docs/项目概览.md`、`docs/业务背景.md`、`docs/缺口清单.md`、`docs/architecture/README.md`、`docs/文档索引.md`、`AGENTS.md`
- [x] **R39-08**：同步 `candidate.archify.md` / `fieldtwin-domain-model.erd.json` 并重编 `fieldtwin-big-picture.html`，执行全量门禁与 `git commit && git push origin main`
