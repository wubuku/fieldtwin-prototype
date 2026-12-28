# FieldTwin R30 深度考古与改进规划（V5.0 · Apache OFBiz Framework + Plugins × FFV 全量对齐与双端 Swiss UI 精修）

> **状态**：Live 实施规划（R30 · 领域模型 **V5.0** · 基线提交 `fieldtwin-prototype@b847169`）
> **规划方法**：严格遵循 `PLANNING-QUALITY.md`——先完成 `~/Documents/apache/ofbiz-framework`、`~/Documents/apache/ofbiz-plugins`（重点 `assetmaint`）、`/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability`（FFV）与本仓 `docs/` + `src/` + `mobile-app/src/` 的源码实证考古，形成冷读者自包含的规划蓝图；经连续 **3 轮零修改审校（`cleanPasses === 3`）** 后一次性分波次实施并全量验收。
> **核心原则**：凡 Apache OFBiz Framework / Plugins 及 FFV 已久经考验的标准领域模型，**绝不重复发明轮子**，直接以多租户 `tenant_id` + Read/Write-Split `FORCE RLS` 方式规范化落地；同时保持 Phase 1 PostgreSQL-First（`PG_BYTEA`，零 S3）、Desktop/Mobile 零 `<iframe>`、移动端/P4/P11/EU 物理级 `NO PRICING` 隔离，以及 `Fleet` 永不译为「车队」。

---

## 1. 为什么改（架构与产品根本反思）

回溯审视 V4.9（60 张表 / 59 FORCE RLS / 236 离散策略 / 8 不可变账本触发器 / 9 `row_version`）以及双端原型代码，在逐表逐列对照 `ofbiz-framework/applications/datamodel/entitydef/`、`ofbiz-plugins/assetmaint` 与 `FFV/dddml/` 实证后，识别出 **4 组实质性领域模型遗漏** 与 **3 组双端 UI / DDL-UI 枚举漂移 / 可访问性缺口**：

1. **产品分类与易损件黑名单停留在非规范化数组/JSON（缺 OFBiz `ProductCategory` + `ProductCategoryMember` × FFV `ProductCategory.yaml`）**：
   - V4.9 中 `products.category_tags TEXT[]` 无层级父子关系、无分类类型区分，也无时态生效区间；`warranty_policy_templates.wear_exclusion_json` 将易损件黑名单硬编码在非结构化 JSON 中。
   - 采用 OFBiz `ProductCategory` + `ProductCategoryMember`（`product-entitymodel.xml` × FFV `ProductCategory.yaml`），统一承载设备家族树（`EQUIPMENT_FAMILY`）、易损件免责黑名单（`WEAR_AND_TEAR_BLACKLIST`）、经销商 $75K 备件关键度分级（`PARTS_CRITICALITY`）与召回批次分组（`RECALL_GROUP`），保留旧列作兼容投影。
2. **场地拓扑与服务车归属缺失（缺 OFBiz / FFV `FacilityAssoc` · `FFV/dddml/FacilityAssoc.yaml`）**：
   - V4.9 的 `facilities` 为扁平清单，无法结构化表达「PowerHaus 移动服务车 #04（`FAC-PH-TRK04`）隶属于并由卡尔加里主大院（`FAC-AB-CALGARY-YARD`）补货（`MOBILE_TRUCK_HOME` / `REPLENISH_SOURCE`）」或「红鹿 14 号井场归属区域服务枢纽」。
   - 采用 FFV `FacilityAssoc.yaml` 标准模型落盘 `facility_assocs`，支持带 `from_date`/`thru_date`/`sequence_num`/`reason` 的有向设施拓扑。
3. **经销商 $75K 最低备件库存考核缺少物理盘点与盘盈盘亏单据（缺 OFBiz `PhysicalInventory` + `InventoryItemVariance` × FFV `PhysicalInventory.yaml`）**：
   - V4.9 `inventory_item_details.reason_enum_id` 已预留 `'CYCLE_COUNT_ADJUST'`，P12 也展示年度 $75K 最低备件库存达标考核，但缺乏标准盘点批次主表 `physical_inventories` 与只追加的盘点差异明细 `inventory_item_variances`，导致盘点调整流水无父单可溯。
   - 采用 OFBiz `PhysicalInventory` + `InventoryItemVariance`（`product-entitymodel.xml` × FFV `PhysicalInventory.yaml`），并给 `inventory_item_details` 增补 `physical_inventory_id` 复合外键，同时将 `inventory_item_variances` 纳入第 9 张 `prevent_ledger_mutation()` 只追加不可变账本。
4. **经销协议缺少 SKU 级合约价与返利资格例外映射（缺 OFBiz `AgreementProductAppl` · `party-entitymodel.xml`）**：
   - V4.9 `agreement_versions` 已有条款表 `agreement_terms` 与地域适用表 `agreement_geographical_appls`，但缺少产品级适用表 `agreement_product_appls`，无法精准表达特定整机 SKU 的协议净价（如 `G100-T4F` $68,500 CAD、`BF-4LTHB7P` $34,200 CAD）或样机/清仓 SKU 剔除返利资格（`qualifies_for_rebate = FALSE`）。
5. **双端 UI 与 DDL 枚举漂移、可访问性及 V5.0 语义缺口**：
   - **DDL ↔ UI 枚举漂移缺陷**：`src/components/warranty/AdjudicationVerdictPanel.tsx` 将 `cust_request_parties.role_type_id` 错写为 `FOUR_EYES_REVIEWER` / `SUBROGATION_VENDOR`（DDL 真实枚举为 `FOUR_EYES_DIRECTOR` / `SUBROGATION_CONTACT`）；`src/pages/RoleWorkspaces.tsx`（P11）将 `facility_parties.role_type_id` 错写为 `FACILITY_INSPECTOR`（DDL 真实枚举为 `RMA_INSPECTOR`）。必须 100% 纠偏对齐！
   - **键盘可访问性缺口**：`src/pages/RoleWorkspaces.tsx`（P4 `EngineeringBomView`）的产品目录可点击行使用 `<div onClick>` 而非键盘可聚焦的语义控件，需升级为带 `role="button" tabIndex={0}` 与 `Enter`/`Space` 响应（或语义 `<button type="button">`）。
   - **V5.0 领域语义透出**：P4 增设无价格 `ProductCategory` 分类标签；`RebatesQuotaPage` 增设 `AgreementProductAppl` 合约 SKU 适用口径条；P12 增设 `PhysicalInventory × InventoryItemVariance` 盘点校验条与 `FacilityAssoc` 补货拓扑标签；P9 / P10 / OPS / AGT 升级至 **V5.0（66 表 / 65 FORCE RLS / 260 离散策略 / 9 只追加触发器 / 9 `row_version`）**；移动端同步 `V5.0` 与无价格 `FacilityAssoc` 补货源标签（严格保持 `NO PRICING`）。

---

## 2. 明确不改什么（Non-Goals 与 Phase 1 边界）

- **不引入重型 ERP 总账与车间排程**：`AcctgTrans` / `GlAccount` / `WorkEffort` 完整总账与生产排程集群仍不在 Phase 1 范围，保持 66 表轻量高内聚。
- **不触碰长期运行端口**：严禁占用或重启 `5179`（桌面 dev）与 `5181`（移动 dev）；Playwright E2E 仅在临时隔离端口 `5189` / `5190` 执行并在 `finally` 中清理。
- **严守安全与术语红线**：Phase 1 PostgreSQL-First（`PG_BYTEA`，零 S3）、零 `<iframe>`、零 `violet-*`/`sky-*`/`#0d131d`/`#121720`、移动端与 P4/P11/EU 物理级 `NO PRICING`（零 `$\d`/`CAD`/`USD`）、全仓零「车队」误译。

---

## 3. V5.0 领域模型与 PostgreSQL DDL 精确规格

### 3.1 66 张表分模块全景与单趟零前向引用拓扑

- **总表数**：**66 张表** = `tenants`（1 张平台根表）+ **65 张租户业务表**
  - **Module 1 · Party & ContactMech（7 张）**：`parties`, `party_roles`, `party_relationships`, `user_logins`, `party_identifications`, `contact_mechs`, `party_contact_mechs`
  - **Module 2 · Agreement × Geo（9 张，+1）**：既有 8 张 + **`agreement_product_appls`**（物理建表位于 `products` 之后以保证零前向引用，逻辑归属 Module 2；同时为 `agreement_versions` 补齐 `UNIQUE (tenant_id, version_id)` 供复合外键引用）
  - **Module 3 · Quota & Sales Ledger（2 张）**：`annual_quotas`, `sales_transactions`
  - **Module 4 · Content × Product × Category × Price × Supplier × Facility × FacilityAssoc × Lot × Inventory × PhysicalInventory × Variance × FixedAsset × Maint × Issuance × Transfer（32 张，+5）**：
    - 既有 27 张 + **`product_categories`**（位于 `products` 之后）+ **`product_category_members`**（位于 `product_categories` 之后）+ **`facility_assocs`**（位于 `facility_parties` 之后）+ **`physical_inventories`**（位于 `inventory_transfers` 之后、`inventory_item_details` 之前）+ **`inventory_item_variances`**（位于 `physical_inventories` 之后、`inventory_item_details` 之前）。
  - **Module 5 · Warranty × CustRequestParty/Status × Return/Status × ShipmentReceipt（11 张）**：维持 V4.9 全部 11 张表。
  - **Module 6 · Settlement × Dated FX × Sequence × CommunicationEvent（4 张）**：维持 V4.9 全部 4 张表。
- **算术恒等式**：`1 + 7 + 9 + 2 + 32 + 11 + 4 = 66`（租户表 `7 + 9 + 2 + 32 + 11 + 4 = 65`）。

### 3.2 6 张新增 OFBiz × FFV 标准表字段与约束摘要

| 新表名 | OFBiz / FFV 真相源 | 关键列与唯一/外键约束 | RLS 读写分级 | 不可变 / 乐观锁 |
| :--- | :--- | :--- | :--- | :--- |
| **`agreement_product_appls`** | OFBiz `AgreementProductAppl` (`party-entitymodel.xml`) | `agreement_product_appl_id (PK)`, `tenant_id`, `version_id`, `product_id`, `price`, `currency_uom_id`, `qualifies_for_rebate`, `comments`; `UNIQUE (tenant_id, version_id, product_id)`; FK `(tenant_id, version_id) -> agreement_versions`, `(tenant_id, product_id) -> products` | **Tier B 读**（继承 `agreement_versions -> agreements`）· **OEM 独占写** | — |
| **`product_categories`** | OFBiz `ProductCategory` × FFV `ProductCategory.yaml` | `product_category_id (PK)`, `tenant_id`, `product_category_code`, `product_category_type_id` (`EQUIPMENT_FAMILY`/`WEAR_AND_TEAR_BLACKLIST`/`PARTS_CRITICALITY`/`RECALL_GROUP`/`CATALOG_GROUP`), `primary_parent_category_id`, `category_name`, `description`, `show_in_select`; `UNIQUE (tenant_id, product_category_id)`, `UNIQUE (tenant_id, product_category_code)`; 自引用 FK `(tenant_id, primary_parent_category_id) -> product_categories` | **Tier C 读**（无价格共享产品分类，0 子查询）· **OEM 独占写** | — |
| **`product_category_members`** | OFBiz `ProductCategoryMember` (`product-entitymodel.xml`) | `product_category_member_id (PK)`, `tenant_id`, `product_category_id`, `product_id`, `from_date`, `thru_date`, `sequence_num`, `quantity`, `comments`; `UNIQUE (tenant_id, product_category_id, product_id, from_date)`; FK → `product_categories`, `products` | **Tier C 读**（无价格共享分类归属，0 子查询）· **OEM 独占写** | — |
| **`facility_assocs`** | OFBiz / FFV `FacilityAssoc.yaml` | `facility_assoc_id (PK)`, `tenant_id`, `facility_id`, `facility_id_to`, `facility_assoc_type_id` (`SUB_FACILITY`/`REPLENISH_SOURCE`/`MOBILE_TRUCK_HOME`/`RMA_ROUTING_DEST`), `from_date`, `thru_date`, `sequence_num`, `reason`; `CHECK (facility_id <> facility_id_to)`; `UNIQUE (tenant_id, facility_id, facility_id_to, facility_assoc_type_id, from_date)`; FK → `facilities` (from/to) | **Tier B 读**（任一端 `facilities` 可见即可读）· **OEM 独占写** | — |
| **`physical_inventories`** | OFBiz `PhysicalInventory` × FFV `PhysicalInventory.yaml` | `physical_inventory_id (PK)`, `tenant_id`, `physical_inventory_code`, `facility_id`, `physical_inventory_date`, `party_id`, `general_comments`; `UNIQUE (tenant_id, physical_inventory_id)`, `UNIQUE (tenant_id, physical_inventory_code)`; FK → `facilities`, `parties` | **Tier B 读**（继承 `facilities`）· **经销商受控写**（`INSERT`/`UPDATE` 仅限自有 `facilities.owner_party_id = app.dealer_id`；`DELETE` OEM-only） | — |
| **`inventory_item_variances`** | OFBiz `InventoryItemVariance` × FFV `PhysicalInventory.yaml` | `inventory_item_variance_id (PK)`, `tenant_id`, `physical_inventory_id`, `inventory_item_id`, `variance_reason_id` (`VAR_LOST`/`VAR_STOLEN`/`VAR_FOUND`/`VAR_DAMAGED`/`VAR_EXPIRED_LOT`/`VAR_COUNT_ADJUST`), `available_to_promise_var`, `quantity_on_hand_var`, `comments`; `UNIQUE (tenant_id, physical_inventory_id, inventory_item_id)`; FK → `physical_inventories`, `inventory_items` | **Tier B 读**（继承 `inventory_items`）· **经销商受控写**（`INSERT` 校验自有 `inventory_items` 且 `physical_inventories` 归属自有设施；`UPDATE`/`DELETE` OEM-only + 触发器） | **`prevent_ledger_mutation()`**（第 9 张只追加不可变账本表） |

- **既有表协同升级**：
  - `agreement_versions`：补齐 `UNIQUE (tenant_id, version_id)` 供 `agreement_product_appls` 复合外键引用。
  - `inventory_item_details`：新增 `physical_inventory_id UUID` + `FOREIGN KEY (tenant_id, physical_inventory_id) REFERENCES physical_inventories(tenant_id, physical_inventory_id)` 与局部索引 `idx_inv_item_details_phys_inv`。

### 3.3 65 / 65 FORCE RLS 精确核算与无环 DAG 证明

- **会话 GUC**：100% 统一使用 `current_setting('app.tenant_id', true)::uuid` 与 `NULLIF(current_setting('app.dealer_id', true), '')::uuid`（零 `app.current_*`）。
- **读隔离（65 表）**：`11 Tier A` + `39 Tier B`（原 35 + `agreement_product_appls`, `facility_assocs`, `physical_inventories`, `inventory_item_variances`）+ `15 Tier C`（原 13 + `product_categories`, `product_category_members`）= `65`。
- **写隔离（65 表，共 `65 × 4 = 260` 条离散策略，零 `FOR ALL`）**：
  - **46 张 OEM 独占写表**（8.8 节数组：原 42 + `agreement_product_appls`, `product_categories`, `product_category_members`, `facility_assocs`）。
  - **16 张经销商/收件方受控写表**（原 14 + `physical_inventories`, `inventory_item_variances`）。
  - **3 张现场追加表**（`fixed_asset_meters`, `geo_points`, `fixed_asset_geo_points`）。
- **无环 DAG 验证**：`product_categories` / `product_category_members`（0 子查询）→ `agreement_product_appls -> agreement_versions -> agreements` → `facility_assocs -> facilities -> fixed_assets` → `physical_inventories -> facilities -> fixed_assets` → `inventory_item_variances -> inventory_items (& physical_inventories)`，全图严格有向无环。

---

## 4. 分波次实施路径与文件级导航

### Wave 1：PostgreSQL DDL V5.0 升级与静态契约审计
- 修改 `docs/architecture/04-postgresql-ddl-draft.sql`：落盘 6 张新表、复合外键、索引、65/65 FORCE RLS（260 离散策略）、第 9 个只追加触发器 `trg_inventory_item_variances_append_only`、保持 9 个 `row_version` 与头部分节注释。
- 运行 Python DDL 静态审计脚本验证：`66` 表、`65/65` `FORCE RLS`、`260` 条策略、`0` `FOR ALL`、`0` `app.current_*`、`9` 只追加触发器、`9` `row_version`、全部显式索引 `tenant_id` 前缀、所有复合外键目标均具备匹配 `UNIQUE`/`PRIMARY KEY` 且单趟无前向引用。

### Wave 2：架构文档族、仓库级导航索引与 Archify 全景页 V5.0 同步
- 更新 `docs/architecture/02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`docs/architecture/README.md`。
- 更新仓库导航与索引：`AGENTS.md`（≤120 行）、`docs/README.md`（≤100 行）、`docs/项目概览.md`、`docs/文档索引.md`、`.agents/skills/project-docs/SKILL.md`、`references/checklist.md`。
- 更新 `docs/architecture/archify/candidate.archify.md` 与 `fieldtwin-domain-model.erd.json` 至 V5.0（`@source r30plan`），运行 `archify.mjs finalize explainer ... --quality showcase --repo-root /Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype` 重编译 `fieldtwin-big-picture.html` 并确认 `validate:pass deliver:pass check:pass`。

### Wave 3：桌面端（`src/`）与移动端（`mobile-app/src/`）V5.0 语义与 Swiss UI 精修
- **DDL ↔ UI 枚举纠偏与可访问性精修**：
  - `src/components/warranty/AdjudicationVerdictPanel.tsx`：将 `FOUR_EYES_REVIEWER` 修正为 `FOUR_EYES_DIRECTOR`，`SUBROGATION_VENDOR` 修正为 `SUBROGATION_CONTACT`，与 DDL CHECK 约束 100% 一致。
  - `src/pages/RoleWorkspaces.tsx`（P11）：将 `FACILITY_INSPECTOR` 修正为 `RMA_INSPECTOR`，与 `facility_parties.role_type_id` CHECK 约束 100% 一致。
  - `src/pages/RoleWorkspaces.tsx`（P4）：将可点击产品目录行升级为键盘可访问控件（`role="button" tabIndex={0}` + `Enter`/`Space` 响应），并展示无价格 `ProductCategory` 分类标签（`EQUIPMENT_FAMILY` / `PARTS_CRITICALITY` / `WEAR_AND_TEAR_BLACKLIST`）。
- **V5.0 OFBiz 领域深度与双语呈现**：
  - `src/pages/RebatesQuotaPage.tsx`：在独家代理治理卡片中增设 `AgreementProductAppl` 合约 SKU 净价与返利资格例外条（`G100-T4F` / `BF-4LTHB7P` 计入 vs `DEMO_UNIT` 剔除）。
  - `src/pages/RoleWorkspaces.tsx`：P9 / P10 / OPS / AGT 同步 V5.0 精确治理指标（`66 表 / 65 FORCE RLS (260 策略: 46+16+3) / 9 只追加触发器 / 9 row_version`）；P12 增设 `PhysicalInventory × InventoryItemVariance`（`PI-2026-Q4-PH01`）盘点核验摘要与 `FacilityAssoc`（`FAC-AB-CALGARY-YARD → FAC-PH-TRK04`）补货关系标签。
  - `mobile-app/src/data/mobileData.ts` & `mobile-app/src/App.tsx`：离线包与标题同步 `V5.0`，增设无价格 `FacilityAssoc` 补货归属与 `ProductCategory` 分类标记（严格保持 `NO PRICING`）。

### Wave 4：全量门禁、Playwright 双端 + Archify 真浏览器 E2E 与 Git 推送
- 执行桌面端 `npm run typecheck && npm run build` 与移动端 `(cd mobile-app && npm run build)`。
- 静态全仓巡检：0 死链、0 禁用色值/禁用词（`车队`、`violet-*`、`sky-*`、`iframe`、`#0d131d`、`#121720`）、0 缺失 `type="button"`、移动端/P4/P11/EU 零价格泄露。
- 在隔离临时端口 `5189` / `5190` 执行 Playwright 真浏览器 E2E：验证桌面端 3D Canvas、Rebates（`AgreementProductAppl`）、Warranty（`FOUR_EYES_DIRECTOR` / `SUBROGATION_CONTACT`）、PersonaSwitcher 切换（`P4`/`P9`/`P11`/`P12`/`EU`/`OPS`，断言 V5.0 `65 / 66` 指标、`RMA_INSPECTOR`、`PI-2026-Q4-PH01`、`FacilityAssoc`、`ProductCategory` 且 `P4`/`P11`/`EU` 零价格泄露）、移动端 4 Tab + 中英切换（`V5.0`、`NO PRICING`、3D Canvas）及 Archify HTML V5.0（`66 张表`、`65 / 65`）零报错。
- 清理临时脚本与 Herdr 临时终端，`git commit && git push origin main`，确认工作区 100% 干净。

---

## 5. 进度台账（Progress Ledger）

- [x] 完成 `ofbiz-framework` + `ofbiz-plugins` + `FreshFruitAndVegetableTraceability` + `fieldtwin-prototype` 实证考古
- [x] 落盘 R30（V5.0）自包含规划文档 `docs/architecture/34-ofbiz-ffv-archaeology-v50-and-ui-polish-r30.md`
- [x] 完成规划文档连续 3 轮零修改审校（`cleanPasses === 3`）
- [x] Wave 1：`04-postgresql-ddl-draft.sql` V5.0 升级与静态契约审计
- [x] Wave 2：架构文档族、仓库导航索引与 Archify HTML V5.0 重编译（`--quality showcase`）
- [x] Wave 3：桌面端（`src/`）与移动端（`mobile-app/src/`）V5.0 语义、枚举纠偏与可访问性精修
- [x] Wave 4：双端构建 + 静态审计 + Playwright 真浏览器 E2E + `git commit && git push`
