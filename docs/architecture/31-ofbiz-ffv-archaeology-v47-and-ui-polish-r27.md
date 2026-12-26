# FieldTwin R27 深度考古与改进规划（V4.7 · Apache OFBiz × FFV 规范补全与 UI 精细化打磨）

> **规划版本**：R27（对应模型版本 **V4.7**，基线：`dddml-dotnet-tools@05a45d1f1`、`fieldtwin-prototype@c9990e7`）
> **规划方法**：遵循 `PLANNING-QUALITY.md`——先完成 `ofbiz-framework` + `ofbiz-plugins` + `FreshFruitAndVegetableTraceability`（FFV）+ FieldTwin 双仓全量代码/文档考古，形成自包含问题清单与一次性实施蓝图，再回溯审校直至 **连续 3 轮零修改（`cleanPasses === 3`）** 后统一实施。
> **架构铁律**：Phase 1 100% PostgreSQL-First（零 AWS S3）；零 `<iframe>` 3D；绝不将 `Fleet` 译为「车队」；绝不引入静态整机/配件枚举（仅由 `product_assocs` 关系派生）；移动端与 EU 视角物理级 `NO PRICING`；不触碰用户 `5179` 开发服务。

---

## 1. 深度考古发现与问题清单

### 1.1 架构与领域模型层（`ofbiz-framework` × `ofbiz-plugins` × FFV vs. FieldTwin V4.6）

| 编号 | 考古来源（实证） | FieldTwin V4.6 现状缺口 | V4.7 规范化解决思路（直接复用 OFBiz，不重复造轮子） |
| :--- | :--- | :--- | :--- |
| **A1** | `ofbiz-framework/party-entitymodel.xml`（`ContactMech`、`PartyContactMech`、`PostalAddress`、`TelecomNumber`）× `FFV/dddml/ContactMech.yaml`（TPCH 单表继承）& `PartyContactMech.yaml` | `parties` 仅存单一扁平 `email VARCHAR(255)`，缺少 B2B 账单地址、发货码头、AP 汇款邮箱、24×7 井场调度电话及时间有效区间；`facilities` 缺少结构化收发货联系机制。 | 在模块 1 新增 **`contact_mechs`**（采用 FFV 经验证的 TPCH 单表模式，覆盖 `POSTAL_ADDRESS` / `TELECOM_NUMBER` / `EMAIL_ADDRESS` / `WEB_ADDRESS`，外键关联 `geo_points`）与 **`party_contact_mechs`**（含 `contact_mech_purpose_type_id` 与 `from_date`/`thru_date`）；在 `facilities` 增加 `primary_contact_mech_id` 复合外键指向 `contact_mechs`。 |
| **A2** | `ofbiz-framework/product-entitymodel.xml`（`FacilityLocation`、`ProductFacility`）× `ofbiz-plugins/assetmaint/widget/AssetmaintMenus.xml` × `FFV/dddml/FacilityLocation.yaml` | `inventory_items` 仅以自由文本 `bin_number VARCHAR(32)` 记录库位，缺乏结构化 `Area/Aisle/Section/Level/Position` 货位模型；同时缺乏按仓库维度的安全库存与补货阈值表，难以将合同最低备件库存考核落实到 SKU × 仓库粒度。 | 在模块 4 新增 **`facility_locations`**（含 `location_type_enum_id`：`FLT_PICKLOC` / `FLT_BULK` / `FLT_RMA_HOLD` / `FLT_YARD_BAY`，与 `inventory_items.location_seq_id` 建立复合外键）与 **`product_facilities`**（`minimum_stock`、`reorder_quantity`、`days_to_ship`、`replenish_method_enum_id`、`last_inventory_count`）。 |
| **A3** | `ofbiz-framework/order-entitymodel.xml`（`ReturnStatus`） | `return_headers` / `return_items` 仅存当前 `status_id`，缺少不可变的状态流转审计流水；当原厂因经销商超期未退坏件触发 `OVERDUE_CLAWBACK` 借项单时，缺乏数据库级不可篡改状态证据链。 | 在模块 5 新增 **`return_statuses`**，挂接 `prevent_ledger_mutation()` 触发器（第 6 张只追加不可变账本表），记录每次 RMA 状态变迁的 `status_id`、`change_by_user_login_id`、`status_datetime` 与 `notes`。 |
| **A4** | `04-postgresql-ddl-draft.sql` L57 / L61 / L1136 | V4.6 DDL 头部与第 8 节注释残留 V4.5 数字（`41/41`、`18 Tier B`、`4 append-only`），与实际表数/触发器数不一致。 | 全面校准 DDL 头部、分节注释、RLS 策略计数与全部文档/Archify 指标至 **V4.7（50 表 = `tenants` + 49 租户表，49/49 FORCE RLS，6 只追加触发器）**。 |

### 1.2 产品与 UI 原型层（`fieldtwin-prototype` 桌面端 + 移动端）

| 编号 | 实证文件与行号 | 现状缺陷 | V4.7 打磨方案 |
| :--- | :--- | :--- | :--- |
| **U1** | `src/pages/RoleWorkspaces.tsx` L1280–1281, L1347–1348, L1902 | P9 与 OPS 卡片标题已更新为 `44 / 44`，但正文描述仍写 `42 表：29 OEM 独占写 + 9 经销商/收件方受控写 + 3 现场追加`（29+9+3=41）；P10 副标题仍残留 `V4.4 OFBiz DDL`。 | 统一升级为 **V4.7** 精确指标：**`49 / 49`**、`50 表（tenants + 49 租户表）：35 OEM 独占写 + 11 经销商/收件方受控写 + 3 现场追加（无环 DAG）`、`V4.7 ALIGNED`、`V4.7 OFBiz DDL`（中英文严格对齐）。 |
| **U2** | `src/pages/RoleWorkspaces.tsx` L1615–1695（P12 经销商财务与备件库存） | 备件库存明细表仅展示仓库名与 QOH/ATP，未体现 V4.7 `FacilityLocation` 货位编码与 `ProductFacility.minimum_stock` 安全库存基线及低库存预警；待核销贷项/借项单金额与顶部合规信息未展示 `ContactMech`（AP 汇款邮箱/24×7 调度电话）且两处金额缺少 `tabular-nums`。 | 在 P12 库存明细表增加货位（`location_seq_id`）与安全库存（`Min Stock`）列及低库存状态徽章；顶部补充 B2B `ContactMech` 摘要（`ap@powerhaus.ca · +1-403-555-0194`）；补齐待核销金额 `tabular-nums`。 |
| **U3** | `src/data/mockData.ts` L500, L578；`src/components/warranty/AdjudicationVerdictPanel.tsx` L80 | `lighttower_3d` 位于阿尔伯塔省 `Grande Prairie Drilling Pad #08`，却由 `Red Deer Mobile Unit`（相距约 600 km）派车，且坐标 `54.41° N, 118.80° W` 偏向 Grande Cache 而非 Grande Prairie 真实坐标。 | 修正派车班组为 `Service Truck #11 · Grande Prairie Mobile Unit`，并将中英文 GeoPoint 统一校准为真实 Grande Prairie 坐标 **`55.17° N, 118.79° W`**。 |
| **U4** | `AGENTS.md`、`docs/项目概览.md`、`docs/README.md`、`docs/文档索引.md`、`.agents/skills/project-docs/SKILL.md` & `references/checklist.md` | 原型仓 6 份工程/文档技能文件仍记录 V4.6（45 表 / 44/44 FORCE RLS / 5 触发器）。 | 随代码一次性同步至 V4.7（50 表 / 49/49 FORCE RLS / 6 触发器），确保双仓口径 100% 一致。 |

---

## 2. V4.7 精确架构指标与实施蓝图

### 2.1 50 张表与 49/49 读写分离 FORCE RLS 精确核算

- **总表数**：**50**（`tenants` + **49 张租户表**）
  - **M1 Party（7 表）**：`parties`、`party_roles`、`party_relationships`、`user_logins`、`party_identifications`、**`contact_mechs`**（NEW）、**`party_contact_mechs`**（NEW）
  - **M2 Agreement × Geo（8 表）**：`geos`、`geo_assocs`、`geo_points`、`agreements`、`agreement_versions`、`agreement_terms`、`agreement_geographical_appls`、`warranty_policy_templates`
  - **M3 Ledger（2 表）**：`annual_quotas`、`sales_transactions`
  - **M4 Content × Product × Facility × Inventory × FixedAsset × Maint（20 表）**：`data_resources`、`data_resource_blobs`、`products`、`good_identifications`、`product_contents`、`product_assocs`、`standard_repair_times`、`product_maints`、`facilities`、**`facility_locations`**（NEW）、**`product_facilities`**（NEW）、`fixed_assets`、`inventory_items`（新增 `location_seq_id` 复合外键）、`inventory_item_details`、`fixed_asset_idents`、`fixed_asset_registrations`、`asset_warranty_coverages`、`fixed_asset_meters`、`fixed_asset_geo_points`、`fixed_asset_maints`
  - **M5 Warranty × Return（8 表）**：`rule_evaluation_logs`、`warranty_claims`、`claim_line_items`、`claim_contents`、`claim_adjudication_overrides`、`return_headers`、`return_items`、**`return_statuses`**（NEW）
  - **M6 Settlement × FX × Sequence × CommunicationEvent（4 表）**：`uom_conversions_dated`、`document_number_generators`、`settlement_documents`、`communication_events`
  - 校验：`1 + 7 + 8 + 2 + 20 + 8 + 4 = 50`（49 张租户表）。
- **读隔离（49/49 无环 DAG）**：**11 Tier A** + **26 Tier B**（原 21 + `contact_mechs` + `party_contact_mechs` + `facility_locations` + `product_facilities` + `return_statuses`）+ **12 Tier C** = **49**。
- **写隔离（49/49）**：**35 OEM 独占写**（原 31 + `contact_mechs` + `party_contact_mechs` + `facility_locations` + `product_facilities`）+ **11 经销商/收件方受控写**（原 10 + `return_statuses` 仅允许经销商对自有 `CUSTOMER_RETURN` 执行 `INSERT`，`UPDATE`/`DELETE` 为 OEM-only 且由触发器阻断）+ **3 现场追加**（`fixed_asset_meters`、`geo_points`、`fixed_asset_geo_points`）= **49**。
- **不可变账本触发器（`prevent_ledger_mutation()`）**：**6**（`sales_transactions`、`rule_evaluation_logs`、`settlement_documents`、`claim_adjudication_overrides`、`inventory_item_details`、`return_statuses`）。
- **乐观锁（`row_version`）**：**8** 张可变核心聚合表；**非 `tenant_id` 前缀索引**：**0**。

### 2.2 建表拓扑顺序与复合外键约束修正（Pass 1 审校补齐）

- **单趟建表拓扑**：`geo_points` 建于第 276 行（Module 2），`facilities` 建于第 582 行（Module 4）。为确保 `04-postgresql-ddl-draft.sql` 可单趟自顶向下在 PostgreSQL 执行无前向引用错误，将 `contact_mechs`（带 `(tenant_id, geo_point_id) -> geo_points` 及 `(tenant_id, owner_party_id) -> parties` 复合外键）与 `party_contact_mechs` 置于 `geo_points` 之后、`facilities` 之前；同时为 `products`、`facilities`、`return_headers`、`return_items` 补齐 `UNIQUE (tenant_id, <pk>)`，确保 `facility_locations`、`product_facilities`、`inventory_items`、`return_statuses` 与 `facilities.primary_contact_mech_id` 的全部跨租户复合外键 100% 合法。
- **P12 备件库存数据结构**：在 `RoleWorkspaces.tsx` `partsStockItems` 每条记录新增 `locationSeqId`（如 `A01-S02-L01`、`B02-S01-L02`、`A03-S01-L01`、`C01-S04-L02`、`A01-S01-L03`）与 `minStock`（对应 `ProductFacility.minimum_stock`），并在表格中以单行紧凑列展示货位与安全库存基线（不破坏 `<= 6` 列桌面端紧凑度）。

### 2.3 分波次一次性实施与验收门禁

1. **Wave 1（Repo A — `dddml-dotnet-tools`）**：
   - 更新 `04-postgresql-ddl-draft.sql` 至 V4.7（新增 5 表 + 4 张父表补齐 `UNIQUE (tenant_id, <pk>)` + 复合外键 + tenant 前缀索引 + 5 组 FORCE RLS + 第 6 个只追加触发器 + 头部/分节注释校准），并用 Python 静态校验 50 表 / 49 FORCE RLS / 6 触发器 / 0 非 tenant 前缀索引 / 括号平衡。
   - 同步更新 `02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`README.md`、`archify/candidate.archify.md`、`archify/fieldtwin-domain-model.erd.json`（保持 Col 2 最大宽度 `<= 294px` 以确保 `--quality showcase` 零诊断通过）。
2. **Wave 2（Repo B — `fieldtwin-prototype`）**：
   - 实施 `src/pages/RoleWorkspaces.tsx`、`src/data/mockData.ts`、`src/components/warranty/AdjudicationVerdictPanel.tsx` 的 U1–U3 全部打磨项。
   - 同步更新 6 份文档与技能文件至 V4.7。
3. **Wave 3（全链路门禁与双仓推送）**：
   - Archify `--quality showcase` 编译通过（`status: "pass"`）且 HTML 包含 `V4.7`、`ContactMech`、`FacilityLocation`、`ProductFacility`、`ReturnStatus`。
   - 桌面端与移动端 `npx tsc --noEmit && npx vite build` 零错误。
   - Playwright 真实浏览器验证（临时 `5189`/`5181`，不触碰 `5179`）：检查 3D Canvas、P9/OPS `49 / 49` 与 `V4.7 ALIGNED`、P10 `V4.7 OFBiz DDL`、P12 `A01-S02-L01` / `Min Stock` / `ap@powerhaus.ca`、`lighttower_3d` 真实 Grande Prairie 坐标 `55.17° N, 118.79° W`、EU 与移动端零价格泄露，零控制台/页面/HTTP 错误。
   - 双仓 `git commit && git push`，确认 `git status -sb` 干净，关闭临时进程与面板。

---

## 3. 连续三轮零修改审校日志（`PLANNING-QUALITY.md`）

- **Pass 1（有修改，`cleanPasses = 0`）**：核验 DDL 实际行号与 `UNIQUE` 约束，发现 `geo_points` 在 L276 创建且 `products`/`facilities`/`return_headers`/`return_items` 缺 `UNIQUE (tenant_id, <pk>)`；已补充第 2.2 节建表拓扑与复合唯一键设计，并明确 `partsStockItems` 新增字段。
- **Clean Pass 1 / 3（零修改，`cleanPasses = 1`）**：逐项核对 50 表分模块合计（`1 + 7 + 8 + 2 + 20 + 8 + 4 = 50`）、49 租户表读隔离（`11 + 26 + 12 = 49`）、写隔离（`35 + 11 + 3 = 49`）、6 张不可变触发器表与 8 张乐观锁表，无冲突、无遗漏。
- **Clean Pass 2 / 3（零修改，`cleanPasses = 2`）**：逐项核对无环 RLS DAG 依赖（`contact_mechs` 直接判断 `owner_party_id`，零子查询；`party_contact_mechs` 直接判断 `party_id`，零子查询；`facility_locations`/`product_facilities` 仅单跳 `facilities`；`return_statuses` 仅单跳 `return_headers`），确认零循环依赖，且所有索引均以 `tenant_id` 开头。
- **Clean Pass 3 / 3（零修改，`cleanPasses = 3`）**：逐项核对 UI 原型 U1–U4（含中英文文案一致、Grande Prairie 真实坐标 `55.17° N, 118.79° W`、P12 货位与安全库存及 `ContactMech` 展示、EU 与移动端 `NO PRICING` 零泄露、Archify ERD 宽度预算 `<= 294px`），连续三轮零修改定稿，准予进入一次性实施。
