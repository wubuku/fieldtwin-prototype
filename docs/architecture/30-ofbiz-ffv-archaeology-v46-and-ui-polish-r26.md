# R26（V4.6）Apache OFBiz × FFV 深度考古、不可变库存明细账 / 税务合规标识 / 资产法规注册与 UI 细节打磨规划

> **状态**：`implemented / completed`（已通过连续三轮零修改复核 `cleanPasses === 3` 并完成 Wave 1 + Wave 2 批处理实施与全门禁验证）
> **基线**：Repo A `dddml-dotnet-tools` (`master` @ `712371391`, V4.5 42 表 / 41/41 FORCE RLS / 4 不可变触发器)；Repo B `fieldtwin-prototype` (`main` @ `8ee8fe8`, 桌面端 `5179` + 移动端 `5181`)
> **方法论**：严格遵循 `PLANNING-QUALITY.md`——先代码与 OFBiz/FFV 源码考古，再起草自包含规划，连续三轮零修改复核（`cleanPasses === 3`）后一次性实施并双仓验证推送。

## 1. 深度考古发现（OFBiz × FFV × FieldTwin V4.5 × 原型代码）

### 1.1 Apache OFBiz & FFV 一手源码依据
1. **`InventoryItemDetail`（不可变库存异动明细账）**
   - **OFBiz 源码**：`ofbiz-framework/applications/datamodel/entitydef/product-entitymodel.xml` → `InventoryItemDetail`（`PK=['inventoryItemId', 'inventoryItemDetailSeqId']`，核心字段 `effectiveDate`, `quantityOnHandDiff`, `availableToPromiseDiff`, `accountingQuantityDiff`, `unitCost`, `returnId`, `returnItemSeqId`, `fixedAssetId`, `maintHistSeqId`, `reasonEnumId`, `description`）。
   - **FFV 源码**：`FreshFruitAndVegetableTraceability/dddml/InventoryItem.yaml`（`InventoryItemDetail` 显式标记 `immutable: true`，通过 `RecordInventoryEntry` 过账库存分录，杜绝无痕改写余额）。
   - **FieldTwin 缺口**：V4.5 的 `inventory_items`（`DDL:628`）仅有可变余额快照（`quantity_on_hand_total` / `available_to_promise_total`）与 `row_version`，缺乏只增不改（Append-Only）库存异动账本；经销商 P12 最低 `$75,000 CAD` 备件储备契约、库龄审计、保修领料（关联 `fixed_asset_id` + `maint_hist_seq_id`）及 RMA 退货入库（关联 `return_id`）均无法形成不可篡改审计链。
2. **`PartyIdentification`（组织法定税务与油田安全资质标识）**
   - **OFBiz 源码**：`ofbiz-framework/applications/datamodel/entitydef/party-entitymodel.xml` → `PartyIdentification`（`PK=['partyId', 'partyIdentificationTypeId']`, `idValue`）。
   - **FieldTwin 缺口**：北美/阿尔伯塔油田经销与结算强依赖 CRA GST/HST Business Number（`CA_GST_BN`）、Alberta WCB 账号（`AB_WCB_NO`）、COR 安全资质证号（`CA_COR_CERT`）、US EIN（`US_EIN`）与 DUNS（`DUNS`），当前 `parties`（`DDL:81`）仅有单列 `erp_external_id`，无法规范承载多标识合规档案。
3. **`FixedAssetRegistration`（移动油田设备法规与安全注册证）**
   - **OFBiz 源码**：`ofbiz-framework/applications/datamodel/entitydef/accounting-entitymodel.xml` → `FixedAssetRegistration`（`PK=['fixedAssetId', 'fromDate']`, `thruDate`, `registrationDate`, `govAgencyPartyId`, `registrationNumber`, `licenseNumber`）。
   - **FieldTwin 缺口**：油田现场移动灯车（`BF-4LTHB7P`）与 100kW 发电机组（`PH-G100`）进场必须具备有效期可追溯的 **CSA C22.2 电气认证（`CSA_ELECTRICAL`）**、**EPA Tier 4 Final 排放注册（`EPA_TIER4_FINAL`）**、**拖车牌照/VIN 注册（`TRAILER_PLATE`）** 与 **ABSA 燃油压力容器登记（`ABSA_FUEL_TANK`）**；当前无规范时态注册表承载。
4. **明确延后至 Phase 2 的 OFBiz 模型（不污染 Phase 1 MVP）**
   - `AgreementItem` / `AgreementProductAppl`（细粒度单品协议价目表）、`ReturnAdjustment` / `ReturnReason` 独立码表、`FixedAssetAttribute`（EAV 扩展属性）、`WorkEffort` / `TimeEntry`、`FacilityLocation`、`ContactMech` / `PostalAddress` / `TelecomNumber`、`ProductPrice` / `ProductPriceRule`、`StatusItem` / `StatusValidChange` 运行时表、`Invoice` / `InvoiceItem`。

### 1.2 Web 与移动端 UI 细节考古缺陷（`fieldtwin-prototype/`）
1. **真实地理坐标错误（EU `/role/end-user-qr`）**：`src/pages/RoleWorkspaces.tsx` 在 `Red Deer Pad #14` 下方展示了 `GeoPoint · 54.41° N, 118.80° W`——但 `54.41° N, 118.80° W` 是北阿尔伯塔 **Grande Prairie** 的经纬度，**Red Deer** 的真实坐标为 **`52.27° N, 113.81° W`**！必须修正为准确坐标，并补充 `FixedAssetRegistration` 进场安全合规徽章（`CSA C22.2 · EPA Tier 4 Final`，严格保持零定价隔离）。
2. **数值与编码表格列缺少 `tabular-nums` 等宽对齐**：`src/pages/RoleWorkspaces.tsx`（18 个 `<td>` 中仅 13 处含 `tabular-nums`，版本、单号、汇率列未对齐）与 `src/pages/RebatesQuotaPage.tsx`（日期与单号列未加 `tabular-nums`）存在列宽微抖动。
3. **P12 工作台缺少库存不可变账本与法定税务资质展示**：`RoleWorkspaces.tsx` P12（`/role/dealer-finance`）可补充 `inventory_item_details` 不可变库存流水说明与 `PartyIdentification` 合规徽章（`CRA BN 84920-1142 RT0001 · AB WCB #4489120`）。
4. **P9 / OPS 与双仓文档需同步升级至 V4.6**：`RoleWorkspaces.tsx`（P9 `/role/it-admin`、OPS `/role/platform-ops`）与 Repo B 6 份文档（`AGENTS.md`、`docs/项目概览.md`、`docs/README.md`、`docs/文档索引.md`、`.agents/skills/project-docs/SKILL.md`、`.agents/skills/project-docs/references/checklist.md`）同步到 **45 表 / 44/44 FORCE RLS / 5 不可变账本触发器 / V4.6 ALIGNED**。

## 2. 详细实施方案

### Wave 1 — Repo A（`dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`）
1. **`04-postgresql-ddl-draft.sql`（42 → 45 表，41/41 → 44/44 FORCE RLS，4 → 5 不可变触发器）**：
   - `parties` 确保具备 `UNIQUE (tenant_id, party_id)`；在 Module 1（Party：4 → 5 张表）新增 **`party_identifications`**（OFBiz `PartyIdentification`）：`party_identification_id`, `tenant_id`, `party_id`, `party_identification_type_id` (`CA_GST_BN`, `AB_WCB_NO`, `CA_COR_CERT`, `US_EIN`, `DUNS`, `OEM_DEALER_LICENSE`), `id_value`, `created_at`，复合 FK `(tenant_id, party_id) REFERENCES parties(tenant_id, party_id)`，`UNIQUE (tenant_id, party_id, party_identification_type_id)`，索引 `idx_party_idents_lookup (tenant_id, party_identification_type_id, id_value)`。
   - `inventory_items` 补充 `UNIQUE (tenant_id, inventory_item_id)`；在 Module 4（16 → 18 张表）紧随 `inventory_items` 新增 **`inventory_item_details`**（OFBiz `InventoryItemDetail` × FFV `immutable: true`）：`inventory_item_detail_id`, `tenant_id`, `inventory_item_id`, `inventory_item_detail_seq_id`, `effective_date`, `quantity_on_hand_diff`, `available_to_promise_diff`, `unit_cost`, `fixed_asset_id`, `maint_hist_seq_id`, `return_id`, `return_item_seq_id`, `reason_enum_id` (`STOCK_RECEIPT`, `WARRANTY_CONSUMPTION`, `MAINT_CONSUMPTION`, `RMA_RETURN_RECEIPT`, `CYCLE_COUNT_ADJUST`, `DEALER_TRANSFER`), `description`, `created_at`，复合 FK `(tenant_id, inventory_item_id) REFERENCES inventory_items(tenant_id, inventory_item_id)`，`UNIQUE (tenant_id, inventory_item_id, inventory_item_detail_seq_id)`，索引 `idx_inv_item_details_time (tenant_id, inventory_item_id, effective_date DESC)`；挂载第 5 个不可变触发器 `trg_inventory_item_details_immutable BEFORE UPDATE OR DELETE ON inventory_item_details FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation()`。
   - 在 Module 4 紧随 `fixed_asset_idents` 新增 **`fixed_asset_registrations`**（OFBiz `FixedAssetRegistration`）：`fixed_asset_registration_id`, `tenant_id`, `fixed_asset_id`, `registration_type_id` (`CSA_ELECTRICAL`, `EPA_TIER4_FINAL`, `TRAILER_PLATE`, `ABSA_FUEL_TANK`), `from_date`, `thru_date`, `registration_date`, `gov_agency_party_id`, `registration_number`, `license_number`, `created_at`，复合 FK `(tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id)`，`UNIQUE (tenant_id, fixed_asset_id, registration_type_id, from_date)`，`CHECK (thru_date IS NULL OR thru_date >= from_date)`，索引 `idx_fa_registrations_expiry (tenant_id, fixed_asset_id, thru_date)`。
   - **FORCE RLS（44/44，严格无环 DAG）**：
     - Read Tier A：11 表（不变）。
     - Read Tier B：18 → **21 表**（新增 `party_identifications` 继承 `parties`、`inventory_item_details` 继承 `inventory_items`、`fixed_asset_registrations` 继承 `fixed_assets`）。
     - Read Tier C：12 表（不变）。
     - Write OEM-write-only：29 → **31 表**（新增 `party_identifications`、`fixed_asset_registrations`）。
     - Write 经销商/收件方受控：9 → **10 表**（新增 `inventory_item_details`：经销商仅可向自有 `inventory_items.owner_party_id = current_dealer_id` 执行 `INSERT`，`UPDATE`/`DELETE` 由 OEM-only RLS 与不可变触发器双重锁死）。
     - Write 现场追加：3 表（不变：`fixed_asset_meters`, `geo_points`, `fixed_asset_geo_points`）。
   - 精确不变量：`1 + 5 + 8 + 2 + 18 + 7 + 4 = 45` 张表（44 租户表）；读 `11 + 21 + 12 = 44`；写 `31 + 10 + 3 = 44`；`row_version` = 8 张表；不可变触发器 = **5** 个；0 个非 `tenant_id` 前导索引。
2. **文档与 Archify 同步**：更新 `02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`README.md`、`archify/fieldtwin-domain-model.erd.json`、`archify/candidate.archify.md`，并重新编译 `archify/fieldtwin-big-picture.html`（`--quality showcase`，要求 `status=pass`、0 warning/error）。

### Wave 2 — Repo B（`fieldtwin-prototype/`）
1. `src/pages/RoleWorkspaces.tsx`：
   - **EU（`/role/end-user-qr`）**：修正 `Red Deer Pad #14` 坐标为 `GeoPoint · 52.27° N, 113.81° W`，新增 `FixedAssetRegistration` 进场合规标签（`CSA C22.2 · EPA Tier 4 Final`），严格保持无价格泄露。
   - **P12（`/role/dealer-finance`）**：新增 `PartyIdentification` 合规徽章（`CRA BN 84920-1142 RT0001 · AB WCB #4489120`）与 `inventory_item_details` 不可变库存流水审计提示。
   - **P9（`/role/it-admin`）& OPS（`/role/platform-ops`）**：同步更新为 `44 / 44`、`V4.6 ALIGNED`、45 表（含 `party_identifications`、`inventory_item_details`、`fixed_asset_registrations`）与 5 个不可变账本触发器。
   - **表格 `tabular-nums` 对齐**：为 P2 版本列、P12 单号/汇率列及 `RebatesQuotaPage.tsx` 日期/单号列统一补充 `tabular-nums`。
2. **Repo B 文档同步**：更新 `AGENTS.md`、`docs/项目概览.md`、`docs/README.md`、`docs/文档索引.md`、`.agents/skills/project-docs/SKILL.md`、`.agents/skills/project-docs/references/checklist.md` 至 V4.6（45 表、44/44 FORCE RLS、5 不可变触发器）。

## 3. 连续三轮零修改评审日志（`PLANNING-QUALITY.md`）

### Pass 1 — DDL 合同与外键/RLS 无环性审查
- **范围**：核验 42 表基线、`parties`/`inventory_items`/`fixed_assets` 复合唯一键需求、新增 3 表（`party_identifications` / `inventory_item_details` / `fixed_asset_registrations`）与 45 表 / 44/44 FORCE RLS / 5 不可变触发器算术。
- **发现**：未发现实质问题（`parties` 与 `inventory_items` 均按规划补齐复合 `UNIQUE`；`fixed_assets` 已有 `UNIQUE (tenant_id, fixed_asset_id)`；42+3=45、11+21+12=44、31+10+3=44 全部吻合）。
- **处理**：未修改规划文档；`cleanPasses = 1`。

### Pass 2 — UI 地理一致性、排版对齐与双端验收审查
- **范围**：核验 EU `Red Deer Pad #14` 与 `54.41° N, 118.80° W` 地理坐标失配（确认修正为 `52.27° N, 113.81° W`）、`RoleWorkspaces.tsx` 与 `RebatesQuotaPage.tsx` 缺失 `tabular-nums` 单元格、P12/P9/OPS 锚点及零价格泄露边界。
- **发现**：未发现实质问题。
- **处理**：未修改规划文档；`cleanPasses = 2`。

### Pass 3 — 全局计数与跨仓一致性终检
- **范围**：核验 Repo A 6 份文档 + Archify ERD JSON（16 实体 / 13 关系）与 Repo B 6 份文档的 V4.5 → V4.6 同步目标及 Phase 2 延后边界。
- **发现**：未发现实质问题。
- **处理**：未修改规划文档；`cleanPasses = 3`（满足终止条件，进入一次性批处理实施）。
