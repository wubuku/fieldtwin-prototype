# Phase 1 MVP 核心领域模型设计（V5.4 / R41 Apache OFBiz × FFV × R33–R41 第一性原理加固）

本文档定义 **Phase 1 MVP（V5.4 / R41 基线）** 在**同一 FieldTwin 限界上下文**内的六大模块与 AI/集成平台层、实体关系（ER）、聚合根不变量、动态 3D Twin API、Agent-Friendly API 乐观锁写契约、`product-twin-poc` `.zip` 落库映射与核心业务状态机。本版本在 V5.3 基础上完成 R35–R40 数据库安全与确定性引擎闭环（`OEM_INTERNAL` 作用域隔离、`guard_warranty_claim_dealer_mutation()` 经销商越权改写守卫触发器、`APPEALED` 证据只追加/明细行禁改 RLS 拆分、`integration_import_batches` & `erp_sync_outbox` 复合外键、`agent_runs` HITL 人工复核审计列，以及零 LLM 确定性规则引擎 `src/domain/rule-engine/` 与可运行 Stdio JSON-RPC 2.0 MCP Server `src/domain/mcp/server.ts`），与 `04-postgresql-ddl-draft.sql`（**84 表 = `tenants` + 83 租户表，83/83 `FORCE RLS`、332 条离散策略、统一第三人称 GUC `app.tenant_id` / `app.scoped_party_id`、12 个防篡改/守卫触发器、12 张 `row_version` 乐观锁表，规则 Schema `v1.1.0`**）、`04b-platform-control-plane-ddl-phase2.sql`（2 张平台控制面表）、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md` 及 `42-r40-architecture-archify-and-ui-polish.md` 保持 100% 一致。

## 一、同一限界上下文内的六大核心模块（OFBiz 规范对齐）

FieldTwin 整体是**一个**维护统一概念完整性的限界上下文；在此边界内，按职责划分为六个模块（`1 + 8 + 9 + 2 + 40 + 16 + 4 + 4(平台运行与集成) = 84` 表）：

1. **身份与组织边界（OFBiz Party × Security × ContactMech，8 张租户表）**：`parties`（合并 `Party`/`PartyGroup`/`Person`/`AutomatedAgent`，含 `party_class`、`first_name`/`last_name` 与 `extra_properties`）、`party_roles`（时态 `PartyRole`，含 `from_date`/`thru_date`/`status_id`）、`party_relationships`（纯净时态 `PartyRelationship` 雇佣/外协/渠道归属关系，含 `is_subcontractor`）、`user_logins`（`UserLogin`，含 `status_id` 五态生命周期、`disabled_at`/`last_login_at` 与 `superseded_by_user_login_id` 合并链）、`user_login_security_groups`（OFBiz `UserLoginSecurityGroup`，解耦 RBAC 权限组、`scope_party_id`、`territory_scope`、`can_view_pricing` 与 `max_override_amount`；跨租户 `PLATFORM_OPS` 独立收口至 `04b` 的 `platform_user_tenant_bindings`）、`party_identifications`（时态可核验 OFBiz `PartyIdentification`，含 `verified`/`verified_by_user_login_id`/`from_date`/`thru_date`）、`contact_mechs`（OFBiz `ContactMech` TPCH 单表模式：地址/电话/邮箱/网址）与 `party_contact_mechs`（OFBiz `PartyContactMech` 时态多用途联系绑定）。
2. **协议、层级区域与规则引擎（OFBiz Agreement × Geo，9 张租户表）**：`geos`（`Geo` 国家/省州/油田盆地/销售战区）、`geo_assocs`（`GeoAssoc` 层级包含图，如 `CA-AB-NEBC → CA-AB + CA-BC-NE`）、`geo_points`（OFBiz `GeoPoint` 井场/资产 WGS84 坐标与高程，替代内联经纬度）、`agreements`（`Agreement` 合同主档）、`agreement_versions`（不可变生效切片 + `compiled_rule_json` + `source_data_resource_id` + `btree_gist` 排他）、`agreement_terms`（`AgreementTerm` 统一承载阶梯返利、最低配额与质保商务条款）、`agreement_product_appls`（OFBiz `AgreementProductAppl`，绑定协议版本级 SKU 专属协议净价 `contract_price` 与返利资格 `rebate_eligible`）、`agreement_geographical_appls`（复合外键引用 `geos`）、`warranty_policy_templates`（Tier C 共享质保基线模板）。
3. **交易与配额账本（Transaction & Quota Ledger，2 张租户表）**：`annual_quotas` 与 `sales_transactions`（Append-only 只追加流水）。退货自动写入负向 `CREDIT_RETURN` 触发档位重算。
4. **统一内容存储、产品目录与特性、定价、供应商、物理场所拓扑、批次、调拨盘点、序列化资产、托管派工、维保工单与工时领料（40 张租户表）**：
   - **统一二进制内容**：`data_resources`（`DataResource`，`PG_BYTEA | EXTERNAL_URI`，4 作用域：`CATALOG_SHARED` ≤ 50 MiB、`AGREEMENT_SCOPED` / `CLAIM_SCOPED` / `OEM_INTERNAL` ≤ 20 MiB；`OEM_INTERNAL` 物理隔离原厂内部导入文件）× `data_resource_blobs`（`OtherDataResource` 单一 1:1 `BYTEA` `STORAGE EXTERNAL` 冷表，零 S3 依赖）；
   - **产品目录、多维分类、产品特性、跨系统料号、多维价格、供应商目录与可选时态 BOM**：`products`（含 `pass_through_oem_party_id`、`specs_json`，无静态成品/零件枚举）、`product_categories`（OFBiz `ProductCategory` × FFV）、`product_category_members`（OFBiz `ProductCategoryMember`）、**`product_features`**（OFBiz `ProductFeature`：`COLD_CLIMATE_KIT`/`VOLTAGE_CONFIG`/`SAFETY_CERT`/`ENVIRONMENTAL_CONTAINMENT`/`POWER_OPTION`）、**`product_feature_appls`**（OFBiz `ProductFeatureAppl`：`STANDARD_FEATURE`/`OPTIONAL_FEATURE`/`REQUIRED_FEATURE`/`SELECTABLE_FEATURE`）、`good_identifications`、`product_contents`、`product_assocs`、`product_prices`（Tier B RLS 屏蔽原厂内部成本）、`supplier_products`（Tier B RLS 防上游成本外泄）、`standard_repair_times`、`product_maints`；
   - **物理场所与拓扑、批次、库存盘点调拨、序列化资产、托管派工、维保工单工时与领料单**：`facilities`、`facility_assocs`、`facility_contact_mechs`、`facility_parties`、`facility_locations`、`product_facilities`、`lots`、`fixed_assets`、`inventory_items`、`physical_inventories`、`inventory_item_variances`（Append-only）、`inventory_transfers`（含 `row_version`）、`fixed_asset_idents`、`fixed_asset_registrations`、`party_fixed_asset_assignments`（OFBiz `PartyFixedAssetAssignment` 时态托管/租赁权责）、`asset_warranty_coverages`、`fixed_asset_meters`、`fixed_asset_geo_points`、**`work_efforts`**（OFBiz `WorkEffort` × `assetmaint` × FFV：`MAINTENANCE`/`FIELD_REPAIR`/`PDI_COMMISSIONING`/`WARRANTY_INSPECTION`，内置 `row_version`）、`work_effort_party_assignments`（工单派工）、`work_effort_statuses`（Append-only 工单状态流水）、`work_effort_good_standards`（计划备件清单）、**`time_entries`**（OFBiz `TimeEntry`：`STANDARD_LABOR`/`COLD_WEATHER_EXTRACTION`/`OVERTIME_FIELD`/`TRAVEL_TIME`）、`fixed_asset_maints`（经 `schedule_work_effort_id` 联动 `work_efforts`）、`item_issuances`（经 `work_effort_id` 联动 `work_efforts`）与 `inventory_item_details`（Append-only）。
5. **质保理赔、多级关联、索赔干系人、状态流水、人工覆写、双向 RMA、物流发运与验真收货（OFBiz CustRequest × Return × Shipment × Receipt，16 张租户表）**：`rule_evaluation_logs`（Append-only）、`warranty_claims`（含第三人称 `servicing_party_id` / `claimant_party_id` / `obligor_party_id`，挂接 `work_effort_id` + `client_submission_id`）、`claim_assocs`（多级代理/追偿同构关联）、`claim_line_items`、`claim_contents`、`claim_adjudication_overrides`（Append-only + 四眼原则）、`cust_request_parties`、`cust_request_statuses`（Append-only）、`return_headers`、`return_items`、**`shipments`**（OFBiz `Shipment` × FFV：`SALES_SHIPMENT`/`SALES_RETURN`/`PURCHASE_RETURN`/`TRANSFER`，内置 `row_version`）、**`shipment_items`**（OFBiz `ShipmentItem`）、**`shipment_route_segments`**（OFBiz `ShipmentRouteSegment`：承运商/追踪号/起止场所）、**`shipment_statuses`**（OFBiz `ShipmentStatus`，第 10 张只追加不可变账本表）、`shipment_receipts`（Append-only，挂接 `shipment_id`/`shipment_item_id`）与 `return_statuses`（Append-only）。
6. **财务结算、时态汇率、单据发号器与运营告警（OFBiz Invoice × UomConversionDated × Sequence × CommunicationEvent，4 张租户表）**：`uom_conversions_dated`（时态汇率表）、`document_number_generators`（租户级业务单号序列器，V5.1 扩展 `WORK_EFFORT`/`SHIPMENT`）、`settlement_documents`（Append-only）与 `communication_events`（OFBiz `CommunicationEvent`）。

## 二、V5.4+（R41）核心实体关系图（ER Model · 全 84 表齐备）

```mermaid
erDiagram
    Tenant ||--o{ Party : "owns_parties"
    Tenant ||--o{ WarrantyPolicyTemplate : "shared_warranty_templates"
    Tenant ||--o{ AgentRun : "audits_agent_runs"
    Tenant ||--o{ IntegrationImportBatch : "stages_erp_imports"
    IntegrationImportBatch ||--|{ IntegrationStagingRow : "validates_rows"

    Party ||--o{ PartyRole : "plays_roles"
    Party ||--o{ PartyRelationship : "temporal_org_link"
    Party ||--o{ UserLogin : "authenticates"
    UserLogin ||--o{ UserLoginSecurityGroup : "granted_rbac_groups"
    Party ||--o{ PartyIdentification : "statutory_ids"
    Party ||--o{ ContactMech : "owns_contacts"
    Party ||--o{ PartyContactMech : "binds_purpose"
    ContactMech ||--o{ PartyContactMech : "used_by_party"

    Party ||--o{ Agreement : "dealer_contract"
    Agreement ||--|{ AgreementVersion : "effective_slices"
    AgreementVersion ||--|{ AgreementTerm : "tiers_and_terms"
    AgreementVersion ||--o{ AgreementProductAppl : "sku_contract_prices"
    Product ||--o{ AgreementProductAppl : "priced_in_agreement"
    Geo ||--o{ GeoAssoc : "contains_regions"
    Geo ||--o{ AgreementGeoApplic : "scopes_territory"
    Geo ||--o{ Facility : "locates_facility"
    GeoPoint ||--o{ Facility : "locates_pad"
    GeoPoint ||--o{ FixedAssetGeoPoint : "tracks_gps"
    AgreementVersion ||--o{ AgreementGeoApplic : "exclusive_geos"
    Agreement ||--o{ AnnualQuota : "tracks_period"
    Agreement ||--o{ SalesTransaction : "records_ledger"

    DataResource ||--o| DataResourceBlob : "pg_bytea_1to1"
    ProductCategory ||--o{ ProductCategoryMember : "classifies_products"
    Product ||--o{ ProductCategoryMember : "belongs_to_category"
    ProductFeature ||--o{ ProductFeatureAppl : "classifies_specs"
    Product ||--o{ ProductFeatureAppl : "carries_features"
    Product ||--o{ GoodIdentification : "cross_ref_ids"
    Product ||--o{ ProductContent : "mounts_3d_media"
    ProductContent }o--|| DataResource : "references_resource"
    Product ||--o{ ProductAssoc : "parent_bom_edge"
    Product ||--o{ ProductAssoc : "child_component"
    Product ||--o{ ProductPrice : "dated_prices"
    Product ||--o{ SupplierProduct : "tier1_supply"
    Party ||--o{ SupplierProduct : "supplies_component"
    Product ||--o{ StandardRepairTime : "optional_srt"
    Product ||--o{ ProductMaint : "pm_templates"
    Product ||--o{ ProductFacility : "safety_stock_policy"
    Product ||--o{ FixedAsset : "instantiates"

    Facility ||--o{ FacilityAssoc : "parent_child_topology"
    Facility ||--o{ FacilityContactMech : "multi_purpose_contact"
    ContactMech ||--o{ FacilityContactMech : "bound_to_facility"
    Facility ||--o{ FacilityParty : "staff_and_inspectors"
    Party ||--o{ FacilityParty : "operates_facility"
    Facility ||--o{ FacilityLocation : "structured_bins"
    Facility ||--o{ ProductFacility : "min_stock_rules"
    Facility ||--o{ FixedAsset : "hosts_at_site"
    Facility ||--o{ InventoryItem : "stocks_parts"
    Facility ||--o{ PhysicalInventory : "cycle_count_events"
    PhysicalInventory ||--o{ InventoryItemVariance : "append_only_variances"
    InventoryItem ||--o{ InventoryItemVariance : "records_variance"
    PhysicalInventory ||--o{ InventoryItemDetail : "traces_cycle_count"
    Lot ||--o{ InventoryItem : "tracks_recall_batch"
    Product ||--o{ InventoryItem : "stocked_sku"
    InventoryItem ||--o{ InventoryTransfer : "transfers_to_truck"
    InventoryItem ||--o{ ItemIssuance : "issues_to_maint"
    InventoryItem ||--o{ InventoryItemDetail : "append_only_ledger"
    InventoryTransfer ||--o{ InventoryItemDetail : "traces_transfer"
    ItemIssuance ||--o{ InventoryItemDetail : "traces_issuance"

    FixedAsset ||--o{ FixedAssetIdent : "multi_serials"
    FixedAsset ||--o{ FixedAssetRegistration : "compliance_certs"
    FixedAsset ||--o{ FixedAssetGeoPoint : "gps_history"
    FixedAsset ||--o{ PartyFixedAssetAssignment : "custody_assignments"
    Party ||--o{ PartyFixedAssetAssignment : "operates_or_leases"
    FixedAsset ||--|{ AssetWarrantyCoverage : "locks_policy_snapshot"
    WarrantyPolicyTemplate ||--o{ AssetWarrantyCoverage : "template_baseline"
    FixedAsset ||--o{ FixedAssetMeter : "logs_meters"
    FixedAsset ||--o{ FixedAssetMaint : "logs_pdi_and_pm"
    FixedAsset ||--o{ WorkEffort : "field_work_orders"
    WorkEffort ||--o{ WorkEffortPartyAssignment : "dispatches_techs"
    Party ||--o{ WorkEffortPartyAssignment : "assigned_to_work"
    WorkEffort ||--o{ WorkEffortStatus : "append_only_we_status"
    WorkEffort ||--o{ WorkEffortGoodStandard : "planned_parts"
    Product ||--o{ WorkEffortGoodStandard : "planned_sku"
    WorkEffort ||--o{ TimeEntry : "logs_field_hours"
    WorkEffort ||--o{ FixedAssetMaint : "schedules_maint"
    WorkEffort ||--o{ ItemIssuance : "issues_for_work"
    WorkEffort ||--o{ WarrantyClaim : "backs_claim"
    FixedAssetMaint ||--o{ ItemIssuance : "consumes_parts"

    FixedAsset ||--o{ WarrantyClaim : "subject_of"
    WarrantyClaim ||--o{ ClaimAssoc : "multi_tier_links"
    WarrantyClaim ||--|{ ClaimLineItem : "itemizes"
    WarrantyClaim ||--o{ ClaimContent : "attaches_evidence"
    ClaimContent }o--|| DataResource : "references_blob"
    WarrantyClaim ||--o{ ClaimAdjudicationOverride : "human_overrides"
    WarrantyClaim ||--o{ CustRequestParty : "assigns_stakeholders"
    Party ||--o{ CustRequestParty : "handles_claim"
    WarrantyClaim ||--o{ CustRequestStatus : "append_only_status"
    WarrantyClaim ||--o{ ReturnHeader : "rma_and_subrogation"
    Facility ||--o{ ReturnHeader : "receives_rma_at"
    ReturnHeader ||--|{ ReturnItem : "four_state_inspection"
    ReturnHeader ||--o{ Shipment : "ships_rma_or_subrogation"
    Shipment ||--|{ ShipmentItem : "contains_items"
    Shipment ||--o{ ShipmentRouteSegment : "carrier_tracking_legs"
    Shipment ||--o{ ShipmentStatus : "append_only_ship_status"
    Shipment ||--o{ ShipmentReceipt : "received_via"
    ReturnHeader ||--o{ ShipmentReceipt : "append_only_receipt"
    ShipmentReceipt ||--o{ InventoryItemDetail : "traces_receipt"
    ReturnHeader ||--o{ ReturnStatus : "append_only_rma_status"

    WarrantyClaim ||--o{ SettlementDocument : "settles_via"
    SettlementDocument ||--o| ErpSyncOutbox : "queues_erp_sync"
    UomConversionDated ||--o{ SettlementDocument : "locks_fx_snapshot"
    RuleEvaluationLog ||--o{ SettlementDocument : "audits"
    Tenant ||--o{ DocumentNumberGenerator : "issues_doc_nos"
    Party ||--o{ CommunicationEvent : "receives_alerts"
```

## 三、核心聚合根关键不变量

1. **`Agreement` × `AgreementVersion` × `AgreementTerm`**：年度考核与交易流水挂在主档 `agreement_id` 上；计算时按 `tx_date` 路由至对应生效切片 `version_id`，并将阶梯返利、最低配额与大客户直采分佣统一结构化为 `agreement_terms`；协议源 PDF 经 `source_data_resource_id` 存放在统一的 `data_resources`（PG `BYTEA`）；`btree_gist` 排他约束保证同一协议任意日期最多存在一个 `ACTIVE` 版本。
2. **`SalesTransaction`**：严格采用 **Append-only（只追加）账本模式**，由数据库触发器 `prevent_ledger_mutation()` 阻断 `DELETE` 与 `UPDATE`；退货/取消单写入负金额 `CREDIT_RETURN` 冲销记录。
3. **`FixedAsset` × `FixedAssetIdent` × `AssetWarrantyCoverage`**：
   - 显式区分 `selling_dealer_party_id`、`current_custodian_party_id` 与自引用 `parent_fixed_asset_id`（支持嵌套序列化总成），多源序列号（主机/发动机/发电机头/VIN）规范化至 `fixed_asset_idents`；
   - 进入 `IN_RENTAL_FLEET`（自持租赁设备池自用）或 `IN_SERVICE`（终端交付 PDI）均立即触发启保并写入只读 `asset_warranty_coverages` 快照；
   - 双维在保判定（先到为准）：$\text{InWarranty} \iff (\text{claim\_date} \le \text{expires\_at\_date}) \land (\text{verified\_hours} \le \text{max\_engine\_hours})$；起保日优先取 PDI 启用日，若在库超过 `stock_grace_limit_months`（如 6 个月）则按发货日 + 宽限期自动强制启保。
4. **`WarrantyClaim` × `CustRequestParty` × `CustRequestStatus` × `ClaimAdjudicationOverride` × `ReturnHeader`/`ReturnItem`/`ShipmentReceipt`/`ReturnStatus`**：
   - 显式记录 `servicing_party_id` / `claimant_party_id` / `obligor_party_id`（第三人称维修方/索赔方/承保方），全库 **83 / 83 张租户表启用读写分离三层 `FORCE RLS`**（统一第三人称会话 GUC：`app.tenant_id` 与 `NULLIF(current_setting('app.scoped_party_id', true), '')`；读：13 Tier A + 53 Tier B + 17 Tier C；写：54 租户内部独占写 + 23 合作方/收件方受控写 + 6 现场追加：`fixed_asset_meters`、`geo_points`、`fixed_asset_geo_points`、`work_effort_statuses`、`time_entries`、`shipment_statuses`；共 `332` 条离散策略，零 `FOR ALL`，严格无环 DAG）；
   - **`ProductPrice` × `AgreementProductAppl` × `SupplierProduct` 成本隔离不变量**：`product_prices` 采用 OFBiz 6 元业务键，Tier B RLS 在数据库内核级限制经销商仅可读 `LIST_PRICE` / `DEALER_NET` / `WARRANTY_REIMB`（物理屏蔽原厂 `DEFAULT_COST` / `AVERAGE_COST`）；`agreement_product_appls` 锁定特定协议版本下的 SKU 专属协议净价与返利资格，严格按协议所属经销商隔离；`supplier_products` 仅对 OEM 或对应供应商自身（`party_id = app.scoped_party_id`）开放读取，严防原厂上游采购与追偿底价泄露；
   - **`WorkEffort` × `TimeEntry` × `Lot` × `PhysicalInventory`/`InventoryItemVariance` 现场工单、工时与盘点闭环**：`work_efforts`（内置 `row_version`）通过 `fixed_asset_maints.schedule_work_effort_id`、`item_issuances.work_effort_id` 与 `warranty_claims.work_effort_id` 贯通维保、领料与理赔；`time_entries` 结构化沉淀技师现场工时（含 `COLD_WEATHER_EXTRACTION` 极寒拆装）；`physical_inventories` + `inventory_item_variances` 闭合 `$75K` 备件周期盘点盈亏差异审计；
   - **统一 `DataResource` × `OtherDataResource` 两段式动态加载 API**：前端严禁硬编码 BOM 与 `.glb` 路径。首先请求 `GET /api/v1/products/{productCode}/twin-manifest?asOfDate=YYYY-MM-DD` 拉取轻量 JSON 清单（仅查 `products` + `product_category_members` + `product_feature_appls` + `good_identifications` + `product_contents` + `data_resources` + `product_assocs`，绝不触碰 TOAST 页）；存在 `EXPLODED_3D_GLB` 时再按需请求 `GET /api/v1/data-resources/{dataResourceId}/content` 流式下载 `data_resource_blobs.data_resource_content`（带强 `ETag: "<content_sha256>"`、`304 Not Modified` 与 `immutable` 缓存头）；
   - **双向退货、物流发运、`ShipmentReceipt` 与四态验真**：`return_headers`（`CUSTOMER_RETURN`/`VENDOR_RETURN`）× `return_items`（四态验真）联动 `shipments`（含 `row_version`）× `shipment_items` × `shipment_route_segments`（承运商/追踪号/起止场所）× `shipment_statuses`（第 10 张只追加账本表）× `shipment_receipts`（只追加）与 `return_statuses`（只追加），形成完整物流与验真证据链；
   - **L0→L3 渐进增强、多干系人与四眼覆写**：支持无 BOM / 无 3D 直接报修（`WHOLE_UNIT` / `UNCATALOGED` + `fallback_policy`）；`cust_request_parties` 显式挂载 P1/P10/P8/P6 干系人分工；`total_approved_amount = base_approved_amount + override_delta_amount`，人工覆写受 `prevent_ledger_mutation()` 不可变保护并强制 `second_approved_by_user_login_id <> approved_by_user_login_id`。
5. **`SettlementDocument` × `UomConversionDated` × `DocumentNumberGenerator`**：统一承载正向 `CREDIT_MEMO` / `REBATE_ACCRUAL`（`>= 0`）与负向 `DEBIT_MEMO`（`<= 0`），引用 `uom_conversions_dated` 并永久冻结 `fx_rate_snapshot`（同币种强约束 `fx_rate_snapshot = 1` 且金额相等），人类可读单号统一由 `document_number_generators` 租户级顺序发号（覆盖 `WORK_EFFORT`/`SHIPMENT` 等 8 类）。全库共 **12 个数据库守卫触发器**：11 张只追加账本/审计表受 `prevent_ledger_mutation()` 保护，另对 `warranty_claims` 挂载 `guard_warranty_claim_dealer_mutation()` 触发器阻断经销商在 `APPEALED` 窗口越权篡改金额/状态（仅放行合法 `REJECTED/AUTO_REJECTED → APPEALED` 跃迁）。

## 四、三大核心状态机设计

### 1. 单台设备资产与质保时钟（`FixedAsset`）

```mermaid
stateDiagram-v2
    [*] --> MANUFACTURED
    MANUFACTURED --> IN_DEALER_STOCK : "出厂发往经销商"
    IN_DEALER_STOCK --> IN_RENTAL_FLEET : "转入自持租赁设备池(立即启保)"
    IN_DEALER_STOCK --> IN_SERVICE : "提交终端交付登记(PDI)"
    IN_DEALER_STOCK --> IN_SERVICE : "超库存宽限期自动强制启保"
    IN_RENTAL_FLEET --> IN_SERVICE : "租转售交付终端"
    IN_RENTAL_FLEET --> WARRANTY_EXPIRED : "到期日或运行小时数先到"
    IN_SERVICE --> WARRANTY_EXPIRED : "到期日或运行小时数先到"
    IN_SERVICE --> DECOMMISSIONED : "全损报废"
    WARRANTY_EXPIRED --> DECOMMISSIONED : "报废退出"
```

### 2. 质保与人工费审批流（`WarrantyClaim`）

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED : "技师/经销商提交工单、照片与语音手记"
    SUBMITTED --> AI_PRE_SCREENING : "Agent提取SN/小时表/故障部件"
    AI_PRE_SCREENING --> RULE_EVALUATED : "确定性引擎执行在保与SRT核定"

    RULE_EVALUATED --> AUTO_REJECTED : "硬性拒赔(过保/易损件)"
    RULE_EVALUATED --> AUTO_APPROVED : "全项合规且低于直通金额阈值"
    RULE_EVALUATED --> PENDING_HUMAN_REVIEW : "超SRT工时/极寒覆写申请/OCR置信度低"

    PENDING_HUMAN_REVIEW --> PENDING_SECOND_APPROVAL : "超一线阈值(> $250 CAD)提交总监四眼复核"
    PENDING_HUMAN_REVIEW --> APPROVED : "人工全额批准(含覆写记录)"
    PENDING_HUMAN_REVIEW --> PARTIALLY_APPROVED : "人工核减后批准"
    PENDING_HUMAN_REVIEW --> REJECTED : "人工驳回"
    AUTO_REJECTED --> APPEALED : "窗口期内补证申诉"
    REJECTED --> APPEALED : "窗口期内补证申诉"
    APPEALED --> PENDING_HUMAN_REVIEW : "重入人工复核队列"
    PENDING_SECOND_APPROVAL --> APPROVED : "二线总监复核通过并原子落库不可变覆写"
    PENDING_SECOND_APPROVAL --> REJECTED : "二线总监驳回超额覆写"

    AUTO_APPROVED --> AWAITING_RMA : "行项目触发旧件寄回"
    APPROVED --> AWAITING_RMA : "行项目触发旧件寄回"
    PARTIALLY_APPROVED --> AWAITING_RMA : "行项目触发旧件寄回"

    AUTO_APPROVED --> SETTLED : "签发SettlementDocument"
    APPROVED --> SETTLED : "签发SettlementDocument"
    PARTIALLY_APPROVED --> SETTLED : "签发SettlementDocument"
    AWAITING_RMA --> SETTLED : "仓库验收后签发SettlementDocument"
```

### 3. 独家代理年度考核周期（`AnnualQuota`）

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : "考核周期启动"
    ACTIVE --> AT_RISK : "时间过半但达成率低于预警线"
    AT_RISK --> ACTIVE : "补单后达成率恢复正常"
    ACTIVE --> MET : "周期结束前达成最低承诺"
    AT_RISK --> CURE_PERIOD : "周期截止未达标进入宽限期"
    CURE_PERIOD --> MET : "宽限期内补单达标"
    CURE_PERIOD --> BUY_UP_SETTLED : "支付差额保底维持独家权"
    CURE_PERIOD --> DOWNGRADED : "逾期未补足触发取消独家/借项追回"
```

### 4. 状态跃迁合法矩阵（Phase 1 应用层强制校验，Phase 2 可选迁移至 `status_valid_changes`）

借鉴 OFBiz / FFV 的 `StatusValidChange` 思想，Phase 1 不引入额外运行时配置表，而在应用层服务契约中固化以下合法跃迁矩阵，防止非法跨态修改：

- **`ReturnHeader.status_id`（5 状态）**：`RETURN_REQUESTED` → `RETURN_ACCEPTED` / `RETURN_CANCELLED`；`RETURN_ACCEPTED` → `RETURN_RECEIVED` / `RETURN_CANCELLED`；`RETURN_RECEIVED` → `RETURN_COMPLETED`；`RETURN_COMPLETED` 与 `RETURN_CANCELLED` 为终态（不可逆）。
- **`WarrantyClaim.status_id`（14 状态，R33/V5.3 新增 `APPEALED`）**：`DRAFT` → `SUBMITTED`；`SUBMITTED` → `AI_PRE_SCREENING`；`AI_PRE_SCREENING` → `RULE_EVALUATED`；`RULE_EVALUATED` → `AUTO_REJECTED` / `AUTO_APPROVED` / `PENDING_HUMAN_REVIEW`；`PENDING_HUMAN_REVIEW` → `PENDING_SECOND_APPROVAL` / `APPROVED` / `PARTIALLY_APPROVED` / `REJECTED`；`PENDING_SECOND_APPROVAL` → `APPROVED` / `REJECTED`；`AUTO_REJECTED` / `REJECTED` → `APPEALED`（在 `appeal_window_days` 窗口期内且 `appeal_count < max_appeal_count`）→ `PENDING_HUMAN_REVIEW`；`AUTO_APPROVED` / `APPROVED` / `PARTIALLY_APPROVED` → `AWAITING_RMA` / `SETTLED`；`AWAITING_RMA` → `SETTLED`；仅 `SETTLED` 为绝对终态（`AUTO_REJECTED` / `REJECTED` 逾期或用尽申诉次数后进入终态）。
- **`ReturnItem.inspection_status`（6 状态）**：`PENDING_RECEIPT` → `INSPECTION_ON_HOLD` / `VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART` / `OVERDUE_CLAWBACK`；`INSPECTION_ON_HOLD` → `VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`（挂起期间不触发财务扣回）。

## 五、Agent-Friendly API 与 MCP 工具门面契约（FFV 架构启发）

借鉴 `FreshFruitAndVegetableTraceability` 的 *"Same system. A new language. A new front door."* 范式并呼应 FieldTwin「通过 Agent 管理北美油田与工地设备经销」的立项初心，内部 `SYSTEM_AGENT` 与外部经销商/OEM AI 助手统一经由只读/幂等写工具门面访问确定性核心，**绝不绕过 PostgreSQL `FORCE RLS` 与确定性规则引擎**：

### 1. 可运行 Stdio JSON-RPC 2.0 MCP Server（`src/domain/mcp/server.ts` · `npm run mcp:server`）

面向 Codex 等外部 AI Agent 暴露 4 个确定性工具（内置 `FORBIDDEN_AGENT_FINAL_STATUSES = ['ACTIVE', 'APPROVED', 'PARTIALLY_APPROVED', 'SETTLED', 'PAID']` 硬门禁，严禁越权激活协议、放行超上限例外或直接签发财务凭证）：

- `fieldtwin_evaluate_rebate_simulation`：调用零 LLM 返利与配额引擎，按 `tier_programs[]`（`CLIFF_RETROACTIVE` / `INCREMENTAL` 含 `min_units` 封顶，并输出 `next_tier_amount_delta` 与 `next_tier_units_delta` 双门槛缺口）与 `quarterly_weight_pct` 季节配额权重试算返利与达标态；
- `fieldtwin_adjudicate_warranty_claim`：调用零 LLM 质保核赔引擎（`tools/list` 完整声明 `stock_wait_months`、`has_maintenance_log`、`ocr_min_confidence` 与 `lines[].pass_through_oem_name`），严格校验双维在保（含 `stock_grace_limit_months` 超库龄扣减）、Fail-Closed `>500h` 保养记录、SRT 截断、多原厂穿透匹配、`comeback` 复发检测与 `exception_policies[]` 白名单上限；
- `fieldtwin_prepare_agreement_draft_diff`：将 PDF 条款解析结果组装为附带 `clause_provenance_json` 锚点的 `DRAFT` 差异包，硬拦截任何 `requested_status = 'ACTIVE'` 直激尝试；
- `fieldtwin_prepare_claim_appeal_packet`：校验 `appeal_window_days`（15 天）与 `max_appeal_count`（1 次）后组装 `APPEALED` 补证申诉包，硬拦截任何 `APPROVED`/`SETTLED`/`PAID` 终态写请求。

### 2. Phase 1 后端 REST 端点契约

- `GET /api/v1/products/{productCode}/twin-manifest`：拉取产品、`good_identifications`、时态 `product_assocs` 与 3D `data_resources` 清单；
- `POST /api/v1/claims/pre-screen`（带 `client_submission_id`）：将非结构化铭牌/小时表照片与语音手记转为结构化草稿，仅限 `DRAFT`/`SUBMITTED` 状态；
- `POST /api/v1/rules/evaluate`：由确定性引擎结合 `product_prices`（按 `failure_date` 切片读取 `DEALER_NET` / `WARRANTY_REIMB`）试算在保双时钟、SRT 截断、返利阶梯与大客户区域归属（基于 `geos`/`geo_assocs`），写入不可变 `rule_evaluation_logs` 与 `cust_request_statuses` 状态审计流水；
- `GET /api/v1/dealers/{dealerPartyId}/inventory-covenant`：基于 `inventory_items × product_facilities × facility_locations` 实时汇总 `$75K` 最低备件库存达标率、安全库存临界与超期库龄预警；
- `POST /api/v1/assets/{serialNumber}/maint-logs`（带 `client_submission_id`）：写入 OFBiz `FixedAssetMaint` 记录（PDI 启保 / 250h / 500h / 1000h 预防性维保）及可选 `item_issuances` 备件领料单，供确定性规则引擎执行 `>500h` 维保前置核验。

### 协议无关的写契约纪律（FFV Agent-Friendly API 规范对齐）
1. **乐观并发锁（`row_version`）**：12 张可变核心聚合表（`agreements`、`agreement_versions`、`fixed_assets`、`inventory_items`、`work_efforts`、`fixed_asset_maints`、`inventory_transfers`、`warranty_claims`、`return_headers`、`return_items`、`shipments`、`erp_sync_outbox`）均带有 `row_version INTEGER NOT NULL DEFAULT 0`。REST 写接口通过 `If-Match` 头、MCP 工具通过 `expectedVersion` 参数传递版本期望。
2. **`412 Precondition Failed` vs. `409 Conflict` 严格分离**：版本陈旧（`row_version` 不匹配）固定返回 **`412 Precondition Failed`**（提示调用方重新读取最新状态再重试）；业务状态非法跃迁或 `client_submission_id` 幂等冲突固定返回 **`409 Conflict`**。
3. **零信任租户边界**：`app.tenant_id` 与 `app.scoped_party_id` 必须严格从已验签 JWT / 会话凭证推导，**严禁信任客户端透传的 `X-TenantID` 请求头**。

## 六、`product-twin-poc` `.zip` 孪生资产包 → OFBiz 标准表落库映射

独立原型 [product-twin-poc](../drafts/product-twin-poc/README.md) 通过标准化 `.zip` 产品包驱动零硬编码 3D 渲染；迁移至 Phase 1 PostgreSQL-First 生产架构时，替换 `storage.mjs` 的目标映射关系如下（100% 复用 OFBiz 标准表，零自建并行表）：

| PoC `.zip` 包内文件 | 职责 | Phase 1 PostgreSQL（OFBiz 标准表）映射目标 |
| :--- | :--- | :--- |
| `manifest.json` | 包标识、版本、入口声明 | 校验导入幂等性，写入 `products.specs_json.packageManifest` 与 `data_resources` 导入审计元数据 |
| `product.json` | 产品编码、名称、规格属性、多码标识 | `products`（`product_code`、`product_name`、`specs_json`）+ `good_identifications`（`OEM_PART_NO` / `ERP_ITEM_NO`） |
| `model.glb`（及可选预览图/PDF） | WebGL 3D 模型二进制流 | `data_resources`（`resource_scope = 'CATALOG_SHARED'`、`storage_provider = 'PG_BYTEA'`、`content_sha256`）+ `data_resource_blobs`（`STORAGE EXTERNAL`）+ `product_contents`（`product_content_type_id = 'EXPLODED_3D_GLB'`，`is_primary = TRUE`） |
| `viewer-config.json` | 相机预设、爆炸系数、PBR 曝光参数 | `data_resources.viewer_config_json`（随主 GLB `DataResource` 版本化存储） |
| `bom.json` | 爆炸图热点号、Mesh 节点路径、子件配比 | 子件 `products`（按需幂等创建）+ `product_assocs`（`product_assoc_type_id = 'PRODUCT_COMPONENT'`、`callout_code`、`mesh_node_id`、`mesh_binding_json`、`data_resource_id` 指向特定修订版 GLB） |
