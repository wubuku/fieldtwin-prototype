# FieldTwin 第二十三轮（R23）FFV 深度考古、V4.3 领域模型补闭环与全栈 UI 精修规划

> **规划方法**：遵循 `PLANNING-QUALITY.md`（先考古 → 写自包含规划 → 连续 3 轮零修改交叉审视 `cleanPasses === 3` → 一次性批量实施 → 全量静态 + 构建 + Playwright 实机验证 + 双仓推送）。
> **双仓基线**：
> - `dddml-dotnet-tools`（`master`，基线 `e07d0311f`，严格限定 `docs/drafts/oilfield-equipment-distribution-saas/`）
> - `fieldtwin-prototype`（`main`，基线 `b9c37ff`，桌面端 `5179` + 移动端 `5181` + 仓库文档体系）

---

## 一、深度考古发现（FFV × OFBiz 源码 vs. FieldTwin V4.2 现状）

本轮对 `/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability/` 的剩余高价值 DDDML 模型（`InventoryItem.yaml`、`Geo.yaml`、`QaInspection.yaml`、`Shipment.yaml`、`ShipmentReceipt.yaml`、`StatusItem.yaml`）及架构文档（`docs/Agent-Friendly-API-Executive-Brief.md`、`docs/Database_BLOB.md`）进行了深度考古，并与 FieldTwin V4.2 DDL（34 表）及原型代码逐项比对，识别出 **5 个真实架构缺口/缺陷** 与 **5 项高价值产品/UI 精修点**：

### 1. 架构与 DDL 缺口清单（D1–D5）

| 编号 | 级别 | 问题描述（现状证据） | FFV / OFBiz 规范解决方案（V4.3 目标） |
| :--- | :--- | :--- | :--- |
| **D1** | **P0 约束缺陷** | `04-postgresql-ddl-draft.sql` 中 `facilities.facility_type_id` 仅允许 `'OEM_WAREHOUSE' \| 'DEALER_YARD' \| 'SERVICE_SHOP' \| 'OILFIELD_PAD' \| 'RMA_INSPECTION_CENTER'`，**遗漏了 `COMPONENT_OEM_RETURN_DOCK`**；而 `P11` 视图与 `GLOSSARY.md` 已用于 `FAC-COEM-KB-ON · Kubota Canada Return Dock`（`VENDOR_RETURN` 目标仓），入库会触发 `CHECK` 违例；且 `GLOSSARY.md` 写作 `JOB_SITE` 与 DDL `OILFIELD_PAD` 不一致。 | 补齐 `'COMPONENT_OEM_RETURN_DOCK'` 到 `facilities.facility_type_id` `CHECK` 约束，并统一 `GLOSSARY.md` 与 DDL 为 `OILFIELD_PAD`。 |
| **D2** | **P1 领域闭环** | `agreement_geographical_appls.geo_id`（`VARCHAR(32)`）与 `facilities.geo_id`（`VARCHAR(64)`）均为无外键裸字符串且长度不一致；无法表达北美油田层级区域（如 `CA-AB-NEBC` 包含 `CA-AB` 与 `CA-BC-NE`，`CA-AB` 包含 `CA-AB-FMM` / `CA-AB-RD`），导致独家代理区域重叠校验与大客户直采区域归属无法在库层落地。 | 借鉴 FFV `dddml/Geo.yaml`（OFBiz `Geo` + `GeoAssoc`），新增租户级 Tier C 表 **`geos`**（`PRIMARY KEY (tenant_id, geo_id)`，`geo_type_id IN ('COUNTRY','PROVINCE','STATE','OILFIELD_BASIN','SALES_TERRITORY')`）与 **`geo_assocs`**（`geo_assoc_type_id IN ('REGIONS','GROUP_MEMBER')`，`CHECK (geo_id <> geo_id_to)`）；统一 `facilities.geo_id` 为 `VARCHAR(32)`，并在 `agreement_geographical_appls` 与 `facilities` 上添加复合外键 `(tenant_id, geo_id) REFERENCES geos(tenant_id, geo_id)`。 |
| **D3** | **P1 领域闭环** | `03-sample-agreement-rule.json`、`05` 文档、`GLOSSARY` 与 `P12` 视图均把 **`$75,000 CAD` 最低备件库存考核（`minimum_parts_stock_amount`）与备件库龄** 作为独家代理核心条款，但 V4.2 DDL **没有任何表承载经销商非序列化备件库存**（`fixed_assets` 仅管序列化整机/总成），导致 P12 业务无底层数据表支撑。 | 借鉴 FFV `dddml/InventoryItem.yaml`（OFBiz `InventoryItem`），新增 Tier A 表 **`inventory_items`**（关联 `product_id`、`facility_id`、`owner_party_id`、`fixed_asset_id`、`quantity_on_hand_total >= 0`、`available_to_promise_total <= quantity_on_hand_total`、`unit_cost >= 0`、`currency_uom_id`、`datetime_received`、`lot_id`、`bin_number`），支持直接聚合 `SUM(quantity_on_hand_total * unit_cost)` 核定 `$75K` 考核达标率及 `datetime_received` 推算库龄；经销商仅可读写本方 `owner_party_id` 的 `NON_SERIAL_INV_ITEM` 记录，防止伪造序列化 OEM 资产。 |
| **D4** | **P2 状态完备** | `return_items.inspection_status` 仅有 `PENDING_RECEIPT`、`OVERDUE_CLAWBACK` 及 3 个验真终态，缺少 FFV `dddml/QaInspection.yaml` 中的 **`ON_HOLD`（实验室/拆解复检挂起）** 状态，现场遇到需送测的起动马达/燃油导轨只能停留在“待收货”或过早触发扣回。 | 保留现有 `'OVERDUE_CLAWBACK'`，将 `return_items.inspection_status` 扩展为 6 态（`'PENDING_RECEIPT' \| 'INSPECTION_ON_HOLD' \| 'VERIFIED_DEFECTIVE' \| 'NO_FAULT_FOUND' \| 'NON_OEM_PART' \| 'OVERDUE_CLAWBACK'`），复用既有审计 `CHECK` 要求非 `PENDING_RECEIPT` 时必填 `inspected_by_user_login_id` 与 `inspected_at`；仅 `NO_FAULT_FOUND` / `NON_OEM_PART` 触发 `DEBIT_MEMO` 扣回。 |
| **D5** | **P2 初心呼应** | FFV `docs/Agent-Friendly-API-Executive-Brief.md` 提炼了 *"Same system. A new language. A new front door."* 的 Agent-Friendly API 架构范式，而 FieldTwin 的立项初心正是「通过 Agent 管理北美油田和工地设备经销」，但 `02-phase1-mvp-domain-model.md` 尚未显式固化 Agent/MCP 工具前置门面契约。 | 在 `02-phase1-mvp-domain-model.md` 新增「五、Agent-Friendly API 与 MCP 工具门面契约」，明确内部 `SYSTEM_AGENT` 与外部经销商/OEM 助手共享同一套确定性 API、幂等键与 PostgreSQL `FORCE RLS` 边界。 |

> **DDL 建表序与写权限硬性约束（前置审视固化）**：
> 1. `geos` 与 `geo_assocs` 必须在模块 2 中位于 `agreement_geographical_appls` **之前** 创建，确保 `agreement_geographical_appls` 与模块 4 的 `facilities` 定义 `(tenant_id, geo_id) REFERENCES geos(tenant_id, geo_id)` 时零前向引用；
> 2. `inventory_items` 必须在模块 4 中位于 `fixed_assets` **之后** 创建（因含 `fixed_asset_id REFERENCES fixed_assets`），其 `INSERT`/`UPDATE` 允许经销商维护本方 `owner_party_id` 的 `NON_SERIAL_INV_ITEM`，但 **`DELETE` 严格限定为 OEM 独占**（经销商清零 `quantity_on_hand_total = 0` 以保留审计轨迹）。

### 2. 刻意克制（明确延后至 Phase 2，避免过度设计）

- **OFBiz `Shipment` / `ShipmentReceipt`**：Phase 1 的 RMA 物流单号、承运商与收货数量已由 `return_headers` + `return_items` 完整覆盖；整机出厂多车次发运单与装箱单留待 Phase 2。
- **OFBiz `InventoryItemDetail` 流水明细与 `PhysicalInventory` 盘点单**：Phase 1 以 `inventory_items` 实时快照满足 `$75K` 备件库存考核与库龄监控；高频仓库出入库流水与循环盘点留待 Phase 2。
- **OFBiz `ProductCategory` / `ProductCategoryMember`**：Phase 1 `products.category_tags TEXT[]` + GIN 索引已足够轻量，多维运营类目树留待 Phase 2。

### 3. V4.3（R23）精确架构指标（零算术漂移基准）

- **总表数**：**37 张表**（`tenants` + **36 张租户表**）
  - 模块 1（OFBiz Party）：4 张（`parties`, `party_roles`, `party_relationships`, `user_logins`）
  - 模块 2（OFBiz Agreement × Geo）：7 张（`geos`, `geo_assocs`, `agreements`, `agreement_versions`, `agreement_terms`, `agreement_geographical_appls`, `warranty_policy_templates`）
  - 模块 3（Transaction & Quota Ledger）：2 张（`sales_transactions`, `annual_quotas`）
  - 模块 4（OFBiz Content × Product × Facility × Inventory × FixedAsset）：13 张（`data_resources`, `data_resource_blobs`, `products`, `good_identifications`, `product_contents`, `product_assocs`, `standard_repair_times`, `facilities`, `fixed_assets`, `inventory_items`, `fixed_asset_idents`, `asset_warranty_coverages`, `fixed_asset_meters`）
  - 模块 5（OFBiz CustRequest × Return）：7 张（`rule_evaluation_logs`, `warranty_claims`, `claim_line_items`, `claim_contents`, `claim_adjudication_overrides`, `return_headers`, `return_items`）
  - 模块 6（OFBiz Invoice × UomConversionDated × Sequence）：3 张（`uom_conversions_dated`, `settlement_documents`, `document_number_generators`）
  - 校验：`4 + 7 + 2 + 13 + 7 + 3 = 36` 租户表 + `1 tenants = 37`。
- **全库 36 / 36 读写分离三层 `FORCE RLS`（严格无环 DAG）**：
  - **读隔离**：**9 Tier A**（原 8 + `inventory_items`）+ **17 Tier B** + **10 Tier C**（原 8 + `geos`、`geo_assocs`）= **36**。
  - **写隔离**：**28 OEM 独占写**（原 26 + `geos`、`geo_assocs`）+ **7 经销商受控写**（原 6 + `inventory_items` 限 `owner_party_id = current_dealer_id` 且 `NON_SERIAL_INV_ITEM`，`DELETE` 仍为 OEM 独占）+ **1 现场追加**（`fixed_asset_meters`）= **36**。
  - **不可变账本触发器**：4 张（`sales_transactions`, `rule_evaluation_logs`, `settlement_documents`, `claim_adjudication_overrides`）。

### 4. 产品与 UI 精修清单（U1–U5，`fieldtwin-prototype`）

| 编号 | 涉及页面 / 文件 | 现状问题 | 精修方案（遵循 Industrial Swiss Edition 设计语言） |
| :--- | :--- | :--- | :--- |
| **U1** | `RoleWorkspaces.tsx`（`P12` `DealerFinancePartsView`） | 仅有 `$84,200 / $75,000 CAD` 进度条与 2 条 AR 单，完全没有展示具体的备件库存明细（`inventory_items`）、所属 `Facility` 与备件库龄（Aging），与角色定义脱节。 | 新增工业瑞士风 **备件库存与库龄明细表（`inventory_items × facilities`）**，展示 5 条 PowerHaus 备件库存（含 `FAC-AB-REDDEER-14` / `FAC-AB-CALGARY-YARD`、SKU、QOH/ATP、单价、小计、库龄天数徽章），**小计精确求和 = `$84,200 CAD`**（`$15,120 + $26,100 + $18,720 + $14,600 + $9,660`），与 `DEALER_CONTEXT.partsStockCurrentCad` 严格一致。 |
| **U2** | `RoleWorkspaces.tsx`（`P2` `ChannelManagerView`） | 经销商行仅展示自由文本区域（如 `AB / NE BC`），未体现 OFBiz `Geo` / `GeoAssoc` 层级编码。 | 为 3 家经销商行补充规范化 `geo_id` 徽章（`CA-AB-NEBC → CA-AB + CA-BC-NE`、`CA-AB-FMM`、`CA-SK`），直连 `geos` / `geo_assocs` 领域概念。 |
| **U3** | `RoleWorkspaces.tsx`（`P11` `RmaInspectorView`） | 仅支持 3 态切换，缺少 `INSPECTION_ON_HOLD` 拆解复检挂起态，且异常扣回计数逻辑直接把非 `VERIFIED_DEFECTIVE` 全算作扣回。 | 在 `RmaVerdict` 中新增 `INSPECTION_ON_HOLD`（中性灰徽章），并将 `clawbackCount` 精确限定为 `NO_FAULT_FOUND` 与 `NON_OEM_PART`，避免实验室复检挂起误触发财务 `DEBIT_MEMO` 告警。 |
| **U4** | `RoleWorkspaces.tsx`（`AGT` `SystemAgentPipelineView`） | 仅展示 4 步日志，未体现 FFV 启发的 Agent-Friendly API / MCP 工具门面契约。 | 在流水线下方新增紧凑 **Agent-Friendly API / MCP 前置门面卡片**，列示 4 个确定性工具端点（`GET /twin-manifest`、`POST /claims/pre-screen`、`POST /rules/evaluate`、`GET /inventory/covenant`）及 `FORCE RLS` + `Idempotent UUID` 守卫标识。 |
| **U5** | `RoleWorkspaces.tsx`（`P9`/`P10`/`OPS`）+ `mockData.ts` + 7 份仓库文档 | 仍显示 `33 / 33`、`V4.2 ALIGNED`、`34 表`。 | 统一升级至 `36 / 36`（28 OEM 独占写 · 7 经销商受控写 · 1 追加）、`V4.3 ALIGNED`（含 `Geo / GeoAssoc / InventoryItem`）与 `37 表`；同步 `AGENTS.md`、`docs/*` 与 `.agents/skills/project-docs/*`。 |

---

## 二、批量实施范围与验证门禁

1. **仓库 A（`dddml-dotnet-tools`）**：更新 `04-postgresql-ddl-draft.sql`、`02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`README.md`、`archify/fieldtwin-domain-model.erd.json`、`archify/candidate.archify.md`，并通过 `archify.mjs finalize --quality showcase` 重编 `archify/fieldtwin-big-picture.html`（0 warning / 0 error）。
2. **仓库 B（`fieldtwin-prototype`）**：更新 `src/pages/RoleWorkspaces.tsx`、`src/data/mockData.ts` 及 7 份仓库文档。
3. **验证门禁**：
   - 本地 Python 静态校验：DDL 括号平衡、37 `CREATE TABLE`、36/36 `FORCE RLS`、4 触发器、0 裸 `geo_id` 失配、`COMPONENT_OEM_RETURN_DOCK` 与 `INSPECTION_ON_HOLD` 存在；ERD JSON 合法；代码 0 残留旧指标（`33 / 33`、`V4.2 ALIGNED`、`5180`、`车队`、`<iframe`）。
   - 宿主机 `tsc --noEmit && vite build`（Desktop + Mobile）0 error。
   - 宿主机 Playwright 实机浏览器验证（Desktop 含 `/role/dealer-finance`、`/role/channel`、`/role/rma-inspector`、`/role/agent-pipeline`、`/role/it-admin`、`/role/platform-ops` 及 `/`、`/warranty?scenario=lighttower_3d`，Mobile `5181` `390×844`）：0 console/page/HTTP error，WebGL `<canvas>` 正常渲染，V4.3 关键元素全部断言命中。
   - 双仓 `git commit && git push`，确认工作区干净。

---

## 三、连续 3 轮零修改交叉审视记录（Planning Quality Gate）

- **前置审视修正（触发 `cleanPasses` 重置为 0）**：
  1. 固化 DDL 建表顺序：`geos` / `geo_assocs` 置于 `agreement_geographical_appls` 之前，`inventory_items` 置于 `fixed_assets` 之后，消除前向引用风险；
  2. 明确 `inventory_items` `DELETE` RLS 为 OEM 独占，经销商仅对本方 `NON_SERIAL_INV_ITEM` 拥有 `SELECT`/`INSERT`/`UPDATE`；
  3. 明确保留 `return_items.inspection_status` 既有 `'OVERDUE_CLAWBACK'` 枚举，扩展为 6 态而非覆盖。
- **Clean Pass 1 / 3（资深架构师 · DDL/RLS/DAG 视角）**：核验 37 表（`4+7+2+13+7+3+1=37`）、36/36 `FORCE RLS`（读 `9A+17B+10C=36`、写 `28+7+1=36`）、复合外键 `(tenant_id, geo_id)` 在可空列 `facilities.geo_id` 下 `MATCH SIMPLE` 语义正确、0 环路 DAG、4 不可变触发器无回归。**0 修改，通过。**
- **Clean Pass 2 / 3（资深产品经理 & 全栈前端视角）**：核验 `P12` 备件明细 5 行小计（`15,120 + 26,100 + 18,720 + 14,600 + 9,660 = 84,200 CAD`）与 `DEALER_CONTEXT.partsStockCurrentCad` 完全一致；`P11` `INSPECTION_ON_HOLD` 不误触发 `DEBIT_MEMO`；`P2`、`AGT`、`P9`/`P10`/`OPS` 严格遵循 Industrial Swiss Edition 设计语言，移动端保持 `NO PRICING` 物理隔离。**0 修改，通过。**
- **Clean Pass 3 / 3（QA / 发布门禁视角）**：核验双仓改动边界（`dddml-dotnet-tools` 仅限 `docs/drafts/oilfield-equipment-distribution-saas/`，`fieldtwin-prototype` 含代码与 7 份仓库文档）、Archify showcase 重编与 Playwright 全路由断言完整无遗漏。**0 修改，通过（`cleanPasses === 3`，满足一次性批量实施条件）。**
