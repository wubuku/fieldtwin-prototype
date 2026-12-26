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
| **SaaS 平台方运维** | **Platform Ops Admin** / `PLATFORM_OPS` | 跨租户 SaaS 平台治理角色，与单租户 `TENANT_IT_ADMIN`（`P9`）彻底分离；默认零业务数据读写权限，仅在授权支持工单时间窗内排障。 |

---

## 二、DDD 架构边界（Bounded Context vs. Module）

| 中文规范术语 | 英文规范术语 | 精准定义与边界 |
| :--- | :--- | :--- |
| **同一限界上下文内的六大模块** | **Six Modules inside One Bounded Context** | FieldTwin 整体是**一个**维护统一概念完整性的限界上下文（Bounded Context）；其内部按职责划分为 6 个模块：1) 身份与组织边界、2) 协议与规则引擎、3) 交易与配额账本、4) 统一产品、可选 BOM 与资产孪生、5) 质保理赔/覆写与 RMA、6) 财务结算与审计。**不要将其称作「六个限界上下文」。** |
| **四层语义绑定** | **Four-Layer Semantic Binding** | `3D Mesh ID` ↔ `BOM Part Number` ↔ `质保/免责/穿透规则` ↔ `标准工时 SRT`。这是低成本机型级 3D 数字孪生的核心工程资产。 |
| **双轨架构** | **AI Cognitive Layer × Deterministic Engine** | 左轨（AI/LLM）只负责「看懂」非结构化输入；右轨（确定性代码）负责「算准」每一分钱，**严禁 LLM 直接计算返利或赔付金额**。 |
| **全库三层读写分离 `FORCE RLS`** | **Read/Write-Split 3-Tier RLS (41 Tables)** | V4.7（R25）全库 41 张租户表（`tenants` + 41 租户表 = 50 表）全部强制启用状态机级读写分离 PostgreSQL `FORCE RLS`（深度 3→0 严格无环 DAG）：读隔离为 Tier A（11 经销商/收件方直控表，含 `parties`、`inventory_items`、`fixed_asset_maints` 与 `communication_events`）+ Tier B（18 父级关联子表，新增 `fixed_asset_geo_points`）+ Tier C（12 共享区域、坐标、目录、维保模板、发号器与汇率表，新增 `geo_points` 与 `product_maints`）；写权限拆分为 **29 张 OEM 独占写表**（含 `product_maints`）+ **9 张经销商/收件方受控可写表**（`fixed_asset_maints` 维修商增改/OEM 独占删、`communication_events` 收件方仅可在 `COM_ENTERED/COM_IN_PROGRESS/COM_COMPLETE` 更新、增删 OEM 独占）+ **3 张现场追加表**（`fixed_asset_meters`、`geo_points`、`fixed_asset_geo_points`）。 |

---

## 三、经销协议、返利与配额（OFBiz Agreements, Rebates & Quotas）

| 中文规范术语 | 英文规范术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **经销协议主档** | `Agreement` (`agreements`) | 稳定的商业合作主干（如 `AGR-CA-2026-PH01`），年度考核与交易流水均挂在主档 `agreement_id` 上，数据库强制 `party_id_from <> party_id_to`。 |
| **协议生效版本切片** | `AgreementVersion` (`agreement_versions`) | 不可变的生效条款快照（含 `effective_from`、`effective_to`、`compiled_rule_json`）；通过 `drafted_by_user_login_id`（AI 草稿或人工起草）与 `activated_by_user_login_id`（强制人类审批激活，`CHECK` 约束）分离人机权责，并用 `btree_gist` 保证同一协议任意日期最多只有一个 `ACTIVE` 版本。 |
| **下单即扣 / 事后返利** | `OFF_INVOICE` / `RETROACTIVE_REBATE` | 阶梯折扣的两种结算时机：新订单开票即减，或平时按原价买、达标后统一开具贷项凭证（`CREDIT_MEMO` / `REBATE_ACCRUAL`）。 |
| **超额累进 / 全额追溯** | `INCREMENTAL` / `CLIFF_RETROACTIVE` | 阶梯跨档计算方式：前者分段累进（类似个税），后者跨过门槛后全年合格净额按新档位追溯补差价（返利悬崖）。 |
| **统计口径基准日** | `attainment_basis` (`PO_DATE` / `SHIP_DATE` / `INVOICE_DATE` / `PAID_DATE`) | 决定一笔订单计入哪一考核周期的日期基准。 |
| **宽限期与差额保底** | `CURE_PERIOD` / `BUY_UP_SETTLED` | 年底未达成最低年度采购配额时，允许经销商在宽限期内补单或支付差额保底以维持独家代理权。 |
| **最低备件库存考核** | `minimum_parts_stock_amount` | 独家代理协议中常附带的备件常备库存底线（如样例中的 `$75,000 CAD`），由经销商财务与配件主管（`P12`）跟踪。 |

---

## 四、序列号资产与质保时钟（Assets & Warranty Clocks）

| 中文规范术语 | 英文规范术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **统一产品实体** | **Unified Product** / `Product` (`products`) | 统一承载所有整机、总成、零件、耗材与维修服务；借鉴 FFVT/OFBiz 范式，**不设「成品/零件」静态角色枚举**，`product_type` 仅区分物理/服务本质形态（`GOOD` / `SERVICE`），分类使用轻量 `category_tags TEXT[]`，工程参数存 `specs_json`。 |
| **跨系统产品标识（OFBiz）** | **Good Identification** / `GoodIdentification` (`good_identifications`) | 对齐 Apache OFBiz `GoodIdentification`，以规范化子表替代 `alt_identifiers_json`，支持按 `ERP_ITEM_NO`、`DEALER_SKU`、`SUPPLIER_PART_NO`、`MANUFACTURER_ID_NO`、`SKU` 多对多交叉索引反向检索 `product_id`。 |
| **物理场所与地理坐标（OFBiz）** | **Facility** (`facilities`) | 对齐 Apache OFBiz `Facility` 并折叠 WGS84 坐标（`latitude`/`longitude`/`elevation_m`），统一表达 OEM 仓库/RMA 质检中心（`OEM_WAREHOUSE` / `RMA_INSPECTION_CENTER`）、外购件原厂退件口（`COMPONENT_OEM_RETURN_DOCK`）、经销商堆场/维修车间（`DEALER_YARD` / `SERVICE_SHOP`）与井场工地（`OILFIELD_PAD`），外键引用 `geos` 并供 `fixed_assets.current_facility_id`、`inventory_items.facility_id` 与 `return_headers.destination_facility_id` 强外键引用。 |
| **层级地理区域图谱（OFBiz）** | **Geo & GeoAssoc** (`geos` × `geo_assocs`) | 对齐 Apache OFBiz `Geo`/`GeoAssoc`，通过 `COUNTRY` / `PROVINCE` / `STATE` / `OILFIELD_BASIN` / `SALES_TERRITORY` 层级包含关系规范化 `agreement_geographical_appls` 独家代理区域与 `facilities` 物理归属。 |
| **经销商备件库存项（OFBiz）** | **InventoryItem** (`inventory_items`) | 对齐 Apache OFBiz `InventoryItem`，以 `NON_SERIAL_INV_ITEM` 记录经销商在指定 `Facility` 的在手量（QOH）、可承诺量（ATP）、单位成本与入库日期，直接支撑 `P12` `$75K` 最低备件库存考核与库龄监控。 |
| **统一内容与 PG 二进制存储（OFBiz）** | `DataResource` × `OtherDataResource` (`data_resources` × `data_resource_blobs`) | 借鉴 Apache OFBiz 统一内容抽象，按 `resource_scope`（`CATALOG_SHARED` ≤ 50 MiB / `AGREEMENT_SCOPED` & `CLAIM_SCOPED` ≤ 20 MiB）与 `storage_provider`（`PG_BYTEA` / `EXTERNAL_URI`）统一托管 3D `.glb`、协议 PDF 与现场照片/语音，1:1 冷二进制表 `STORAGE EXTERNAL` 零 S3 依赖。通过 `product_contents`（`ProductContent`）与 `claim_contents`（`CustRequestContent`）挂载业务实体。 |
| **多对多时态产品关联（可选 BOM）** | **Temporal Product Association** / `ProductAssoc` (`product_assocs`) | 通过 `(product_id, product_id_to, product_assoc_type_id, from_date, thru_date)` 表达可选的多对多 BOM、替代、迭代与配套服务关系；同一产品既可作父项也可作子项。BOM 边支持 `uom_code`、`callout_code` 与多 Mesh 前缀绑定 `mesh_binding_json`（兼容单字段 `mesh_node_id`）。 |
| **L0 → L3 渐进增强** | **L0–L3 Progressive Enhancement** | `L0`（无 BOM/无 SRT/无 3D）→ `L1`（目录化）→ `L2`（多对多 BOM）→ `L3`（3D 孪生）。无 3D、无 BOM 亦可 100% 跑通经销、在保、报修与财务结算全流程。 |
| **序列化设备资产与多标识（OFBiz）** | `FixedAsset` × `FixedAssetIdent` × `FixedAssetMeter` | 对齐 OFBiz `accounting/fixedasset` 与 `assetmaint`：主表 `fixed_assets` 支持 `parent_fixed_asset_id` 嵌套序列化总成；`fixed_asset_idents` 规范化多源标识（`SERIAL_NUMBER`/`ENGINE_SERIAL`/`ALTERNATOR_SERIAL`/`VIN`）；`fixed_asset_meters` 统一承载多类表计（`MOTOR_TIME`/`ODOMETER`/`USE_COUNT`/`TACHOMETER`）并保留 `client_submission_id` 离线幂等键。 |
| **设备预防性维保与 PDI 日志（OFBiz）** | `FixedAssetMaint` (`fixed_asset_maints`) | 对齐 OFBiz `accounting-entitymodel.xml` `FixedAssetMaint`，记录每台序列化设备的 `PDI_COMMISSIONING`、`PREVENTIVE_500H`、`PREVENTIVE_1000H`、`UNSCHEDULED_REPAIR` 与 `RECALL_CAMPAIGN`，复用 `interval_meter_type_id`（`MOTOR_TIME`）与 PG 证据表，为确定性规则引擎提供 `>500h` 维保核验真源。 |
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
| **双向退货与旧件验真（OFBiz Return × QaInspection）** | `ReturnHeader` × `ReturnItem` (`CUSTOMER_RETURN` / `VENDOR_RETURN`) | 对齐 OFBiz `order/return` 与 FFV `QaInspection`：以统一双向单头+明细覆盖经销商旧件返厂（`CUSTOMER_RETURN`）与外购件原厂追偿退件（`VENDOR_RETURN`）；仓库质检员（`P11`）在 `return_items` 记录验真状态（含实验室复检挂起 `INSPECTION_ON_HOLD` 及终态 `VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`），仅异常终态触发 `DEBIT_MEMO` 扣回。 |
| **统一结算凭证与时态汇率（OFBiz）** | `SettlementDocument` × `UomConversionDated` | `settlement_documents` 统一承载 `CREDIT_MEMO`（≥ 0）、`REBATE_ACCRUAL`（≥ 0）与 `DEBIT_MEMO`（≤ 0），引用 `uom_conversions_dated`（OFBiz 时态 FX 汇率表）并永久锁定 `fx_rate_snapshot`，避免跨币种（USD/CAD）对账差额。 |
| **单据发号器（FFV/OFBiz 序列）** | `DocumentNumberGenerator` (`document_number_generators`) | 租户级单据顺序编号生成器，集中生成 `AGREEMENT`、`WARRANTY_CLAIM`、`RETURN_HEADER`、`CREDIT_MEMO`、`DEBIT_MEMO`、`REBATE_ACCRUAL` 人类可读业务单号，保证多租户并发无冲突。 |
| **追加式不可变账本** | **Append-Only Ledger** | `sales_transactions`、`rule_evaluation_logs`、`settlement_documents`、`claim_adjudication_overrides` 共 4 张财务/审计账本表严禁 `DELETE` 或修改核心金额字段（由触发器 `prevent_ledger_mutation()` 强制保护）；修正只能通过反向冲销记录完成。 |
| **离线同步幂等键** | `client_submission_id` | 移动端离线队列重传时附带的客户端 UUID；在 `warranty_claims`、`fixed_asset_meters`、`fixed_asset_maints`、`claim_contents` 上强制 `UNIQUE (tenant_id, client_submission_id)`，杜绝弱网重试产生重复工单、维保日志或证据。 |
| **乐观并发写契约（FFV）** | `row_version` (`If-Match` / `expectedVersion`) | 8 张可变核心聚合表携带 `row_version` 乐观锁；REST `If-Match` / MCP `expectedVersion` 失配固定返回 `412 Precondition Failed`，业务状态/幂等冲突返回 `409 Conflict`，且租户严格由验签 JWT 推导。 |
| **跨角色运营告警（FFV）** | `OperationalNotification` (`operational_notifications`) | 对齐 FFV `BffNotifications`，持久化返利悬崖、30 天宽限期、超阈值覆写升级、RMA 扣回、高库龄备件与 500h 保养逾期告警，支持收件方审计留痕确认。 |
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
| 车队 / 车队台账 / 租赁车队（英文 `Fleet` 生硬直译） | **在管设备 / 设备台账 / 自持租赁设备池** | 北美设备租赁语境下 `Fleet` 指拖车式发电机、灯塔、加热器等可移动设备群，中文直译「车队」易被误解为运输车辆。 |

- **InventoryItemDetail (`inventory_item_details`)**：OFBiz `InventoryItemDetail` × FFV 不可变库存异动明细账（`prevent_ledger_mutation` 触发器保护），审计 P12 备件储备契约与保修领料/RMA 入库。
- **PartyIdentification (`party_identifications`)**：OFBiz `PartyIdentification`，承载加拿大 CRA GST/HST BN、Alberta WCB、COR 安全资质、US EIN 与 DUNS。
- **FixedAssetRegistration (`fixed_asset_registrations`)**：OFBiz `FixedAssetRegistration`，承载油田移动设备的 CSA C22.2 电气认证、EPA Tier 4 Final 排放、拖车牌照与 ABSA 燃油容器有效期注册。
