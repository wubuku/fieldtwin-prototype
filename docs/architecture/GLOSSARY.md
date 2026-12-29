# FieldTwin 领域词汇表（Ubiquitous Language / Glossary）

本文档定义 FieldTwin（北美油田与工地移动设备经销、质保与 3D 资产孪生 SaaS）全仓统一的**精准业务与架构术语**，是产品设计、领域模型、DDL、规则引擎、Archify 全景图与前后端 UI 的单一事实来源（Single Source of Truth）。

> **维护原则**：每次新增业务概念、修改 `security_group_code` / 枚举值或做跨文档重构时，先核对并更新本词汇表，避免「概念漂移」与同义混用。

---

## 一、核心参与方与组织边界（OFBiz Parties & UserLogins）

| 中文规范术语 | 英文规范术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **设备原厂（主机厂）** | **Host Equipment OEM** / `Tenant` (`OEM_TENANT`) | 整机（发电机、灯塔、无焰加热器、拖车空压机等）的设计制造与品牌方，是 SaaS 的核心租户与买单方，使用系统全部六大模块。 |
| **核心外购件原厂（穿透质保供应商）** | **Tier-1 Component OEM / Pass-Through Vendor** / `COMPONENT_OEM` (`COMPONENT_OEM_SUBROGATION_RO`) | 设备上由第三方原厂独立承保的核心总成供应商，包括但不限于柴油发动机（Kubota / Kohler / Perkins / CAT）、交流发电机头（Stamford / Nidec Leroy-Somer）、空压机主机（Air End）、车桥/刹车总成（Dexter）、控制器（Deep Sea / ComAp）。**非 SaaS 租户**，在 `parties` 中以 `party_class = 'COMPONENT_OEM'` 建模，仅接收脱敏后的代位追偿证据包，严禁查看经销返利、独家配额与结算价。 |
| **区域经销商 / 设备租赁商** | **Dealer / Rental House** / `Party` (`party_class = 'DEALER'`) | 如 PowerHaus Equipment Rentals，既面向终端销售设备，也常将整机转入自持租赁设备池（`IN_RENTAL_FLEET`）出租。通过会话变量 `app.dealer_id` 对应其 `party_id` 做 PostgreSQL `FORCE RLS` 强隔离。 |
| **销售归属经销商** | `selling_dealer_party_id` | 最初售出或归属该台设备业绩与返利计算的经销商 `party_id`。 |
| **当前托管经销商** | `current_custodian_dealer_party_id` | 当前实际持有/出租该台设备的经销商（如设备租赁商）`party_id`。 |
| **实际维修经销商** | `servicing_dealer_party_id` | 现场执行维修、提交质保索赔并接收 `CREDIT_MEMO` 的经销商 `party_id`。在异地跨商联保场景中，`servicing_dealer_party_id` 可以不同于 `selling_dealer_party_id`。 |
| **终端用户 / 大客户直采** | **End User / House Accounts** / `END_USER` (`END_USER_PORTAL_GUEST`) | 工地施工方或油气作业商（EPC）；免登录扫码查保/PDI 签收/报修（H5）。其中绕过经销商直接向 OEM 采购的跨国油气巨头称为 `House Accounts`，在经销协议中需显式配置是否折算计入区域代理年度配额（`house_account_attainment_credit_pct`）以及是否给予经销商区域服务分佣（`house_account_commission_pct`，结算来源 `HOUSE_ACCOUNT_COMMISSION`）。 |
| **外协流动维修技师** | `FIELD_SERVICE_TECH` + `is_subcontractor = TRUE` | 独立承包商性质的井场移动维修技师，与经销商自有全职技师同属移动端（`5181`），严格 `NO PRICING`，且仅可见被指派工单。 |
| **AI 预审与规则引擎主体** | `SYSTEM_AGENT`（`party_class = 'SYSTEM_AGENT'` / `party_type_id = 'AUTOMATED_AGENT'`） | 无人工登录界面的自动化系统主体。负责非结构化识别（铭牌/小时表 OCR、协议条款草稿化）与触发确定性规则试算，所有结果写入不可变审计快照。 |
| **法定税号与安全资质（OFBiz）** | `PartyIdentification` (`party_identifications`) | 对齐 OFBiz `PartyIdentification`，承载加拿大 CRA GST/HST BN、Alberta WCB、COR 安全资质、US EIN 与 DUNS。 |
| **多用途联系机制（OFBiz × FFV）** | `ContactMech` / `PartyContactMech` / `FacilityContactMech` | 对齐 OFBiz `ContactMech`（FFV TPCH 单表模式：地址/电话/邮箱/网址）及两类时态用途绑定表，覆盖账单地址、AP 汇款邮箱、RMA 退件仓口与 24×7 井场调度电话及电台/分机号（`extension`）。 |
| **SaaS 平台方运维** | **Platform Ops Admin** / `PLATFORM_OPS` | 跨租户 SaaS 平台治理角色，与单租户 `TENANT_IT_ADMIN`（`P9`）彻底分离；默认零业务数据读写权限，仅在授权支持工单时间窗内排障。 |

---

## 二、DDD 架构边界（Bounded Context vs. Module）

| 中文规范术语 | 英文规范术语 | 精准定义与边界 |
| :--- | :--- | :--- |
| **同一限界上下文内的六大模块** | **Six Modules inside One Bounded Context** | FieldTwin 整体是**一个**维护统一概念完整性的限界上下文（Bounded Context）；其内部按职责划分为 6 个模块：1) 身份与组织边界、2) 协议与规则引擎、3) 交易与配额账本、4) 统一产品、可选 BOM 与资产孪生、5) 质保理赔/覆写与 RMA、6) 财务结算与审计。**不要将其称作「六个限界上下文」。** |
| **四层语义绑定** | **Four-Layer Semantic Binding** | `3D Mesh ID` ↔ `BOM Part Number` ↔ `质保/免责/穿透规则` ↔ `标准工时 SRT`。这是低成本机型级 3D 数字孪生的核心工程资产。 |
| **双轨架构** | **AI Cognitive Layer × Deterministic Engine** | 左轨（AI/LLM）只负责「看懂」非结构化输入；右轨（确定性代码）负责「算准」每一分钱，**严禁 LLM 直接计算返利或赔付金额**。 |
| **全库三层读写分离 `FORCE RLS`** | **Read/Write-Split 3-Tier RLS (81 Tenant Tables)** | V5.4（R35）全库 **81 张租户表**（`tenants` + 81 租户表 = **82 表**）全部强制启用统一会话 GUC（`app.tenant_id` 与 `NULLIF(current_setting('app.dealer_id', true), '')`）的状态机级读写分离 PostgreSQL `FORCE RLS`（共计 `324` 条离散 `SELECT/INSERT/UPDATE/DELETE` 策略，零 `FOR ALL`，严格无环 DAG）：读隔离为 Tier A（13 直控表）+ Tier B（51 父级/作用域过滤表，含 `OEM_INTERNAL` 隔离）+ Tier C（17 共享区域、坐标、目录、分类、特性、批次、维保模板、发号器与汇率表）；写权限拆分为 **52 张 OEM 独占写表** + **23 张经销商/收件方受控可写表**（含 `APPEALED` 仅追加证据/禁改明细行拆分）+ **6 张现场追加表**，辅以 **12 个守卫触发器**（11 只追加账本 + `guard_warranty_claim_dealer_mutation()`）。 |

---

## 三、经销协议、返利与配额（OFBiz Agreements, Rebates & Quotas）

| 中文规范术语 | 英文规范术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **经销协议主档** | `Agreement` (`agreements`) | 稳定的商业合作主干（如 `AGR-CA-2026-PH01`），年度考核与交易流水均挂在主档 `agreement_id` 上，数据库强制 `party_id_from <> party_id_to`。 |
| **协议生效版本切片与 SKU 专属净价** | `AgreementVersion` × `AgreementProductAppl` | `agreement_versions` 为不可变生效条款快照（`drafted_by_user_login_id` 与 `activated_by_user_login_id` 分离人机权责，`btree_gist` 防重叠）；`agreement_product_appls`（OFBiz）锁定协议版本级 SKU 专属协议净价（`contract_price`）与返利资格（`rebate_eligible`）。 |
| **下单即扣 / 事后返利** | `OFF_INVOICE` / `RETROACTIVE_REBATE` | 阶梯折扣的两种结算时机：新订单开票即减，或平时按原价买、达标后统一开具贷项凭证（`CREDIT_MEMO` / `REBATE_ACCRUAL`）。 |
| **超额累进 / 全额追溯** | `INCREMENTAL` / `CLIFF_RETROACTIVE` | 阶梯跨档计算方式：前者分段累进（类似个税），后者跨过门槛后全年合格净额按新档位追溯补差价（返利悬崖）。 |
| **统计口径基准日** | `attainment_basis` (`PO_DATE` / `SHIP_DATE` / `INVOICE_DATE` / `PAID_DATE`) | 决定一笔订单计入哪一考核周期的日期基准。 |
| **宽限期与差额保底** | `CURE_PERIOD` / `BUY_UP_SETTLED` | 年底未达成最低年度采购配额时，允许经销商在宽限期内补单或支付差额保底以维持独家代理权。 |
| **最低备件库存考核** | `minimum_parts_stock_amount` | 独家代理协议中常附带的备件常备库存底线（如样例中的 `$75,000 CAD`），由经销商财务与配件主管（`P12`）跟踪。 |

---

## 四、序列号资产与质保时钟（Assets & Warranty Clocks）

| 中文规范术语 | 英文规范术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **统一产品、多维分类树与产品特性（OFBiz × FFV）** | `Product` × `ProductCategory` × `ProductFeature` × `ProductFeatureAppl` | `products` 统一承载所有整机、总成、零件、耗材与维修服务（**不设「成品/零件」静态枚举**）；`product_categories` × `product_category_members` 实现时态多对多产品分类；`product_features` × `product_feature_appls`（`STANDARD_FEATURE`/`OPTIONAL_FEATURE`/`REQUIRED_FEATURE`/`SELECTABLE_FEATURE`）承载极寒包（`-40°C`）、电压配置（`480V/600V`）、CSA/EPA 认证与防漏液托盘等结构化特性，替代 JSON 文本塞入。 |
| **跨系统产品标识（OFBiz）** | **Good Identification** / `GoodIdentification` (`good_identifications`) | 对齐 Apache OFBiz `GoodIdentification`，以规范化子表替代 `alt_identifiers_json`，支持按 `ERP_ITEM_NO`、`DEALER_SKU`、`SUPPLIER_PART_NO`、`MANUFACTURER_ID_NO`、`SKU` 多对多交叉索引反向检索 `product_id`。 |
| **物理场所、场所拓扑、干系人、货位与安全库存（OFBiz × FFV）** | `Facility` / `FacilityAssoc` / `FacilityParty` / `FacilityLocation` / `ProductFacility` | `facilities` 统一表达仓库/RMA 质检中心/外购件原厂退件口/堆场/车间/井场；`facility_assocs`（FFV `FacilityAssoc`）表达总仓 → 流动工程车归属（`MOBILE_TRUCK_HOME`）与 RMA/井场配属拓扑；`facility_parties` 绑定仓库主管与 `RMA_INSPECTOR` 时态授权；`facility_locations` 管理结构化货位；`product_facilities` 管理仓库×SKU 合同安全库存。 |
| **地理点与资产 GPS 时态历史（OFBiz）** | `GeoPoint` / `FixedAssetGeoPoint` | 对齐 OFBiz `common/GeoPoint` 与 `accounting/FixedAssetGeoPoint`，归一化井场/设施 WGS84 坐标与高程，并记录设备跨井场移动的时态位置轨迹。 |
| **层级地理区域图谱（OFBiz）** | **Geo & GeoAssoc** (`geos` × `geo_assocs`) | 对齐 Apache OFBiz `Geo`/`GeoAssoc`，通过 `COUNTRY` / `PROVINCE` / `STATE` / `OILFIELD_BASIN` / `SALES_TERRITORY` 层级包含关系规范化 `agreement_geographical_appls` 独家代理区域与 `facilities` 物理归属。 |
| **多维产品价格表（OFBiz）** | `ProductPrice` (`product_prices`) | 对齐 OFBiz 6 元业务键价格表（`LIST_PRICE`/`DEALER_NET`/`WARRANTY_REIMB`/`DEFAULT_COST`/`AVERAGE_COST` + `currency_uom_id` + `product_store_group_id` + `from_date`/`thru_date`）；Tier B RLS 数据库内核级屏蔽原厂内部成本列（`DEFAULT_COST`/`AVERAGE_COST`）。 |
| **一级配套供应商目录（OFBiz × FFV）** | `SupplierProduct` (`supplier_products`) | 对齐 OFBiz 5 元业务键供应商目录，管理 Kubota/Kohler/ComAp/Nidec 的供应商零件号（`supplier_product_id`）、主备优先级、提前期、MOQ 与原厂采购/追偿单价（`last_price`）；Tier B RLS 严防上游成本外泄。 |
| **备件批次、库存、周期盘点差异、跨仓调拨、领料单与明细账（OFBiz × FFV）** | `Lot` × `InventoryItem` × `PhysicalInventory` × `InventoryItemVariance` × `InventoryTransfer` × `ItemIssuance` × `InventoryItemDetail` | `lots` 支撑召回追溯；`inventory_items` 记录 QOH/ATP 与库龄；`physical_inventories` × `inventory_item_variances`（第 9 张只追加账本表）记录周期盘点盈亏原因码与调整量；`inventory_transfers` 管理总仓 → 工程车调拨；`item_issuances` 桥接出库与 `fixed_asset_maints`；`inventory_item_details` 不可变库存异动明细账贯通上述全链路。 |
| **设备预防性维保模板与合规注册（OFBiz）** | `ProductMaint` / `FixedAssetRegistration` | `product_maints` 定义 250h/500h/1000h PM 维保模板；`fixed_asset_registrations` 承载 CSA C22.2 电气认证、EPA Tier 4 Final 排放、拖车牌照与 ABSA 燃油容器有效期注册。 |
| **统一内容与 PG 二进制存储（OFBiz）** | `DataResource` × `OtherDataResource` (`data_resources` × `data_resource_blobs`) | 借鉴 Apache OFBiz 统一内容抽象，按 `resource_scope`（`CATALOG_SHARED` ≤ 50 MiB / `AGREEMENT_SCOPED`、`CLAIM_SCOPED` & `OEM_INTERNAL` ≤ 20 MiB；其中 `OEM_INTERNAL` 仅限 OEM 租户读取，隔离原厂 ERP/Excel 导入原件）与 `storage_provider`（`PG_BYTEA` / `EXTERNAL_URI`）统一托管 3D `.glb`、协议 PDF 与现场照片/语音，1:1 冷二进制表 `STORAGE EXTERNAL` 零 S3 依赖。通过 `product_contents`（`ProductContent`）与 `claim_contents`（`CustRequestContent`）挂载业务实体。 |
| **多对多时态产品关联（可选 BOM）** | **Temporal Product Association** / `ProductAssoc` (`product_assocs`) | 通过 `(product_id, product_id_to, product_assoc_type_id, from_date, thru_date)` 表达可选的多对多 BOM、替代、迭代与配套服务关系；同一产品既可作父项也可作子项。BOM 边支持 `uom_code`、`callout_code` 与多 Mesh 前缀绑定 `mesh_binding_json`（兼容单字段 `mesh_node_id`）。 |
| **L0 → L3 渐进增强** | **L0–L3 Progressive Enhancement** | `L0`（无 BOM/无 SRT/无 3D）→ `L1`（目录化）→ `L2`（多对多 BOM）→ `L3`（3D 孪生）。无 3D、无 BOM 亦可 100% 跑通经销、在保、报修与财务结算全流程。 |
| **序列化设备资产与多标识（OFBiz）** | `FixedAsset` × `FixedAssetIdent` × `FixedAssetMeter` | 对齐 OFBiz `accounting/fixedasset` 与 `assetmaint`：主表 `fixed_assets` 支持 `parent_fixed_asset_id` 嵌套序列化总成；`fixed_asset_idents` 规范化多源标识（`SERIAL_NUMBER`/`ENGINE_SERIAL`/`ALTERNATOR_SERIAL`/`VIN`）；`fixed_asset_meters` 统一承载多类表计（`MOTOR_TIME`/`ODOMETER`/`USE_COUNT`/`TACHOMETER`）并保留 `client_submission_id` 离线幂等键。 |
| **设备托管、预防性维保、现场工单派工/状态/计划备件与工时（OFBiz `assetmaint` × FFV）** | `PartyFixedAssetAssignment` × `FixedAssetMaint` × `WorkEffort` × `WorkEffortPartyAssignment`/`Status`/`GoodStandard` × `TimeEntry` | `fixed_asset_maints` 记录 `PDI_COMMISSIONING`/`PREVENTIVE_500H` 等维保日志并通过 `schedule_work_effort_id` 联动 `work_efforts`（`MAINTENANCE`/`FIELD_REPAIR`/`PDI_COMMISSIONING`/`WARRANTY_INSPECTION`，内置 `row_version`）；`time_entries` 记录技师级实耗工时与费率类型（`STANDARD_LABOR`/`COLD_WEATHER_EXTRACTION`/`OVERTIME_FIELD`/`TRAVEL_TIME`），贯通 `item_issuances` 领料与 `warranty_claims` 核赔。 |
| **构建批次与时态切片** | `build_revision` + `ProductAssoc.[from_date, thru_date]` | 替代旧版硬编码 `model_revision`，按设备出厂日期自动切片匹配当时的外购件 BOM 与 SRT。 |
| **双维度在保判定** | **Dual-Dimension Warranty Clock** | 「日历时间」与「运行小时数」先到为准（Whichever Comes First），例如 `24 个月 / 2,000 HRS`。 |
| **库存宽限期上限** | `stock_grace_limit_months` | 防止设备长期压库无限推迟启保：若超出宽限期（如发货后 6 个月），系统自动强制起算质保时钟。 |
| **自持租赁设备池启保** | `IN_RENTAL_FLEET` | 经销商/租赁商将设备转入自持租赁设备池（英文行业术语 Rental Fleet）当天即视为投入使用并立即锁定 `AssetWarrantyCoverage` 质保快照，无需等二次销售。 |
| **穿透质保** | **Pass-Through Warranty** (`coverage_scope = 'COMPONENT_OEM'`) | 由核心外购件原厂直接承保的部件条款；产品目录侧绑定 `products.pass_through_oem_party_id`，理赔时按**行项目粒度**标记 `PASS_THROUGH` 并关联 `claim_line_items.pass_through_oem_party_id`，不卡死整张混合工单。 |
| **易损件免责** | **Wear & Tear Exclusion** (`products.category_tags` / `WEAR_AND_TEAR`) | 滤芯、皮带、灯泡、电池等消耗品及例行保养耗材（在统一 `products` 表中通过轻量 `category_tags` 标记），在确定性规则引擎中直接拒赔。 |

---

## 五、理赔、覆写、RMA 与财务结算（Claims, RMA & Settlement）

| 中文规范术语 | 英文规范术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **标准工时表** | **SRT** (`Standard Repair Time`) | 按维修操作标定的核定工时上限（如更换起动马达 `ST-4420-12V` 标准工时 `1.5h`），用于防虚报工时。 |
| **协议人工费率** | `approved_labor_rate` | 协议约定的质保报销小时费率（通常低于零售 Shop Rate）。 |
| **出车/里程费封顶** | `travel_fee_cap` (`line_type = 'TRAVEL'`) | 偏远井场抢修的路程时间与里程补贴上限，受区域免赔半径与封顶额双重约束。 |
| **人工覆写与四眼原则** | `ClaimAdjudicationOverride` / `Four-Eyes Principle` | 在确定性引擎算出的基线金额（`base_approved_amount`）之外，授权主管记录原因码（如 `-28°C` 极寒锈死螺栓）增加或核减 `override_delta_amount`。超一线阈值（如 `> $250 CAD`）强制二线复核，数据库强约束 `second_approved_by_user_login_id <> approved_by_user_login_id`。 |
| **双向退货、物流发运、验真收货与状态审计（OFBiz Return × Shipment × Receipt）** | `ReturnHeader` × `ReturnItem` × `Shipment` × `ShipmentRouteSegment` × `ShipmentStatus` × `ShipmentReceipt` | 对齐 OFBiz `order/return`、`shipment/shipment` 与 FFV：覆盖经销商旧件返厂（`CUSTOMER_RETURN`）与外购件原厂追偿退件（`VENDOR_RETURN`）；`shipments`（含 `row_version`）× `shipment_items` × `shipment_route_segments`（承运商/追踪号/起止场所）× `shipment_statuses`（第 10 张只追加账本表）完整闭环头程与退回物流，联动 `shipment_receipts`（只追加）与 `return_statuses`（只追加）。 |
| **索赔干系人与状态审计流水（OFBiz）** | `CustRequestParty` × `CustRequestStatus` | 对齐 OFBiz `CustRequestParty` 与 `CustRequestStatus`：`cust_request_parties` 绑定一线核赔员（P1）、二线总监（P10）、外购件原厂（P8）与现场技师（P6）时态分工；`cust_request_statuses` 为 `warranty_claims` 提供只追加状态跃迁审计流水（`DRAFT → ... → SETTLED`），受 `prevent_ledger_mutation()` 保护。 |
| **统一结算凭证与时态汇率（OFBiz）** | `SettlementDocument` × `UomConversionDated` | `settlement_documents` 统一承载 `CREDIT_MEMO`（≥ 0）、`REBATE_ACCRUAL`（≥ 0）与 `DEBIT_MEMO`（≤ 0），引用 `uom_conversions_dated`（OFBiz 时态 FX 汇率表）并永久锁定 `fx_rate_snapshot`，避免跨币种（USD/CAD）对账差额。 |
| **单据发号器（FFV/OFBiz 序列）** | `DocumentNumberGenerator` (`document_number_generators`) | 租户级单据顺序编号生成器，集中生成 `AGREEMENT`、`WARRANTY_CLAIM`、`RETURN_HEADER`、`WORK_EFFORT`、`SHIPMENT`、`CREDIT_MEMO`、`DEBIT_MEMO`、`REBATE_ACCRUAL` 人类可读业务单号，保证多租户并发无冲突。 |
| **追加式不可变账本** | **Append-Only Ledger (11 Tables)** | `sales_transactions`、`rule_evaluation_logs`、`settlement_documents`、`claim_adjudication_overrides`、`inventory_item_variances`、`inventory_item_details`、`return_statuses`、`cust_request_statuses`、`shipment_receipts`、`shipment_statuses` 与 `work_effort_statuses` 共 **11 张财务/库存/盘点/发运/收货/工单状态审计账本表**严禁 `DELETE` 或修改核心字段（由触发器 `prevent_ledger_mutation()` 强制保护）；修正只能通过反向冲销或新增状态记录完成。 |
| **离线同步幂等键** | `client_submission_id` | 移动端离线队列重传时附带的客户端 UUID；在 `warranty_claims`、`fixed_asset_meters`、`fixed_asset_maints`、`claim_contents` 上强制 `UNIQUE (tenant_id, client_submission_id)`，杜绝弱网重试产生重复工单、维保日志或证据。 |
| **乐观并发写契约（FFV）** | `row_version` (`If-Match` / `expectedVersion`) | 12 张可变核心聚合表（含 `work_efforts`、`shipments`、`inventory_transfers`、`erp_sync_outbox`）携带 `row_version` 乐观锁；REST `If-Match` / MCP `expectedVersion` 失配固定返回 `412 Precondition Failed`，业务状态/幂等冲突返回 `409 Conflict`，且租户严格由验签 JWT 推导。 |
| **确定性例外策略与兜底策略（Schema `v1.1.0`）** | `ExceptionPolicy` (`exception_policies[]`) × `FallbackPolicy` (`fallback_policy`) | 显式声明允许人工覆写的全部边界（如 `EX_COLD_WEATHER_EXTRACTION` 需 `≤ -25°C`、`+0.8h`、`≤ $250`、`WEATHER_LOG` + `FAILED_PART_PHOTO` 与 `FIRST_LINE_P1` 签批）以及无 BOM/无 SRT 时的 L0 兜底动作（`APPLY_DEFAULT_CAP_THEN_REVIEW` 或 `ROUTE_TO_HUMAN_REVIEW`）；**Fail-Closed**，未声明例外或门禁不通过一律拒绝并转人工。 |
| **返修风控窗口与经销商申诉** | `ComebackWindow` (`60d / 200h`) × `APPEALED` (`appeal_window_days` / `max_appeal_count`) | 同机同件在 `60 天` 或 `200 小时` 内重复报修自动触发返修复核；拒赔单在 `15 天` 申诉窗口内最多申诉 `1 次`，通过 `guard_warranty_claim_dealer_mutation()` 与拆分 RLS 仅允许补传 `claim_contents` 证据，禁止改写原 `claim_line_items`。 |
| **条款溯源与 AI 运行态审计** | `clause_provenance_json` × `AgentRun` (`agent_runs`) | 记录 AI 提取每条规则的 PDF 页码、条款节号、原文摘录、置信度与人工核验状态（`VERIFIED` / `HUMAN_OVERRIDDEN`）；`agent_runs` 完整留存模型版本、提示词版本、延迟与 HITL 复核人（`reviewed_by_user_login_id` / `reviewed_at`），未核验前阻断 `DRAFT → ACTIVE`。 |
| **上游导入暂存与 ERP 外发队列** | `IntegrationImportBatch` × `IntegrationStagingRow` × `ErpSyncOutbox` | 承接 Excel/CSV/ERP 订单与发票分批导入、行级校验纠错与幂等重提；`erp_sync_outbox` 通过 `UNIQUE (tenant_id, doc_id)` 与 `row_version` 保障结算凭证可靠外发与零差异对账。 |
| **零 LLM 确定性规则引擎与 Stdio MCP Server** | `src/domain/rule-engine/` × `src/domain/mcp/server.ts` (`FORBIDDEN_AGENT_FINAL_STATUSES`) | 纯 TypeScript 零 LLM 单一事实源引擎（支撑双轨返利、Spring Breakup 权重、多原厂穿透匹配、400 km 差旅里程上限、缺失 SRT 分支与例外/申诉门禁）及零依赖 Stdio JSON-RPC 2.0 MCP Server（`npm run mcp:server`），强制拦截外部 Agent 直激 `ACTIVE` 或直批 `APPROVED`/`SETTLED`/`PAID`。 |
| **跨角色沟通与运营告警（OFBiz × FFV）** | `CommunicationEvent` (`communication_events`) | 对齐 OFBiz `CommunicationEvent`（替代原 `operational_notifications`），持久化返利悬崖、30 天宽限期、超阈值覆写升级、RMA 扣回、高库龄备件与 250h/500h 保养逾期告警，支持收件方审计留痕确认。 |
| **无价格隔离原则** | `NO PRICING` | 现场维修技师移动端（端口 `5181`）的硬性安全边界，物理构建中彻底剔除采购价、折扣率、阶梯返利与贷项单金额。 |

---

## 六、已废弃 / 易混淆术语对照（Anti-Drift Checklist）

| 应避免使用（Deprecated / Imprecise） | 请统一改为（Canonical） | 原因 |
| :--- | :--- | :--- |
| 动力件原厂 / 发动机原厂 / `Tier-1 Engine OEM` / `ENGINE_OEM_SUBROGATION_RO` / `coverage_scope = 'ENGINE_OEM'` | **核心外购件原厂（Tier-1 Component OEM / Pass-Through Vendor）** / `COMPONENT_OEM_SUBROGATION_RO` / `coverage_scope = 'COMPONENT_OEM'` | 外购穿透质保不仅限于发动机，还覆盖发电机头、空压机主机、车桥/刹车总成、控制器等任意核心部件原厂。 |
| 六大限界上下文（6 Bounded Contexts） | **同一限界上下文内的六大模块** | 符合 DDD 严格定义：FieldTwin 是单一概念完整性的限界上下文，内部按职责分为六个模块。 |
| `credit_memos`（仅正数） | **`settlement_documents`**（含 `CREDIT_MEMO` / `DEBIT_MEMO` / `REBATE_ACCRUAL`） | 退货跌档追回与 RMA 扣回需要负向借项单，正数单表无法闭环。 |
| 整单互斥状态 `ROUTED_TO_ENGINE_OEM` | 行项目级 `adjudication_status = 'PASS_THROUGH'` + `pass_through_oem_party_id` | 同一张工单常混合主机厂直赔件与外购件原厂追偿件，单状态会卡死整单。 |
| 单一经销商归属字段（资产/理赔共用） | `selling_dealer_party_id` / `current_custodian_dealer_party_id` / `servicing_dealer_party_id` | 支撑 PowerHaus 租赁托管与异地跨商联保结算。 |
| `equipment_models` + `part_catalogs` 拆表 / 「成品 vs 零件」静态枚举 | 统一 **`products`** + 多对多时态 **`product_assocs`** | 部件在部件原厂处即是成品；拆表与静态角色枚举导致通用件重复建档且阻塞无 BOM 单品报修。 |
| `OperationalNotification` (`operational_notifications`) | **`CommunicationEvent` (`communication_events`)** | V4.6 起直接采用 Apache OFBiz 规范沟通事件实体，不自造并行通知表。 |
| 车队 / 车队台账 / 租赁车队（英文 `Fleet` 生硬直译） | **在管设备 / 设备台账 / 自持租赁设备池** | 北美设备租赁语境下 `Fleet` 指拖车式发电机、灯塔、加热器等可移动设备群，中文直译「车队」易被误解为运输车辆。 |
