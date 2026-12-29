# R31 / V5.1 架构考古、OFBiz × FFV 规范模型补齐与 UI 精修实施计划

> **基线**：`fieldtwin-prototype` `main` @ `da625cb`（V5.0，66 张表，65/65 读写分离 `FORCE RLS`，260 条离散策略，9 个防篡改触发器，9 张 `row_version` 乐观锁表）。
> **目标**：遵循「凡 OFBiz 已有久经考验的规范模型，绝不重复发明轮子」原则，完成 `ofbiz-framework`、`ofbiz-plugins`（重点 `assetmaint`）与 `FreshFruitAndVegetableTraceability`（FFV）深度考古，升级领域模型至 **V5.1（74 张表）**，同步全部文档与 Archify Showcase HTML，并完成桌面端（`src/`）与移动端（`mobile-app/src/`）的 UX/a11y 与 V5.1 领域对齐精修。

---

## 1. 考古发现与领域反思（OFBiz Framework × Plugins × FFV）

### 1.1 已检视的权威源码
- `~/Documents/apache/ofbiz-framework/applications/datamodel/entitydef/`：`shipment-entitymodel.xml`、`product-entitymodel.xml`、`workeffort-entitymodel.xml`、`accounting-entitymodel.xml`、`order-entitymodel.xml`、`party-entitymodel.xml`。
- `~/Documents/apache/ofbiz-plugins/assetmaint/`：`entitydef/entitymodel.xml`（核心视图 `FixedAssetMaintWorkEffortAndTimeEntry`、`FixedAssetMaintWorkEffortAndPartyAssignment`、`ItemIssuanceInventoryItemAndProduct`）与 `servicedef/services.xml`（`createFixedAssetMaintUpdateWorkEffort`、`addPartFixedAssetMaint`）。
- `/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability/dddml/`：`Shipment.yaml`、`WorkEffort.yaml`、`QaInspection.yaml`、`Order.yaml`。

### 1.2 核心问题清单（V5.0 遗留痛点）

| 编号 | 视角 | V5.0 现状与痛点 | OFBiz × FFV 规范解法 | 采纳决策 |
|---|---|---|---|---|
| **G1** | 架构 / 物流闭环 | `return_headers` 仅用散列字符串字段存承运商/运单号，`shipment_receipts` 缺少 `shipment_id`/`shipment_item_id` 外键，无法表达多箱分批退件、承运段（路线/运单/运费）及完整在途状态流转 | 采纳 `shipment-entitymodel.xml` + FFV `Shipment.yaml`：`shipments`、`shipment_items`、`shipment_route_segments`、`shipment_statuses`（只追加），并升级 `shipment_receipts` 挂接 `shipment_id` / `shipment_item_id` | **采纳（+4 表）** |
| **G2** | 架构 / 设备配置 | 油田设备的关键出厂选装与合规认证（`-40°C 极寒套件`、`480V 三相`、`110% 防漏底盘`、`EPA Tier 4 Final`、`CSA C22.2`）埋在无类型 `products.specs_json` 中，规则引擎无法强类型引用 | 采纳 `product-entitymodel.xml`：`product_features` × `product_feature_appls`（时态 `from_date`/`thru_date` + `STANDARD`/`OPTIONAL`/`REQUIRED`） | **采纳（+2 表）** |
| **G3** | 架构 / 现场工单与工时 | `ofbiz-plugins/assetmaint` 明确通过 `FixedAssetMaint.scheduleWorkEffortId` → `WorkEffort` → `TimeEntry` 串联维保任务与技师实际工时；V5.0 中 `fixed_asset_maints` 缺 `work_effort_id`，技师实耗工时仅被压扁在 `claim_line_items` 中，缺少离线工时明细与 SRT 上限对照底座 | 采纳 `workeffort-entitymodel.xml` + `assetmaint` + FFV `WorkEffort.yaml`：`work_efforts`、`time_entries`（含 `client_submission_id` 离线幂等），并扩展 `fixed_asset_maints.schedule_work_effort_id` 与 `item_issuances.work_effort_id` | **采纳（+2 表）** |
| **G4** | 架构边界（防过度设计） | `OrderHeader` / `OrderItem` / `Invoice` / `InvoiceItem` / `Quote` | FieldTwin 定位为「主机厂—经销商协议、设备孪生、质保与退件协同层」，**不替代** NetSuite/SAP 等 ERP 的订单/总账/开票主系统；现有 `sales_transactions` + `settlement_documents` 已是清晰边界 | **明确暂缓（不引入）** |
| **G5** | 产品 / UI 漂移与精修 | 1) `SidebarRail.tsx` 中 P11 副标题仍写「三态验真与扣回」（V5.0 已升为 4 态含 `INSPECTION_ON_HOLD`）；2) P4/P11/P9/AGT/OPS/质保工作台/移动端尚未呈现 `ProductFeature`、`WorkEffort × TimeEntry`、`Shipment × ShipmentRouteSegment × ShipmentStatus` 与 V5.1 指标；3) 移动端切换网络/语言按钮缺少显式 `aria-label` | 一次性同步桌面端与移动端 UI，严守 Industrial Swiss 视觉语言与 `NO PRICING` 红线（Mobile / P4 / P11 / EU 零价格泄露） | **采纳（Wave 3）** |

---

## 2. V5.1 精确算术与静态契约目标

| 维度 | V5.0 基线 | V5.1 变更 | V5.1 目标 |
|---|---|---|---|
| 总表数 | 66（`1 tenants` + 65 租户表） | `+8`（M4 +4，M5 +4） | **74**（`1 tenants` + 73 租户表） |
| 模块分布（租户表） | M1(7) M2(9) M3(2) M4(32) M5(11) M6(4) | M4 `+4` (`product_features`, `product_feature_appls`, `work_efforts`, `time_entries`)；M5 `+4` (`shipments`, `shipment_items`, `shipment_route_segments`, `shipment_statuses`) | **M1(7) M2(9) M3(2) M4(36) M5(15) M6(4) = 73** |
| FORCE RLS 覆盖 | 65 / 65（100%） | `+8` | **73 / 73（100%）** |
| 读分层（Read Tiers） | Tier A(11) + Tier B(39) + Tier C(15) = 65 | DDL 实测 Tier A(13) + Tier B(43) + Tier C(17) | **Tier A(13) + Tier B(43) + Tier C(17) = 73** |
| 写分层（Write Tiers） | OEM独占(46) + 经销商受控(16) + 现场追加(3) = 65 | OEM独占 `+2`；经销商受控 `+4`（`work_efforts`, `shipments`, `shipment_items`, `shipment_route_segments`）；现场追加 `+2`（`time_entries`, `shipment_statuses`） | **OEM独占(48) + 经销商受控(20) + 现场追加(5) = 73** |
| 离散 RLS 策略数 | 260（`0 FOR ALL`） | `+32`（`8 × 4`） | **292**（`0 FOR ALL`，无环 DAG） |
| 只追加防篡改触发器 | 9（`prevent_ledger_mutation()`） | `+1`（`shipment_statuses`） | **10** |
| `row_version` 乐观锁表 | 9 | `+2`（`work_efforts`, `shipments`） | **11** |

---

## 3. 分波次实施清单（Waves 1–4）

### Wave 1：PostgreSQL DDL V5.1 升级与静态契约验证
- [x] 更新 `docs/architecture/04-postgresql-ddl-draft.sql` 头部版本号与模块总览注释至 V5.1（74 表 / 73 FORCE RLS / 292 离散策略 / 10 触发器 / 11 `row_version`）。
- [x] 在 M4 新增 `product_features`、`product_feature_appls`、`work_efforts`、`time_entries`；在 `fixed_asset_maints` 增补可空 `schedule_work_effort_id`，在 `item_issuances` 增补可空 `work_effort_id`（`work_efforts` 位于 `fixed_assets` 之后、`fixed_asset_maints` 之前，`warranty_claims.work_effort_id` 单向引用 `work_efforts`，确保严格 0 前向 FK）。
- [x] 在 M5 新增 `shipments`、`shipment_items`、`shipment_route_segments`、`shipment_statuses`（位于 `return_items` 之后、`shipment_receipts` 之前），并在 `shipment_receipts` 增补可空 `shipment_id` 与 `shipment_item_id` 外键，形成 `return_headers → shipments → shipment_items → shipment_receipts` 完整闭环。
- [x] 为新增 8 张表补齐标准读写分离 `ENABLE/FORCE ROW LEVEL SECURITY` 与 32 条离散策略，并为 `shipment_statuses` 挂接 `prevent_ledger_mutation()` 触发器。
- [x] 运行 Python DDL 静态审计脚本验证：74 表、73/73 FORCE RLS、292 离散策略、0 `FOR ALL`、10 触发器、11 `row_version`、0 前向 FK 错误、RLS 策略无环 DAG。

### Wave 2：全仓文档同步与 Archify Showcase 重编
- [x] 同步 `AGENTS.md`（59 行 ≤ 120）、`docs/README.md`（53 行 ≤ 100）、`docs/项目概览.md`、`docs/文档索引.md`、`docs/architecture/README.md`、`.agents/skills/project-docs/SKILL.md` 及相关 `references/`、`docs/architecture/02-phase1-mvp-domain-model.md`、`docs/architecture/05-user-personas-and-domain-model-reflection.md`、`docs/architecture/GLOSSARY.md`。
- [x] 更新 `docs/architecture/archify/fieldtwin-domain-model.erd.json` 与 `docs/architecture/archify/candidate.archify.md` 至 V5.1（74 表 / 10 触发器 / 11 乐观锁 / 292 策略），并调用 Archify CLI（`--quality showcase`）重编 `docs/architecture/archify/fieldtwin-big-picture.html`（`4/4 artifact checks; composition showcase: pass; sha256 df9a6998f836`）。

### Wave 3：桌面端（`src/`）与移动端（`mobile-app/src/`）UI 精修与 V5.1 对齐
- [x] **桌面端 `SidebarRail.tsx`**：修正 P11 副标题「三态验真与扣回」→「四态验真与扣回」/ `4-State Inspect & Clawback`。
- [x] **桌面端 `RoleWorkspaces.tsx`**：
  - P4（`EngineeringBomView`）：产品目录行新增 `ProductFeature` 强类型出厂配置标签（如 `ARCTIC_KIT_-40C`、`110%_CONTAINMENT`、`EPA_TIER4F`、`CSA_C22_2`），严格无价格。
  - P11（`RmaInspectorView`）：每条 RMA 退件卡片展示完整物流闭环 `Shipment` + `ShipmentRouteSegment`（承运商/运单/路线）+ `ShipmentStatus`（`SHIPMENT_DELIVERED`）→ `ShipmentReceipt`，严格无价格。
  - P9（`ItAdminConsoleView`）、AGT（`SystemAgentPipelineView`）、OPS（`PlatformOpsView`）：同步 V5.1 指标（74 表 / 73/73 FORCE RLS / 292 策略 / 10 触发器 / 11 `row_version`）与 `WorkEffort`/`TimeEntry`/`Shipment`/`ProductFeature` 确定性 API 端点。
- [x] **桌面端 `AdjudicationVerdictPanel.tsx`**：在 `cust_request_statuses` 审计条下方新增 `WorkEffort × TimeEntry` 现场工单与实耗工时对照条（严格无价格）。
- [x] **移动端 `mobile-app/src/App.tsx` & `mobile-app/src/data/mobileData.ts`**：
  - 升级 V5.0 标识至 V5.1；
  - 资产卡片新增 `ProductFeature` 出厂配置芯片（严格无价格）；
  - 采集页新增 `WorkEffort × TimeEntry` 现场实耗工时条（绑定技师工单与离线 `client_submission_id`）；
  - 为网络切换与中英切换按钮补齐 `aria-label`。

### Wave 4：全栈验证、真实浏览器 E2E、提交与推送
- [x] 桌面端与移动端 `npm run typecheck && npm run build` 全绿。
- [x] 全仓静态红线审计通过（`AGENTS.md=59L ≤ 120`、`docs/README.md=53L ≤ 100`、34 个源码文件 0 违规：0 `车队`、0 `<iframe>`、0 禁用色、0 价格泄露于 Mobile/P4/P11/EU）。
- [x] 隔离预览端口 `5189`（桌面）与 `5190`（移动）Playwright 真实浏览器 E2E 全绿（P1/P4/P11/P9/OPS/EU 全部断言通过、移动端 4 Tab + `V5.1` + `ProductFeature` + `WE-2026-0891` + `aria-label` + `NO PRICING` 通过、Archify Showcase HTML 零控制台/页面错误，且预览进程与临时脚本均已清理，未触碰 `5179`/`5181`）。
- [x] 勾选本计划全部验证项，提交并推送至 `origin/main`，确认工作区干净并关闭临时终端 `w45:pE`。

---

## 4. 计划收敛审校记录（Convergence Audit）
- **Pass 1**：复核外键依赖拓扑——发现若 `work_efforts` 反向引用 `warranty_claims`（M5）会导致 M4 → M5 前向引用；已在 Wave 1 调整为 `warranty_claims.work_effort_id REFERENCES work_efforts(id)`，确保 0 前向 FK 与严格分层（M1→M2→M3→M4→M5→M6）。
- **Pass 2**：复核 V5.1 算术与 RLS 策略数量——`66 + 8 = 74` 表；租户表 `65 + 8 = 73`；DDL 实测 Read `Tier A(13) + Tier B(43) + Tier C(17) = 73`；Write `48 + 20 + 5 = 73`；策略 `73 × 4 = 292`；触发器 `9 + 1 = 10`；乐观锁 `9 + 2 = 11`。
- **Pass 3**：复核产品红线与 UI 影响面——P4/P11/EU/Mobile 全部新增展示均严格零货币符号；`SidebarRail` P11 副标题漂移已纳入；隔离端口 `5189`/`5190` 不触碰 `5179`/`5181`。无修正。
- **Pass 4**：复核验证闭环与文档上限约束（`AGENTS.md ≤ 120`、`docs/README.md ≤ 100`）与 Archify Showcase 编译路径。无修正（连续 3 次零修改收敛 `cleanPasses === 3` ✅）。
