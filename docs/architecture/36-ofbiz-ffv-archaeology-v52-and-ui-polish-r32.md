# R32 / V5.2 架构考古、OFBiz × assetmaint × FFV 规范模型补齐与 UI 精修实施计划

> **状态**：live（已通过连续 3 轮零修改收敛审校）  
> **基线**：`fieldtwin-prototype` `main` @ `0ad95d8`（V5.1，74 张表，73/73 读写分离 `FORCE RLS`，292 条离散策略，10 个防篡改触发器，11 张 `row_version` 乐观锁表）。  
> **目标**：严格遵循「只要是 OFBiz 中有的久经考验模型，绝不重复发明轮子」原则，完成 `ofbiz-framework`、`ofbiz-plugins/assetmaint` 与 `FreshFruitAndVegetableTraceability`（FFV）深度考古，升级领域模型至 **V5.2（78 张表）**，同步全仓文档与 Archify Showcase HTML，并完成桌面端（`src/`）与移动端（`mobile-app/src/`）的 V5.2 领域对齐与细节精修。

---

## 1. 深度考古发现与领域反思（OFBiz Framework × Plugins × FFV）

### 1.1 已检视的权威源码
- `~/Documents/apache/ofbiz-framework/applications/datamodel/entitydef/accounting-entitymodel.xml`：`PartyFixedAssetAssignment`、`FixedAssetProduct`。
- `~/Documents/apache/ofbiz-framework/applications/datamodel/entitydef/workeffort-entitymodel.xml`：`WorkEffortPartyAssignment`、`WorkEffortStatus`、`WorkEffortGoodStandard`。
- `~/Documents/apache/ofbiz-plugins/assetmaint/entitydef/entitymodel.xml`：核心视图 `FixedAssetMaintWorkEffortAndPartyAssignment`、`FixedAssetMaintWorkEffortAndTimeEntry`、`ItemIssuanceInventoryItemAndProduct`。
- `/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability/dddml/WorkEffortGoodStandard.yaml`、`InventoryTransfer.yaml`、`QaInspection.yaml`。

### 1.2 核心问题清单与架构裁决（V5.1 遗留痛点）

| 编号 | 视角 | V5.1 现状与痛点 | OFBiz × assetmaint × FFV 规范解法 | 采纳决策 |
|---|---|---|---|---|
| **G1** | 架构 / 租赁与托管履历 | `fixed_assets` 仅用静态可变列（`current_custodian_dealer_party_id`、`end_user_party_id`）存当前占用方；油田设备在租赁公司（如 Suncor 井场 → 经销商堆场 → CNRL 井场 → 委外服务商）间高频流转，缺少**时态托管与租赁分配历史**，双时钟质保起算争议（库龄宽限 vs 投入租赁池）无历史凭据 | 采纳 `accounting-entitymodel.xml` `PartyFixedAssetAssignment`：`party_fixed_asset_assignments`（`party_id`, `role_type_id`, `fixed_asset_id`, `from_date`, `thru_date`, `allocated_date`, `status_id`, `comments`） | **采纳（M4 +1 表）** |
| **G2** | 架构 / 工单人员派工 | `ofbiz-plugins/assetmaint` 的核心视图 `FixedAssetMaintWorkEffortAndPartyAssignment` 明确将维保工单与技师/分包商的时态派工解耦；V5.1 的 `work_efforts` 仅记录服务商组织 `servicing_dealer_party_id`，缺少个人技师/分包商的派单、接单、改派与在岗状态（`PRTYASGN_OFFERED` → `ASSIGNED` → `ACCEPTED` → `COMPLETED`） | 采纳 `workeffort-entitymodel.xml` + `assetmaint`：`work_effort_party_assignments` | **采纳（M4 +1 表）** |
| **G3** | 架构 / 工单状态审计 | V5.1 中 `warranty_claims`、`return_headers`、`shipments` 均已有只追加防篡改状态流水表（`cust_request_statuses`、`return_statuses`、`shipment_statuses`），唯独 `work_efforts` 缺少只追加状态轨迹，现场维修 SLA 争议缺少防篡改时间戳证据 | 采纳 `workeffort-entitymodel.xml` `WorkEffortStatus`：`work_effort_statuses` + 第 **11** 个 `prevent_ledger_mutation()` 只追加触发器 | **采纳（M4 +1 表 +1 触发器）** |
| **G4** | 架构 / 计划领料对照 | 500h 预防性保养或现场抢修工单缺少「标准/计划领料清单（`WEGS_PROD_NEEDED`）」与「实际发料（`item_issuances`）」「索赔行项（`claim_line_items`）」的结构化对照底座 | 采纳 `workeffort-entitymodel.xml` + FFV `WorkEffortGoodStandard.yaml`：`work_effort_good_standards` | **采纳（M4 +1 表）** |
| **G5** | 架构边界（防过度设计） | `AgreementRole`、`ShipmentPackage`、`ReturnAdjustment`、`OrderHeader`/`Invoice`/`Quote` | 1) FieldTwin 协议为严格双边（OEM ↔ 经销商），无需 `AgreementRole`；2) 尺寸/保价包裹拆箱（`ShipmentPackage`）留待 Phase 2 承运商面单 API 对接；3) 财务扣回/调整已由只追加 `settlement_documents` 规范承载；4) 不替代 NetSuite/SAP ERP 订单与总账系统 | **明确暂缓（Non-Goals）** |
| **G6** | 产品 / UI 细节精修 | 1) `RebatesQuotaPage.tsx` 仍残留 `AgreementProductAppl · V5.0` 标签及硬编码 `$38,500 CAD` / `$29,800 CAD`（应使用 `formatCadWhole` 并升级至 V5.2）；2) 桌面端 `AdjudicationVerdictPanel.tsx` 与 `RoleWorkspaces.tsx`（P9/P10/AGT/OPS）及移动端 `mobile-app/src/App.tsx` 需同步呈现 V5.2 指标（78 表 / 77/77 FORCE RLS / 308 策略 / 11 触发器）及 `PartyFixedAssetAssignment`、`WorkEffortPartyAssignment`、`WorkEffortGoodStandard`、`WorkEffortStatus`（严守 P4/P11/EU/Mobile `NO PRICING`） | 一次性在 Wave 3 同步桌面端与移动端 UI，保持 Industrial Swiss 统一设计语言与零价格泄露 | **采纳（Wave 3）** |

---

## 2. V5.2 精确算术与静态契约目标

| 维度 | V5.1 基线 | V5.2 变更 | V5.2 目标 |
|---|---|---|---|
| 总表数 | 74（`1 tenants` + 73 租户表） | `+4`（全部位于 M4） | **78**（`1 tenants` + 77 租户表） |
| 模块分布（租户表） | M1(7) M2(9) M3(2) M4(36) M5(15) M6(4) | M4 `+4`（`party_fixed_asset_assignments`, `work_effort_party_assignments`, `work_effort_statuses`, `work_effort_good_standards`） | **M1(7) M2(9) M3(2) M4(40) M5(15) M6(4) = 77** |
| FORCE RLS 覆盖 | 73 / 73（100%） | `+4` | **77 / 77（100%）** |
| 读分层（Read Tiers） | Tier A(13) + Tier B(43) + Tier C(17) = 73 | Tier B `+4`（全部继承父表 `fixed_assets` / `work_efforts` 隔离范围） | **Tier A(13) + Tier B(47) + Tier C(17) = 77** |
| 写分层（Write Tiers） | OEM独占(48) + 经销商受控(20) + 现场追加(5) = 73 | 经销商受控 `+3`（`party_fixed_asset_assignments`, `work_effort_party_assignments`, `work_effort_good_standards`）；现场追加 `+1`（`work_effort_statuses`） | **OEM独占(48) + 经销商受控(23) + 现场追加(6) = 77** |
| 离散 RLS 策略数 | 292（`0 FOR ALL`） | `+16`（`4 × 4`） | **308**（`0 FOR ALL`，无环 DAG） |
| 只追加防篡改触发器 | 10（`prevent_ledger_mutation()`） | `+1`（`work_effort_statuses`） | **11** |
| `row_version` 乐观锁表 | 11 | `+0` | **11** |

---

## 3. 分波次实施清单（Waves 1–4）

### Wave 1：PostgreSQL DDL V5.2 升级与静态契约验证
- [x] 更新 `docs/architecture/04-postgresql-ddl-draft.sql` 头部版本号、模块总览与 Section 8/9 注释至 V5.2（78 表 / 77 FORCE RLS / 308 离散策略 / 11 触发器 / 11 `row_version`）。
- [x] 在 M4 `fixed_assets` 之后新增 `party_fixed_asset_assignments`（仅引用 `tenants`/`parties`/`fixed_assets`，0 前向 FK）。
- [x] 在 M4 `work_efforts` 之后新增 `work_effort_party_assignments`、`work_effort_statuses`、`work_effort_good_standards`（仅引用 `tenants`/`work_efforts`/`parties`/`user_logins`/`facilities`/`products`，0 前向 FK）。
- [x] 在 Section 8.6 新增 4 张 Tier B 表的 `ENABLE/FORCE ROW LEVEL SECURITY` 与 16 条离散策略（`0 FOR ALL`，无环 DAG），并在 Section 9 为 `work_effort_statuses` 挂接 `trg_work_effort_statuses_append_only`。
- [x] 运行 Python DDL 静态审计脚本验证：78 表、77/77 FORCE RLS、308 离散策略、0 `FOR ALL`、11 触发器、11 `row_version`、0 前向 FK、RLS 无环 DAG。

### Wave 2：全仓文档同步与 Archify Showcase 重编
- [x] 同步 `AGENTS.md`（≤ 120 行）、`docs/README.md`（≤ 100 行）、`docs/项目概览.md`、`docs/文档索引.md`、`docs/architecture/README.md`、`docs/architecture/GLOSSARY.md`、`docs/architecture/02-phase1-mvp-domain-model.md`、`docs/architecture/05-user-personas-and-domain-model-reflection.md`、`.agents/skills/project-docs/SKILL.md` 及 `references/checklist.md`。
- [x] 更新 `docs/architecture/archify/fieldtwin-domain-model.erd.json` 与 `docs/architecture/archify/candidate.archify.md` 至 V5.2（78 表 / 77 FORCE RLS / 308 策略 / 11 触发器 / 11 乐观锁），并调用 Archify CLI（`--quality showcase`）重编 `docs/architecture/archify/fieldtwin-big-picture.html`。

### Wave 3：桌面端（`src/`）与移动端（`mobile-app/src/`）UI 精修与 V5.2 对齐
- [x] **桌面端 `RebatesQuotaPage.tsx`**：升级 `AgreementProductAppl · V5.0` → `V5.2`，并将硬编码 `$38,500 CAD` / `$29,800 CAD` 改为统一工具函数 `formatCadWhole(38500)` / `formatCadWhole(29800)`。
- [x] **桌面端 `AdjudicationVerdictPanel.tsx`**：在 `WorkEffort × TimeEntry` 工单条中增补 V5.2 `WorkEffortPartyAssignment`（`PRTYASGN_ACCEPTED`）、`WorkEffortGoodStandard`（`WEGS_PROD_NEEDED` 计划领料对照）与 `WorkEffortStatus`（只追加状态轨 `WE_SCHEDULED → WE_IN_PROGRESS → WE_COMPLETED`），严格无价格。
- [x] **桌面端 `RoleWorkspaces.tsx`**：同步 P9（`ItAdminConsoleView`）、P10（`ComponentOemSubrogationView`）、AGT（`SystemAgentPipelineView`）、OPS（`PlatformOpsView`）至 V5.2 指标（`77 / 77`、`78 表`、`308 离散策略`、`11 TRIGGERS`、`V5.2 ALIGNED`）及新增 4 张 OFBiz 模型名称。
- [x] **移动端 `mobile-app/src/App.tsx` & `mobile-app/src/data/mobileData.ts`**：
  - 升级全端 `V5.1` → `V5.2`；
  - 资产卡片增补 `PartyFixedAssetAssignment` 时态托管/租赁分配标签（如 `FA_ASGN_ASSIGNED · Suncor Pad #14`），零价格；
  - 采集页 `WorkEffort × TimeEntry` 工单条增补 `PRTYASGN_ACCEPTED` 派工与 `WEGS_PROD_NEEDED` 计划领料对照，零价格。

### Wave 4：全栈验证、真实浏览器 E2E、提交与推送
- [x] 桌面端与移动端 `npm run typecheck && npm run build` 全绿。
- [x] 全仓静态红线审计通过（`AGENTS.md ≤ 120`、`docs/README.md ≤ 100`、0 `车队`、0 `<iframe>`、0 禁用色、Mobile/P4/P11/EU 零价格泄露、0 残留 `V5.0`）。
- [x] 隔离预览端口 `5189`（桌面）与 `5190`（移动）Playwright 真实浏览器 E2E 全绿（覆盖 P1 `/warranty`、`/rebates`、P4、P11、P9、OPS、EU、移动端 4 Tab 及 Archify Showcase HTML 零错误，清理预览进程与临时脚本，不触碰 `5179`/`5181`）。
- [x] 勾选本计划全部完成项，`git add -A && git commit && git push origin main`，确认工作区干净并关闭临时终端 `w45:pF`。

---

## 4. 严格三轮收敛审校记录（Convergence Audit）
- **Pass 1（初次接手开发者视角 · 2026-12-29 03:06）**：逐表核对外键依赖顺序——`party_fixed_asset_assignments` 置于 `fixed_assets` 之后、`work_effort_party_assignments` / `work_effort_statuses` / `work_effort_good_standards` 置于 `work_efforts` 之后，均仅引用前置表，确保 0 前向 FK；未发现实质问题；未修改规划文档；`cleanPasses = 1/3`。
- **Pass 2（运行时契约与 RLS 架构师视角 · 2026-12-29 03:06）**：逐项核对 V5.2 算术与无环 DAG——`74 + 4 = 78` 表（`1 + 77`）；模块 `7+9+2+40+15+4 = 77`；读分层 `13+47+17 = 77`；写分层 `48+23+6 = 77`；策略 `77 × 4 = 308`；触发器 `10 + 1 = 11`；`row_version = 11`；所有新策略均严格单向依赖 `fixed_assets` / `work_efforts`，无循环引用；未发现实质问题；未修改规划文档；`cleanPasses = 2/3`。
- **Pass 3（QA/UX 浏览器验收视角 · 2026-12-29 03:06）**：核对桌面端（`RebatesQuotaPage.tsx`、`AdjudicationVerdictPanel.tsx`、`RoleWorkspaces.tsx`）与移动端（`App.tsx`、`mobileData.ts`）改动落点、`NO PRICING` 角色隔离边界及隔离预览端口 `5189`/`5190` 验收路径；未发现实质问题；未修改规划文档；`cleanPasses = 3/3` ✅ 收敛完成，进入一次性实施。
