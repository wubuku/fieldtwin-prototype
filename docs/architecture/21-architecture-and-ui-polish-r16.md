# FieldTwin 第十六轮（R16）全栈深度审计与精修规划

> **方法论**：先做代码与文档全量考古，梳理架构、DDL、文档/Archify 与桌面/移动端原型的所有缺口与漂移，形成本规划并迭代复审——**直到连续 3 轮独立复审零新增修改**，再一次性批量落地实施并验证构建与推送。

---

## 一、初心对照与核心审视结论

对照北美油田与工地移动设备经销（PowerHaus 等区域租赁/经销商）的初始目标与 R15 确立的「统一 `Product` × 可选多对多时态 `ProductAssoc` × L0→L3 渐进增强」原则，本轮从 **资深架构师 + 资深产品经理 + 全栈开发工程师** 三个视角对 `dddml-dotnet-tools` 与 `fieldtwin-prototype` 进行了全量考古，收敛以下 **4 大类、12 项高价值问题**：

---

## 二、问题清单与一次性修复方案

### A. 架构与 PostgreSQL DDL（`04-postgresql-ddl-draft.sql`）

1. **[A1] `standard_repair_times` 缺少自引用防呆约束**
   - **现状**：`product_assocs` 已加 `CHECK (product_id <> product_id_to)`，但 `standard_repair_times.context_parent_product_id` 允许等于 `product_id`。
   - **方案**：增加 `CHECK (context_parent_product_id IS NULL OR context_parent_product_id <> product_id)`。
2. **[A2] `claim_line_items` 缺少 `catalog_match_status` 与 `product_id` / `claimed_part_number` 的语义一致性约束，且 `product_assocs` 缺少活跃边部分索引**
   - **现状**：L0 无 BOM 报修（`line_type = 'PART'`）可能出现 `catalog_match_status = 'UNCATALOGED'` 但 `claimed_part_number` 为空，或 `BOM_MATCHED` / `CATALOG_MATCHED` / `WHOLE_UNIT` 但 `product_id` 为空的脏数据。
   - **方案**：
     - 在 `claim_line_items` 增加复合 `CHECK`：
       - `line_type <> 'PART' OR (catalog_match_status = 'UNCATALOGED' AND NULLIF(BTRIM(claimed_part_number), '') IS NOT NULL) OR (catalog_match_status IN ('BOM_MATCHED', 'CATALOG_MATCHED', 'WHOLE_UNIT') AND product_id IS NOT NULL)`；
     - 在 `product_assocs` 增加活跃边部分索引 `idx_product_assocs_active ON product_assocs (tenant_id, product_id, assoc_type, from_date) WHERE thru_date IS NULL`。

### B. 领域文档与 Archify 全景页（`02`, `05`, `GLOSSARY.md`, `README.md`, `archify/candidate.archify.md`）

3. **[D1] `02-phase1-mvp-domain-model.md` 残余 V2 标题与「车队」旧称**
   - **现状**：第 21 行标题仍为 `## 二、V2 核心实体关系图（ER Model）`；第 58 行与第 75 行仍残留 `租赁车队自用` / `转入租赁商自有车队(立即启保)`。
   - **方案**：标题改为 `## 二、V3（R15）核心实体关系图（ER Model）`，两处旧称统一替换为 `自持租赁设备池自用` / `转入自持租赁设备池(立即启保)`。
4. **[D2] `05-user-personas-and-domain-model-reflection.md` 仍停留在 V2 表名与「租赁车队」旧称**
   - **现状**：P4 角色约束仍写 `model_revision`，反思 7 仍写 `租赁车队`，反思 8、第三节模块 4、ER 图与第四节演进清单仍使用已合并的 `EquipmentModel` / `ModelRevision` / `PartCatalog`、`equipment_models` / `part_catalogs` 与 `V2 DDL`。
   - **方案**：完整同步为 V3（R15）统一 `Product` + 时态 `ProductAssoc`（说明在 R15 中如何用 `from_date/thru_date` 替代 `model_revisions` 并解除 3D/BOM 强耦合），同步 Mermaid ER 图，并清除全部 `车队` 残留。
5. **[D3] `archify/candidate.archify.md` 与 `README.md` 细节对齐 V3（R15/R16）**
   - **现状**：`candidate.archify.md` 中 P4 行仍写 `按型号批次版本生效`；`#reflection-roadmap` 仍仅列 V2 改造，未纳入 R15 产品/BOM 解耦；`README.md` 对 `archify` 文件的说明仍写 `V2`。
   - **方案**：更新 `candidate.archify.md`（P4 角色、演进路线表新增 R15 行）与 `README.md`（登记 R16 规划并更新 Archify 描述），重新执行 `archify.mjs finalize explainer ... --quality showcase` 编译 `fieldtwin-big-picture.html` 至 0 warning。
6. **[D4] `GLOSSARY.md` 存在 V2 模块旧名与已废弃列名残留**
   - **现状**：第二节仍写 `4) 资产孪生与机型 BOM`；第四节「易损件免责」仍引用旧列 `(`is_wear_and_tear`)`（V3/R15 已迁移为 `products.category_tags` 标签如 `'WEAR_AND_TEAR'` / `'FILTERS'`）。
   - **方案**：同步更新为 `4) 统一产品、可选 BOM 与资产孪生` 及 `products.category_tags`。

### C. 桌面端 Web UI 原型（`fieldtwin-prototype/src/`）

7. **[U1 · Critical] 质保理赔工作台与 OCR 大图弹窗在 L0 场景（`heater_l0`）下多处数据与资产上下文自相矛盾**
   - **现状**：切换至 `LH-750K (L0 无 BOM)` 时，`WarrantyWorkbenchPage.tsx` 页眉仍显示 `G100-T4F`；`FieldEvidencePanel.tsx` 的双维时钟仍显示 `18.3 MOS` / `1,842.4 HRS` / `2024-03-14` / `2024-06-14`（与右侧 `CHK-01` 的 `9.4/24 mos & 648.2/2,000 HRS on PH-HT75-2025-11022` 直接矛盾）；实拍证据卡、现场技师调度手记以及 `EvidenceLightbox.tsx`（固定读取 `t.evidence[photo.id]`）均未切换到 `PH-HT75-2025-11022`（`Fort St. John Site B, BC`, `-31°C`, `00648.2 HRS`, `IGN-MOD-750`）。
   - **方案**：在 `WarrantyScenario`（`mockData.ts`）中引入场景级资产上下文（`assetModelEn/Zh`, `shippedDate`, `commissioningDate`, `monthsElapsed`, `monthsLimit`, `hoursLogged`, `hoursLimit`, `evidencePhotos`（含双语 `title/subtitle/confidence`）, `dispatchNote`），让 `WarrantyWorkbenchPage.tsx`、`FieldEvidencePanel.tsx`、`EvidenceLightbox.tsx` 与 `useWarrantyAdjudication.ts` 全部由当前 `scenario` 单数据源驱动。
8. **[U2] `AdjudicationVerdictPanel.tsx` 的 L0 结案提示未响应 `enrichBomOptIn` 开关**
   - **现状**：关闭「边理赔、边沉淀 BOM（推送 P4 工程候选）」开关后结案，提示语仍固定宣称已推送 `IGN-MOD-750` 给 P4。
   - **方案**：按 `enrichBomOptIn` 动态切换 `heater_l0` 结案确认文案（开启：提示已推送 P4；关闭：仅提示 `CM-2026-4425` 已签发，未推送 BOM 候选）。
9. **[U3] P4（工程与 BOM 管理员）工作台、角色元数据、导航栏与 P10（售后总监）视图滞后于 R15**
   - **现状**：`RoleWorkspaces.tsx` 中 `EngineeringBomView`（P4）仍仅展示 `G100-T4F Rev 2024.B` 静态列表；`personas.ts` 与 `SidebarRail.tsx` 中 P4 仍写 `model revision` / `按批次版本生效`；`WarrantyDirectorView`（P10）仍写 `V2 DDL`。
   - **方案**：在 `EngineeringBomView` 新增「L0→L3 产品与 BOM 成熟度目录」（`G100-T4F` L3 / `LT20-LED` L2 / `LH-750K` L0）及可交互的「理赔驱动 BOM 沉淀收件箱」（支持一键核准 `IGN-MOD-750` + `2.0h` SRT 将 `LH-750K` 从 L0 晋级为 L2，或驳回）；同步 `personas.ts` 与 `SidebarRail.tsx` 的 P4 文案及 `WarrantyDirectorView` 的 `V3 (R15) DDL` 标识。
10. **[U4] 桌面端首页 `translations.ts` 的 `layer-2` 双语文案滞后于 R15**
    - **现状**：`mockData.ts` 已更新为 `Unified Product & Optional BOM` / `L0–L3 FLEXIBLE`，但 `translations.ts` 的 `en.layers['layer-2']` 与 `zh.layers['layer-2']` 仍写 `Model-Level 3D BOM Twin` / `机型级 3D BOM 孪生`。
    - **方案**：同步更新 `translations.ts` 中英双语 `layer-2` 标题、副标题、徽章与收益说明，保持与 `SEMANTIC_LAYERS` 完全一致。
11. **[U5] `RebatesQuotaPage.tsx` 可执行规则 JSON 预览缺失 R15 `fallback_policy` 节点**
    - **现状**：规则预览中的 `warranty_policy` 未展示 `fallback_policy`，与 `03-sample-agreement-rule.json` 口径漂移。
    - **方案**：在 `RebatesQuotaPage.tsx` 的规则 JSON 预览中补全与 `03-sample-agreement-rule.json` 一致的 `fallback_policy` 配置块。

### D. 移动端离线 App 原型（`fieldtwin-prototype/mobile-app/src/`）

12. **[M1 · Critical] 移动端 L2 设备（`LT20-LED` 照明灯塔）错误复用 `G100-T4F` 发电机 BOM 列表**
    - **现状**：切换至 L2 设备 `PH-LT20-2023-44109`（`LT20-LED` 20kW LED 移动照明灯塔）时，`App.tsx` 仍渲染 `G100-T4F` 的 `CUTAWAY_PARTS`（包含 `Kubota V3800`、`ST-4420-12V`）；默认语音手记也固定写死 `-28°C` 发电机起动马达；底部第 2 个 Tab 始终写死 `3D 选件`。
    - **方案**：在 `mobileData.ts` 新增 `LT20_BOM_PARTS`（LED 灯头总成、液压桅杆绞盘、Kubota D1105 充电机、光控控制盒）以及各设备专属默认语音手记；`App.tsx` 按当前 `asset` 动态读取对应 BOM 列表、切换设备时重置选中部件与非自定义语音手记，且底部第 2 个 Tab 标签按设备成熟度动态显示（L3：`3D 选件` / L2：`BOM 选件` / L0：`L0 直报`）。

---

## 三、连续三次零修改复审记录（收敛追踪）

| 复审轮次 | 审视范围 | 新发现 / 修改内容 | 连续零修改计数 |
| :--- | :--- | :--- | :---: |
| **Pass 1（初稿建立）** | `02` / `03` / `04` / `05` / `README` / `archify/*` / 桌面端核心核赔组件 & `RoleWorkspaces` / 移动端 `App` + `mobileData` | 建立初版 R16 规划（A1–A2、D1–D3、U1–U4、M1，共 10 项） | `0 / 3` |
| **Pass 2（交叉考古）** | `RebatesQuotaPage` / `HeroDigitalTwin` / `AlbertaFieldPulse` / `App.tsx` / `personas.ts` / `EvidenceLightbox` / `GLOSSARY.md` | 新增 **D4**（`GLOSSARY.md` 旧列名与模块名）、**U5**（`RebatesQuotaPage` 规则预览补 `fallback_policy`），完善 **U1**（`EvidenceLightbox` 场景化）与 **U3**（`personas.ts` P4 同步），共 12 项；计数归零 | `0 / 3` |
| **Pass 3（布局与工具考古）** | `SidebarRail` / `PersonaSwitcher` / `utils.ts` / `useRebateSimulator` | 完善 **U3**（补充 `SidebarRail.tsx` 中 P4 导航 `按批次版本生效` / `Model Revisions` 同步为 R15 `Product × ProductAssoc (L0→L3)`）；计数归零 | `0 / 3` |
| **Pass 4（架构与数据一致性复审）** | 复核 `04-postgresql-ddl-draft.sql`（21 表 RLS 读写分离、4 不可变触发器、A1/A2 约束）× `03-rule-engine-agreement-schema.json` × `03-sample-agreement-rule.json` | 无新增缺口，全部已由 A1–A2 覆盖 | `1 / 3` |
| **Pass 5（文档与 Archify 一致性复审）** | 复核 `02` / `05` / `GLOSSARY.md` / `README.md` / `candidate.archify.md` / `fieldtwin-domain-model.erd.json` 术语、表名与角色口径 | 无新增缺口，全部已由 D1–D4 覆盖 | `2 / 3` |
| **Pass 6（双端 UI 与权限红线复审）** | 复核桌面端 15 角色路由守卫、`NO PRICING`、`L3/L2/L0` 资产上下文切换、BOM 沉淀闭环及移动端 L2/L0 降级 | 无新增缺口，全部已由 U1–U5、M1 覆盖 — **正式收敛，进入一次性实施** | `3 / 3` |
