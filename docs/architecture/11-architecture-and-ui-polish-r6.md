# FieldTwin 第六轮深度审计与一次性改进规划（R6）：全链路领域对齐、Schema 补全与 Web UI 臻美收口

> **状态**：Draft（完成连续三轮无修改复核后一次性实施）
> **视角**：资深产品经理 × 资深架构师 × 全栈开发工程师
> **方法参考**：`AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`
> **前置基线**：`dddml-dotnet-tools@cded3d306`、`fieldtwin-prototype@c7a96f7`

## 1. 初心对照：当前设计是否「真正解决了问题」？

对照北美油田/工地设备经销原始需求（序列号资产全生命周期、型号级 3D BOM、累计阶梯返利四口径、独家代理年度考核与例外条款、双维度在保与库存宽限期、分部件穿透质保、SRT 标准工时与出车封顶、极寒人工覆写四眼原则、Append-only 财务结算、双端物理隔离），经过 R1–R5 迭代和 `GLOSSARY.md` 建立，主干设计已完整闭环。

但通过本轮跨仓代码与文档考古，我们发现 **7 个高价值的剩余漂移与细节瑕疵**（3 个架构/模型/Schema 级 + 4 个产品/Web UI 级），必须一次性清零，才能为正式产品研发打下最坚实的基础：

## 2. 考古问题列表与精准解决方案

### A. 架构师视角：领域模型、DDL、Schema 与 Archify ERD 100% 对齐

| 编号 | 优先级 | 现状问题（考古实证） | 一次性解决方案 |
| :--- | :--- | :--- | :--- |
| **A1** | P0 | **`03-rule-engine-agreement-schema.json` 与 `03-sample-agreement-rule.json` 落后于最新领域共识**：`pass_through_oems[].component_group` 仅含 4 个枚举，缺少 `AXLE_BRAKE` / `CONTROLLER_ECU` / `HEATER_BURNER` / `OTHER_TIER1_COMPONENT`；`travel_reimbursement` 缺少免赔/服务费吸收半径 `retainer_free_radius_km`（与原型 `≤ 200 km absorbed by retainer` 脱节）；`approval_thresholds` 缺少一线特批上限 `first_line_override_cap_amount`（`$250 CAD`，驱动 P1 → P10 四眼原则）。 | 升级 `03-rule-engine-agreement-schema.json` 与 `03-sample-agreement-rule.json`，补全上述 3 组确定性字段，保持 Draft 2020-12 合法。 |
| **A2** | P0 | **`04-postgresql-ddl-draft.sql` 存在 3 处细微模型缺口**：(1) `warranty_claims` 仅关联 `applied_version_id`（现行服务协议版本），缺少 `applied_coverage_id UUID REFERENCES asset_warranty_coverages(coverage_id)`（启保时锁定的质保条款快照），未在数据库层显式闭合「交付时质保条款 vs. 报修时服务费率」双快照解耦；(2) `equipment_assets` 仅有 `engine_serial_number`，缺少泛化的 `major_component_serials_json JSONB NOT NULL DEFAULT '{}'::jsonb`（支撑发电机头/空压机主机/车桥等非发动机核心外购件序列号追踪）；(3) `asset_warranty_coverages` 遗漏在 `FORCE RLS` 循环之外（当前 12 张表）。 | 在 `04-postgresql-ddl-draft.sql` 补齐 `warranty_claims.applied_coverage_id`、`equipment_assets.major_component_serials_json`，并将 `asset_warranty_coverages` 纳入 `FORCE RLS` 循环（总计 **13 张核心业务表**），同步更新 `02`、`archify/candidate.archify.md` 与原型 `OPS` 面板计数（`13 / 13`）。 |
| **A3** | P0 | **Archify 概念 ERD JSON（`archify/fieldtwin-domain-model.erd.json`）与 Web 架构透视（`mockData.ts` `SEMANTIC_LAYERS`）残留 V1 字段/表名**：ERD JSON 中 `tenant.org_name` / `base_currency`、`dealer.territory_code`、`agreement_ver.rules_json`、`sales_tx.version_id`、`warranty_cov.max_months_hours`、`claim_override.delta_amount`、`settlement.claim_id` 与 V2 DDL 命名不一致，且 `settlement` 错连 `sales_tx`（应连 `annual_quota`）；原型 `SEMANTIC_LAYERS` 仍写 `asset_instances`、`bom_nodes`、`agreement_rules`、`settlement_ledger`。 | 全面同步 `archify/fieldtwin-domain-model.erd.json` 的属性名与关系边至 V2 DDL 口径并重建 `fieldtwin-big-picture.html`（0 warning / 0 error）；同步更新 `fieldtwin-prototype/src/data/mockData.ts` 中 `SEMANTIC_LAYERS.schemaKey` 至真实 V2 表/字段名。 |

### B. 产品经理 × 全栈视角：Web UI 细节拾掇、权限红线闭环与双语臻美

| 编号 | 优先级 | 现状问题（考古实证） | 一次性解决方案 |
| :--- | :--- | :--- | :--- |
| **B1** | P0 | **质保理赔工作台（`WarrantyWorkbenchPage`）存在权限红线漏口**：当切换到经销商服务经理（`P5`）或仓库质检员（`P11`）进入 `/warranty` 时，顶部横幅提示「最终签发贷项单与人工覆写由主机厂 P1 审批」，但右侧 `AdjudicationVerdictPanel` 仍允许 `P5`/`P11` 拨动极寒覆写开关并点击签发贷项单！ | 向 `AdjudicationVerdictPanel` 传入 `canApproveOverride`（来自 `persona.canApproveOverride`）。无权审批角色进入时，锁定覆写开关与签发按钮，展示清晰的「只读预估 · 需主机厂 P1 核准」锁定态提示，彻底兑现权限红线。 |
| **B2** | P0 | **中文模式下 `WarrantyWorkbenchPage` 存在明显中英混杂**：`AdjudicationVerdictPanel` 中的确定性规则校验清单（`CHK-01`..`CHK-04`）、配件与 SRT 明细行（`description` / `ruleNote`）以及 `FieldEvidencePanel` 的 `Ship → PDI` 宽限期标注均写死为英文。 | 在 `i18n/translations.ts` 与 `AdjudicationVerdictPanel.tsx` / `FieldEvidencePanel.tsx` 补全全部校验项、明细行与库存宽限期的中英双语映射，消除中英混杂。 |
| **B3** | P1 | **残留零星旧术语 `Tier-1 Engine OEM` / `发动机追偿证据包`**：`src/i18n/translations.ts:409`、`src/data/mockData.ts:418`、`src/components/layout/SidebarRail.tsx:104`、`src/pages/RoleWorkspaces.tsx:755,825` 仍残留旧称谓。 | 全部按 `GLOSSARY.md` 统一更新为 `Tier-1 Component OEM` / `核心件追偿证据包` / `部件 SN 与小时表`。 |
| **B4** | P1 | **导航返回路径、规则 JSON 预览与键盘交互细节**：(1) 非 P1 角色进入 `/warranty` 或 `/rebates` 时，左上角返回链接写死 `to="/"` 而非 `persona.defaultRoute`；(2) `RebatesQuotaPage` 的 `Rule JSON` 预览缺少 `retainer_free_radius_km`、`first_line_override_cap_cad`、`pass_through_component_oems`；(3) `PersonaSwitcher` 下拉面板缺少 `Escape` 键关闭支持。 | 将 `/warranty`、`/rebates` 返回按钮动态绑定至 `persona.defaultRoute` 并按角色调整返回文案；补全 `Rule JSON` 预览字段；为 `PersonaSwitcher` 添加 `Escape` 键关闭监听。 |

## 3. 不改什么（Non-Goals）

- 不破坏已确立的财务与业务基准数字（`CM-2026-4418` `$487.50 / $630.00 CAD`、`SUB-KB-9921`、`+$33,200 CAD`、`1,842.4 HRS`、`OCR 99.4%`、`$82,400 / $75,000 CAD`）。
- 不改动 `mobile-app/`（已核查无旧术语残留，且保持 `NO PRICING` 物理隔离）。
- 不引入真实后端、数据库迁移脚本或第三方 API 依赖。

## 4. 三轮交叉检查记录（收敛检查）

- **检查轮次 1**（视角：第一次接手的 coding agent）：逐项核对 A1–A3、B1–B4 涉及的每一个文件路径与具体属性：`03-rule-engine-agreement-schema.json`、`03-sample-agreement-rule.json`、`04-postgresql-ddl-draft.sql`、`02-phase1-mvp-domain-model.md`、`archify/fieldtwin-domain-model.erd.json`、`archify/candidate.archify.md`、`src/data/mockData.ts`、`src/i18n/translations.ts`、`src/pages/WarrantyWorkbenchPage.tsx`、`src/pages/RebatesQuotaPage.tsx`、`src/pages/RoleWorkspaces.tsx`、`src/components/warranty/AdjudicationVerdictPanel.tsx`、`src/components/warranty/FieldEvidencePanel.tsx`、`src/components/layout/SidebarRail.tsx`、`src/components/layout/PersonaSwitcher.tsx`、`README.md` 均已定位且接口清晰。无遗漏。→ `cleanPasses = 1`。
- **检查轮次 2**（视角：负责运行时合同与数据库一致性的工程师）：复核 `04-postgresql-ddl-draft.sql` 新增 `warranty_claims.applied_coverage_id UUID REFERENCES asset_warranty_coverages(coverage_id)` 位于 `asset_warranty_coverages` 建表之后，无前向引用错误；复核 `asset_warranty_coverages` 含有 `tenant_id` 列，直接加入 `FORCE RLS` 循环合法（总计 13 张表）；复核 `03-sample-agreement-rule.json` 严格满足升级后的 `03-rule-engine-agreement-schema.json`（含 `additionalProperties: false` 校验）。无实质问题。→ `cleanPasses = 2`。
- **检查轮次 3**（视角：负责浏览器验收与双语体验的 QA/UX 工程师）：复核 `P1`（`canApproveOverride: true`）与 `P10`（`canApproveOverride: true`）仍可完整体验覆写与签发，`P5`/`P11` 进入 `/warranty` 时锁定态文案清晰且符合 `DESIGN.md` 暖石纸底 + 琥珀信号色体系；复核中文/英文模式下 `WarrantyWorkbenchPage` 无任何未翻译的英文残片；复核 `PersonaSwitcher` `Escape` 监听器在关闭时正确清理 `keydown` 事件。无实质问题。→ `cleanPasses = 3`，收敛完成，进入一次性实施。
