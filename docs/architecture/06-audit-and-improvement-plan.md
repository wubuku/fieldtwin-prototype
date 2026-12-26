# FieldTwin 全面审计与一次性改进规划（V2 架构 × 产品体验 × 代码一致性）

> **状态**：`draft`（严格三轮交叉检查中）  
> **审计视角**：资深产品经理 + 资深架构师 + 全栈开发工程师  
> **规范依据**：`AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`  
> **覆盖仓库**：
> - `dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`（文档、DDL、Archify HTML、Stitch 归档）
> - `fieldtwin-prototype/`（桌面端 Web 原型 + 独立 `mobile-app/` 移动端原型）

---

## 一、为什么改（现状问题与价值）

通过代码与文档全量考古，确认当前双仓库存在 **三类系统性断层**：

1. **文档与数据库草案出现「V1 / V2 裂脑」**：`05-user-personas-and-domain-model-reflection.md` 已完成 8 项架构反思并列出 5 项 Phase 1 MVP 必改项，但 `02-phase1-mvp-domain-model.md` 与 `04-postgresql-ddl-draft.sql` 仍停留在 V1；且 Archify 规划文档（`candidate.archify.md`）误将 `IN_RENTAL_FLEET`（出租车队周期）标为 Phase 2，与 `05` 结论冲突。
2. **跨端与跨页业务数据口径不统一 + 1 处返利算术错误**：桌面端 `mockData.ts`、角色工作台 `RoleWorkspaces.tsx`、移动端 `mobileData.ts` 混用了两套发动机型号（`V3800` vs `V3307`）、两套配件号（`ST-4420-12V` vs `FT-ST-3307`）、两套车队规模（`184` vs `142`）与两套贷项单号（`CM-2026-4418` vs `CM-2026-0891`）；且 `ACTION_QUEUE` 中 Tier-3 追溯返利增量误写为 `+$38,400 CAD`（按 `$1.42M × 4% = $56,800` → `$1.50M × 6% = $90,000` 计算，真实增量为 **`+$33,200 CAD`**）。
3. **UI 设计语言细节脱落与运行时瑕疵**：
   - `fieldtwin-prototype/tailwind.config.ts` 只定义了 `slate-muted` 未定义 `muted`，导致 `PersonaSwitcher.tsx` 与 `RoleWorkspaces.tsx` 中大量 `text-muted` 类名失效（二级文字退化为深黑，层次感丧失）。
   - `RoleWorkspaces.tsx` 混用了 `emerald-*` 等非设计系统色阶，且 P3/P8 操作按钮缺少交互反馈；`AdjudicationVerdictPanel.tsx` 规则明细与报价行未完整随中英文切换；P6 移动端预览框仍用原生 checkbox。
   - `mobile-app` 端口 `5180` 与本机 `Toonflow-app` 冲突，缺少 Google Fonts（`Outfit` / `Geist` / `JetBrains Mono`）与 inline SVG Favicon（产生 `/favicon.ico` 404），英文模式下语音转写示例文案仍为中文。

**成功定义**：
- 所有文档、DDL、Archify HTML 对同一限界上下文内的六大模块、V2 实体与 Phase 1/2 边界 **100% 口径一致**。
- 桌面端与移动端核心资产、发动机、配件、贷项单号与返利算术 **零冲突**。
- 桌面端与移动端严格遵循 `ui-prototype/DESIGN.md`（Industrial Swiss Edition），修复全部 `text-muted` 失效、死按钮、缺失字体与 Favicon 404。
- 两端 `npm run build` 均为 `0 error`，并通过 Chrome + Playwright 实机验证关键页面截图与控制台零报错。

---

## 二、改什么（分级问题清单与解决方案）

### A. 领域模型、DDL 与 Archify 架构文档（`dddml-dotnet-tools`）

| 编号 | 级别 | 现状问题（源码证据） | 解决方案 | 目标文件 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | P0 | `04-postgresql-ddl-draft.sql` 仍为 V1：缺少 `principals`、`org_memberships`、`agreement_versions`、`asset_warranty_coverages`、`claim_adjudication_overrides`、`settlement_documents`；`equipment_assets` 缺少 `selling_dealer_id` / `current_custodian_dealer_id` / `IN_RENTAL_FLEET` / `engine_serial_number`；`warranty_claims` 缺少 `servicing_dealer_id`；`credit_memos` 写死 `CHECK (amount > 0)` | 升级为 **V2 PostgreSQL 16+ DDL**：补齐上述 5 项 MVP 必改表/列，将 `credit_memos` 泛化为 `settlement_documents`（支持 `CREDIT_MEMO` / `DEBIT_MEMO` / `REBATE_ACCRUAL` + `reversed_doc_id` + `fx_rate_snapshot`），将 `ROUTED_TO_ENGINE_OEM` 从工单互斥终态剥离为行项目标记与 Phase 2 `oem_subrogation_cases` 预留，并附带标准 `ENABLE / FORCE ROW LEVEL SECURITY` 策略草案 | `04-postgresql-ddl-draft.sql` |
| **A2** | P1 | `02-phase1-mvp-domain-model.md` 仍写「4 个核心模块」、旧 ER 图与旧状态机，与 `05` 冲突 | 更新为 **V2 领域模型**（同一限界上下文内的六大模块、V2 ER 图、`IN_RENTAL_FLEET` 状态机、结构化人工覆写与 `SettlementDocument` 不变量） | `02-phase1-mvp-domain-model.md` |
| **A3** | P1 | `archify/candidate.archify.md` 路线图表将「出租车队周期」误标为 Phase 2；未体现移动端 `mobile-app/` 物理隔离架构与 `NO PRICING` 构建边界 | 修正 `candidate.archify.md` 将 `IN_RENTAL_FLEET` 归入 **Phase 1 MVP 必改**，补充移动端独立子项目隔离说明，并重新运行 `archify.mjs` 生成 `archify/fieldtwin-big-picture.html` | `archify/candidate.archify.md`, `archify/fieldtwin-big-picture.html` |

### B. 跨端业务数据与算术口径统一（`fieldtwin-prototype` + `mobile-app`）

**唯一权威基线（Canonical Baseline）**：
- 经销商：`PowerHaus Equipment Rentals`（协议 `AGR-CA-2026-PH01 v2.1`）
- 活跃车队：`184` 台
- 主力示范设备：`PH-G100-2024-88412`（`G100-T4F` · `100kW Towable Diesel Generator`）
- 发动机 OEM：`Kubota V3800 Tier-4F`（SN: `KB-V38-992014`）
- 故障件（`#03`）：`ST-4420-12V`（`12V Heavy-Duty Starter Motor Assembly`，`SRT 1.5 HRS`，`$300` 净件 + `$187.50` 标准人工 = `$487.50 CAD`；`-28°C` 覆写 `+$142.50` = **`$630.00 CAD`**）
- 贷项单号：`CM-2026-4418`
- 加热器型号：`LH-750K`（`750K BTU Flameless Heater`）
- 返利追溯悬崖：`YTD Net $1,420,000`（Tier-2 `4.0%` = `$56,800`）→ 距 Tier-3 `6.0%`（`$1,500,000`）差 **`$80,000`**；达标后全额追溯至 `$90,000`，增量 **`+$33,200 CAD`**

| 编号 | 级别 | 现状问题 | 解决方案 | 目标文件 |
| :--- | :--- | :--- | :--- | :--- |
| **D1** | P0 | `mockData.ts` 中 `ACTION_QUEUE` 写 `+$38,400 CAD`（算术错误，与 `P7` 的 `+$33,200 CAD` 冲突） | 修正为 `+$33,200 CAD`，并核查 `translations.ts` 对应中英文文案 | `src/data/mockData.ts`, `src/i18n/translations.ts` |
| **D2** | P1 | `RoleWorkspaces.tsx`（P3/P4/P6/P8）与 `mobileData.ts` 使用 `V3307` / `FT-ST-3307` / `142` 台 / `HT750-FL` / `CM-2026-0891`，且 `RoleWorkspaces.tsx:229` 存在 **`-$28°C`** 错字（多出 `$` 符号） | 全部对齐至权威基线（`Kubota V3800`、`ST-4420-12V`、`184` 台、`LH-750K`、`CM-2026-4418`），并修正 `-$28°C` → `-28°C` | `src/pages/RoleWorkspaces.tsx`, `mobile-app/src/data/mobileData.ts`, `ui-prototype/mobile-stitch/README.md` |
| **D3** | P2 | `dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/README.md` 未索引 `06-audit-and-improvement-plan.md`，且对 `02`/`04`/`fieldtwin-prototype` 的描述停留在初版（未提及 `mobile-app/` 与 V2 升级） | 同步更新文档总索引 `README.md` | `README.md` |

### C. 桌面端与移动端 UI 统一设计语言打磨（`fieldtwin-prototype`）

| 编号 | 级别 | 现状问题 | 解决方案 | 目标文件 |
| :--- | :--- | :--- | :--- | :--- |
| **U1** | P0 | `tailwind.config.ts` 未定义 `muted`，导致 `PersonaSwitcher.tsx` 与 `RoleWorkspaces.tsx` 中 `text-muted` 失效 | 统一替换 `text-muted` → `text-slate-muted`，恢复 `DESIGN.md` 规定的 `#63636B` 次级文字层次 | `src/components/layout/PersonaSwitcher.tsx`, `src/pages/RoleWorkspaces.tsx` |
| **U2** | P1 | `RoleWorkspaces.tsx` 混用 `emerald-*` 色阶；P3「批量推送 NetSuite」与 P8「导出追偿证据 ZIP」为无反馈死按钮；P6 预览框用原生 checkbox；P5 进入 `/warranty` 无角色视角提示 | 替换为 `moss` / `moss-bg` 标准语义色；为 P3/P8 按钮增加本地状态反馈提示；P6 改用与 `AdjudicationVerdictPanel` 一致的工业拨动开关，并加独立移动端运行入口说明；P5 在 `WarrantyWorkbenchPage` 顶部显示只读/经销商协作提示条 | `src/pages/RoleWorkspaces.tsx`, `src/pages/WarrantyWorkbenchPage.tsx` |
| **U3** | P1 | 桌面端 `index.html` 与移动端 `mobile-app/index.html` 均缺 Favicon（浏览器默认 `/favicon.ico` 404）；`mobile-app/index.html` 未加载 `Outfit` / `Geist` / `JetBrains Mono` 字体 | 为两端添加内联 SVG Data-URI `FT` Favicon；为 `mobile-app/index.html` 引入 Google Fonts，对齐 `DESIGN.md` 字体规范 | `index.html`, `mobile-app/index.html` |
| **U4** | P1 | `mobile-app` 端口 `5180` 与本机 `Toonflow-app` 冲突；英文模式下语音备忘录默认仍是中文；存在无用 `<CloudOff />` 隐藏节点；`tailwind.config.js` 的 `amber-tint` 为 `#FFF4E8` 与桌面端 `#FFF7ED` 不一致 | 移动端端口改为 **`5181`**（`strictPort: true`）；将 `memoText` 改为按 `locale` 双语联动（除非用户手动录音覆盖）；移除隐藏节点；对齐 `amber-tint: '#FFF7ED'` | `mobile-app/vite.config.ts`, `mobile-app/tailwind.config.js`, `mobile-app/src/App.tsx` |

---

## 三、不改什么（Non-Goals）

- **不接入真实后端 / 数据库 / ERP API**：两端原型继续保持确定性本地状态 + `localStorage` 持久化，不引入环境变量、认证密钥或外部服务依赖。
- **不破坏既有路由与已验证演示旅程**：保留 `/`、`/warranty`、`/rebates`、`/role/*` 全部路由及 9 角色切换体验；不删减桌面端 `SemanticBindingRail` 默认收起开关。
- **不重新生成 Stitch 远程设计稿**：本轮未授权 `@Stitch`，仅更新本地文档与可运行代码。
- **不擅自终止本机已有 `Toonflow-app`（5180）进程**：通过将 `mobile-app` 迁至 `5181` 端口优雅规避冲突。

---

## 四、实施顺序与依赖关系

1. **阶段 1（文档与 DDL 基线对齐）**：更新 `04-postgresql-ddl-draft.sql` → `02-phase1-mvp-domain-model.md` → `archify/candidate.archify.md` → `ui-prototype/mobile-stitch/README.md` → 重新生成 `archify/fieldtwin-big-picture.html`。
2. **阶段 2（数据口径与桌面端 UI 精修）**：修复 `mockData.ts` / `translations.ts` → 统一 `RoleWorkspaces.tsx` / `PersonaSwitcher.tsx` 的 `text-slate-muted` 与 `moss` 语义色、补齐 P3/P8 按钮交互与 P6 开关 → 更新 `WarrantyWorkbenchPage.tsx` P5 提示 → 更新桌面端 `index.html` Favicon。
3. **阶段 3（独立移动端原型精修）**：更新 `mobile-app/vite.config.ts`（`5181`）→ `mobile-app/tailwind.config.js` → `mobile-app/index.html`（Favicon + Google Fonts）→ `mobile-app/src/data/mobileData.ts` → `mobile-app/src/App.tsx`（EN 语音转写联动 + 清理死代码）。
4. **阶段 4（构建与真实浏览器验收）**：通过 `w45:p1` 执行两端 `npm run build`（`0 error`）、Archify 重建校验、Playwright 真实浏览器截图检查（桌面端 P1/P2/P3/P5 + 移动端 `5181` 端口，验证 **0 console error、0 page error、0 broken image**）。
5. **阶段 5（双仓库提交推送）**：提交并推送 `dddml-dotnet-tools` 与 `fieldtwin-prototype`，确认两端 `git status -s` 均为空。

---

## 五、验收标准

- [ ] `04-postgresql-ddl-draft.sql` 覆盖 `05` 中的全部 5 项 MVP 必改项与 RLS 策略模板，且无语法错误。
- [ ] `archify/fieldtwin-big-picture.html` 重新生成通过，内容中 `IN_RENTAL_FLEET` 归类为 Phase 1 MVP，且全文维持「同一限界上下文内的六大模块」表述。
- [ ] 桌面端与移动端检索 `V3307` / `FT-ST-3307` / `HT750-FL` / `38,400` 均为 0 处（全部对齐为 `V3800` / `ST-4420-12V` / `LH-750K` / `33,200`）。
- [ ] 桌面端 `src/` 中检索 `text-muted` 为 0 处。
- [ ] `fieldtwin-prototype` 与 `fieldtwin-prototype/mobile-app` 各自 `npm run build` 退出码 `0`。
- [ ] 真实浏览器访问桌面端与移动端（`5181` 端口）：`0 console error`（包括无 `/favicon.ico` 404）、`0 page error`、所有图片 `naturalWidth > 0`。
- [ ] 两端仓库 `git status -s` 均为空且已推送远端。

---

## 六、风险与回滚

- **风险**：修改 `RoleWorkspaces.tsx` 时误动组件 props 类型。**应对**：实施后立即跑 `tsc -b && vite build` 全量类型检查。
- **风险**：`mobile-app` 迁至 `5181` 后，旧的 `127.0.0.1:5180` 后台进程仍在运行。**应对**：不杀 `Toonflow-app`，验收时使用 `5181` 端口并明确告知用户新端口。
- **回滚策略**：两个仓库均为干净 git 状态起步，若任一步回归失败可通过 `git diff` 精确回退。
