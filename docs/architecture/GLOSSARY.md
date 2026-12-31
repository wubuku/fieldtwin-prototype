# FieldTwin 领域词汇表（Ubiquitous Language / Glossary · V6.0）

本文档定义 FieldTwin（多租户工业与油田设备经销资产孪生及自营双向贸易 SaaS 平台）全仓统一的**精准中英文业务与架构术语**，是产品设计、需求文档、领域模型、DDL、规则引擎、Archify 全景图、用户手册与前后端 UI 的**单一事实来源（Single Source of Truth）**。

> **使用与维护原则**：
> 1. 任何首次接触本仓库的读者/开发者遇到陌生术语、缩写或状态码，**先查本表**。
> 2. 全仓所有活文档、代码注释、UI 文案与手册必须严格遵守本表的**唯一中英文映射**，严禁同一概念在不同文档中自说自话或混用近义词。
> 3. 每次新增业务概念、修改枚举值或架构演进时，先更新本词汇表再同步下游文档与代码。

---

## 一、V6.0 统一脱敏演示实体词典（Standard Anonymized Demo Entities）

为便于对外演示（尤其是拜访中国制造工厂与海外渠道伙伴时保护商业隐私），全仓活文档、双端原型、规则样例与用户手册统一采用以下**标准化中性代号**，严禁硬编码真实外部公司或品牌商号：

| 中文唯一标准称呼 | 英文唯一标准称呼 | 上游双盲隔离代号（对原厂可见） | 角色定位说明 |
| :--- | :--- | :--- | :--- |
| **BlueForce**（1 号种子总代租户） | **BlueForce** (Tenant #1 · Master Distributor) | `BlueForce`（唯一签约客户） | 平台默认演示租户（`business_mode = 'MASTER_DISTRIBUTOR'`），居中管两头；**非硬编码平台本身** |
| **示范总代B** | **Demo Master Distributor B** | `Demo Master B` | 第二个总代双盲隔离演示租户，用于验证横向多租户 SaaS 隔离 |
| **示范原厂租户** | **Demo Direct OEM Tenant** | — | 直营主机厂演示租户（`business_mode = 'DIRECT_OEM'`），用于演示解锁原厂直采大客户 |
| **原厂A（整机工厂）** | **OEM Factory A** (`OEM_FACTORY_A`) | `OEM-A`（对下游完全屏蔽） | 上游整机制造厂外部只读视角（`/role/oem-factory`），仅见总代、脱敏编号、打码照与小时数/DTC |
| **原厂B（动力配套）** | **OEM B (Powertrain)** (`COMPONENT_OEM`) | `OEM-B`（对下游完全屏蔽） | 上游核心外购件配套厂（发动机等）外部只读追偿视角（`/role/oem-subrogation`） |
| **原厂C（电机） / 原厂D（电控）** | **OEM C (Alternator)** / **OEM D (Controller)** | `OEM-C` / `OEM-D`（对下游完全屏蔽） | 其他一级核心外购件配套原厂（发电机头、控制器等） |
| **经销商A（租赁）** | **Dealer A (Rentals)** | `DLR-001` | 下游主力区域授权经销商与设备租赁商（仅见总代为供货方） |
| **经销商B（租赁） / 经销商C（服务商）** | **Dealer B (Rentals)** / **Dealer C (Services)** | `DLR-002` / `DLR-003` | 其他下游授权经销商 / 跨商联保维修服务商 |
| **工地-14B / 工地-22N** | **Site-14B** / **Site-22N** | `SITE-014B` / `SITE-022N` | 下游终端井场/施工现场（对上游原厂仅暴露匿名工地编号，彻底屏蔽真实工地名与坐标） |
| **终端大客户X / 终端大客户Y** | **Key Account X** / **Key Account Y** | `SITE-KEY-01` / `SITE-KEY-02` | 大型跨国能源/基建终端客户（总代模式下默认禁用原厂直采） |

---

## 二、多租户经营模式、模块化与 V6.0 核心概念（Multi-Tenancy, Modularity, Telemetry, Isolation & Trade）

| 中文唯一标准术语 | 英文唯一标准术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **租户经营模式** | **Tenant Business Mode** (`tenants.business_mode`) | 定义单个租户的商业拓扑：`MASTER_DISTRIBUTOR`（总代双盲隔离模式，如 BlueForce）、`DIRECT_OEM`（原厂直营模式）、`DEALER_OPERATOR`（独立经销商/租赁商自用模式）。 |
| **主交易主体（自营主体）** | **Principal / Merchant of Record** (`tenants.principal_party_id`) | 当前租户在上下游交易、GPS 账号归属与上游代理转报中的唯一法人主体。系统动态按 `tenant_id` 读取，绝不将 BlueForce 硬编码进平台代码。 |
| **核心 4 件套底座** | **Core-4 Foundation** (`CORE_ASSET_REGISTRY` / `CORE_GPS_TELEMETRY` / `CORE_WARRANTY_CLAIMS` / `CORE_DEALER_PORTAL`) | 平台核心基础能力：设备与序列号台账、GPS 定位与远程监控、质保理赔、经销商门户。 |
| **租户模块权益** | **Tenant Module Entitlement** (`tenant_module_entitlements`) | 租户级可开关扩展模块配置表，控制返利配额（`MOD_REBATE_QUOTA`）、RMA 验真（`MOD_RMA_INSPECTION`）、3D 配件图（`MOD_3D_PARTS_TWIN`）、技师离线端（`MOD_FIELD_MOBILE_OFFLINE`）、ERP 对接（`MOD_ERP_INTEGRATION`）、配套原厂追偿（`MOD_OEM_SUBROGATION`）、交车验收（`MOD_PDI_COMMISSIONING`）与双向贸易前半段（`MOD_TRADE_UPSTREAM`）。 |
| **产品线模块装配模板** | **Product-Line Module Profile** (`product_line_module_profiles`) | 按设备品类自动装配模块与校验规则的模板（如轮胎预设设置 `requires_gps_hours = false`，隐藏小时表与地图，仅保留序列号台账 + 纯日历/里程质保）。 |
| **GPS 遥测核心底座** | **GPS Telemetry Core** (`telematics_devices` / `telematics_snapshots` / `telematics_alarms`) | 升格为核心基础模块，提供设备实时位置/围栏、累计运行小时数（`engine_hours`）与故障码报警（`dtc_code`），支持报警一键转理赔；硬件与账号归属当前租户的 `principal_party_id`。 |
| **小时数来源（遥测优先）** | **Meter Source** (`meter_source`: `GPS_TELEMETRY` / `OCR_PHOTO` / `MANUAL_ENTRY`) | 质保规则引擎的运行小时数输入源：GPS 在线且心跳新鲜时优先采用 `GPS_TELEMETRY` 权威读数；离线或无 GPS 品类无缝回退 `OCR_PHOTO` 或纯日历判定。 |
| **原厂脱敏遥测视图** | **OEM Sanitized Telemetry View** (`v_oem_telemetry_sanitized`) | 数据库列级安全投影视图：面向原厂A/原厂B 彻底剔除 `latitude`、`longitude`、地图位置与真实工地名，仅暴露质保判定必需的 `fixed_asset_id`、`engine_hours`、`online_status` 与 `dtc_code`。 |
| **双盲代理隔离** | **Double-Blind Agency Isolation** | 平台原生总代渠道保护机制：上游制造厂只见总代为唯一客户与匿名编号；下游经销商只见总代为唯一供货方；总代居中管两头，防止上下游跳单。 |
| **对方身份屏蔽策略** | **Counterparty Identity Masking Policy** (`identity_masking_policies`) | 由租户 IT 管理员（P9）按租户与角色配置的 5 项屏蔽策略矩阵：屏蔽下游真名、屏蔽上游工厂、屏蔽上游 GPS 位置（仅透传小时数/DTC）、上行照片强制打码去 EXIF、锁定禁用原厂直采大客户。 |
| **外部假名别名映射** | **Party External Alias** (`party_external_aliases`) | 将内部真实参与方映射为跨单据一致的匿名编码（如 `DLR-001`、`SITE-014B`、`OEM-A`、`OEM-B`），按 `audience_scope`（`UPSTREAM_OEM` / `DOWNSTREAM_DEALER`）单向隔离。 |
| **上游代理转报** | **Upstream Proxy Submission** (`upstream_warranty_submissions`) | 总代审核下游经销商理赔后，以自身（`principal_party_id`）名义、携带脱敏编号与打码证据向上游原厂A/原厂B 提交的独立上游索赔单，与下游赔付金额彻底解耦。 |
| **现场照片打码去 EXIF** | **Media Redaction & EXIF Stripping** (`media_redaction_records`) | 现场照片在上行给原厂前执行的脱敏处理：遮盖工地牌匾/经销商车贴/车牌，并强制剥离 GPS 经纬度 EXIF 元数据（`exif_stripped = TRUE`），原图与打码图双版本落入 PG `BYTEA`。 |
| **自营双向贸易平台（非撮合市场）** | **Principal-Led Two-Way Trade Platform (Non-Marketplace)** | V6.0 Phase D 纵向演进形态：由租户作为自营主交易主体居中承接上下游交易，采用第三人称统一订单模型——双边询报价（`trade_rfqs`）、统一订单（`trade_orders`）、多对多背靠背/拆单/并单/直运关联（`trade_order_links`）、付款节点（`order_payment_milestones`）与海运清关（`ocean_shipments`），清关放行后一键批量生成 `fixed_assets` 序列号台账。 |

---

## 三、核心参与方与组织边界（OFBiz Parties & UserLogins · 16 角色）

| 中文唯一标准术语 | 英文唯一标准术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **业务实体（第三人称参与方）** | **Party** (`parties`) | 业务流程的客观参与者（自然人、法人、部门、团队或自动代理），采用第三人称旁观者视角建模，**不预设“我”是谁**，也不要求参与方必须拥有系统登录账号（`UserLogin`）。 |
| **业务角色 vs 权限集** | **Business `RoleType` (`party_roles`) vs. RBAC `SecurityGroup` (`user_login_security_groups`)** | `RoleType` 描述实体在商业生态中的客观身份（如经销商、租赁商、外协服务商）；`SecurityGroup` 描述系统登录账号的权限边界、价格可见性与审批上限，两者在数据模型中严格分离。 |
| **设备原厂（整机工厂）** | **Host Equipment OEM / OEM Factory** (`OEM_TENANT` / `OEM_FACTORY_A`) | 在原厂直营模式下作为 SaaS 租户运营；在总代双盲模式下作为上游外部只读协同方（`原厂A`，`/role/oem-factory`），仅见总代与脱敏数据。 |
| **核心外购件原厂（配套厂）** | **Tier-1 Component OEM / Pass-Through Vendor** (`COMPONENT_OEM` / `COMPONENT_OEM_SUBROGATION_RO`) | 设备上由第三方原厂独立承保的核心总成供应商（如原厂B 发动机、原厂C 发电机头、原厂D 控制器等）。非 SaaS 租户，在 `parties` 中以 `party_class = 'COMPONENT_OEM'` 建模，仅接收脱敏追偿包，严禁看经销返利与结算价。 |
| **区域经销商 / 设备租赁商** | **Dealer / Rental House** (`Party`, `party_class = 'DEALER'`) | 如经销商A，既面向终端销售设备，也将整机转入自持租赁设备池（`IN_RENTAL_FLEET`）出租。通过会话变量 `app.scoped_party_id` 对应其 `party_id` 执行 PostgreSQL `FORCE RLS` 强隔离。 |
| **销售归属经销商** | **Selling Dealer** (`selling_dealer_party_id`) | 最初售出或归属该台设备业绩与返利计算的经销商 `party_id`。 |
| **当前托管经销商** | **Current Custodian Dealer** (`current_custodian_dealer_party_id`) | 当前实际持有/出租该台设备的经销商（如设备租赁商）`party_id`。 |
| **实际维修经销商** | **Servicing Dealer** (`servicing_dealer_party_id`) | 现场执行维修、提交质保索赔并接收 `CREDIT_MEMO` 的经销商 `party_id`（支持异地跨商联保）。 |
| **终端用户 / 大客户直采** | **End User / House Accounts** (`END_USER` / `END_USER_PORTAL_GUEST`) | 工地施工方或油气作业商，免登录扫码查保/PDI 签收/报修（H5）。大客户直采（`House Accounts`）折算比例与服务分佣仅在 `DIRECT_OEM` 模式下可启用，总代模式下强制锁定禁用。 |
| **外协流动维修技师** | **Subcontractor Field Technician** (`FIELD_SERVICE_TECH` + `is_subcontractor = TRUE`) | 独立承包商性质的井场移动维修技师，使用移动端（`5181`），严格 `NO PRICING`，仅可见被单机派工授权的设备与工单。 |
| **AI 预审与规则引擎主体** | **System Agent** (`SYSTEM_AGENT` / `party_type_id = 'AUTOMATED_AGENT'`) | 无人工登录界面的自动化系统主体，负责非结构化识别与确定性规则试算，所有结果写入不可变审计快照，严禁越权激活协议或放行结算。 |
| **法定税号与安全资质（OFBiz）** | **Party Identification** (`party_identifications`) | 承载加拿大 CRA GST/HST BN、Alberta WCB、COR 安全资质、US EIN 与 DUNS。 |
| **多用途联系机制（OFBiz × FFV）** | **Contact Mech** (`ContactMech` / `PartyContactMech` / `FacilityContactMech`) | 统一承载账单地址、AP 汇款邮箱、RMA 退件仓口与 24×7 井场调度电话/分机号。 |
| **SaaS 平台方运维** | **Platform Ops Admin** (`PLATFORM_OPS`) | 跨租户 SaaS 平台治理角色，与单租户 `TENANT_IT_ADMIN`（`P9`）彻底分离；默认零业务数据读写权限，仅在 30 分钟 TTL 授权工单窗内只读排障。 |

---

## 四、DDD 架构边界与安全底座（Bounded Context, AI Iron Law & RLS）

| 中文唯一标准术语 | 英文唯一标准术语 | 精准定义与边界 |
| :--- | :--- | :--- |
| **同一限界上下文内的六大模块** | **Six Modules inside One Bounded Context** | FieldTwin 整体是**一个**维护统一概念完整性的限界上下文（Bounded Context），内部按职责划分为 6 个核心模块（身份与组织、协议与规则引擎、交易与配额账本、产品/可选 BOM 与资产孪生、质保理赔/覆写与 RMA、财务结算与审计）以及 V6.0 遥测/隔离/贸易增量域。**严禁误称为「六个限界上下文」。** |
| **四方协作铁律** | **Four-Party Collaboration Iron Law** | **Agent** 负责「审核前代做」；**确定性规则引擎**负责「裁决与例外边界」；**人**负责「最终审核签批」；**传统 GUI** 负责「人审与失效兜底」。 |
| **四层语义绑定** | **Four-Layer Semantic Binding** | `3D Mesh ID` ↔ `BOM Part Number` ↔ `质保/免责/穿透规则` ↔ `标准工时 SRT`，低成本机型级 3D 数字孪生的核心工程资产。 |
| **全库 `FORCE RLS` 多租户隔离（100 表 + 1 视图）** | **Full-Database `FORCE RLS` Isolation (100 Tables + 1 View)** | V6.0 合计 **100 张表 + 1 个安全脱敏视图** = 核心 **84 表**（`tenants` + 83 张读写分离 `FORCE RLS` 租户表，统一使用第三人称会话变量 `app.tenant_id` 与 `app.scoped_party_id`，含 `user_login_security_groups` 与 `claim_assocs`，332 条离散策略、12 个守卫触发器、12 表 `row_version`）+ 平台控制面 **2 表**（`platform_support_elevations`、`platform_user_tenant_bindings`）+ V6.0 增量 **14 张全量 `FORCE RLS` 表**（含第三人称 `trade_orders` + `trade_order_links`，统一 `app.tenant_id` 与 `UUID` 复合外键）+ 列级脱敏视图 **`v_oem_telemetry_sanitized`**。 |
| **无价格物理隔离** | **Strict `NO PRICING` Isolation** | 移动端全部 4 角色（`5181`）及桌面端 P4 / P6 / P8 / P9 / P11 / EU 的硬性安全边界，物理构建与视图层彻底剔除进货价、折扣率、阶梯返利与贷项单金额。 |

---

## 五、经销协议、返利与配额（Agreements, Rebates & Quotas）

| 中文唯一标准术语 | 英文唯一标准术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **经销协议主档** | **Agreement** (`agreements`) | 稳定的商业合作主干，年度考核与交易流水均挂在 `agreement_id` 上，数据库强制 `party_id_from <> party_id_to`。 |
| **协议生效版本切片与 SKU 专属净价** | **Agreement Version & Product Appl** (`agreement_versions` × `agreement_product_appls`) | `agreement_versions` 为不可变条款快照（人机权责分离 + `btree_gist` 防重叠）；`agreement_product_appls` 锁定协议级 SKU 净价（`contract_price`）与返利资格（`rebate_eligible`）。 |
| **下单即扣 / 事后返利** | **Off-Invoice / Retroactive Rebate** (`OFF_INVOICE` / `RETROACTIVE_REBATE`) | 阶梯折扣的两种结算时机：开票即减，或平时按原价买、达标后统一开具贷项凭证（`CREDIT_MEMO` / `REBATE_ACCRUAL`）。 |
| **超额累进 / 全额追溯（返利悬崖）** | **Incremental / Cliff Retroactive** (`INCREMENTAL` / `CLIFF_RETROACTIVE`) | 阶梯跨档计算方式：前者分段累进，后者跨过门槛后全年合格净额按新档位追溯补差价（退货跌档亦触发负向追回）。 |
| **统计口径基准日** | **Attainment Basis** (`PO_DATE` / `SHIP_DATE` / `INVOICE_DATE` / `PAID_DATE`) | 决定订单归属哪一考核周期的日期基准。 |
| **宽限期与差额保底** | **Cure Period / Buy-Up** (`CURE_PERIOD` / `BUY_UP_SETTLED`) | 年底未达最低配额时，允许宽限期补单或支付差额保底以保住独家代理权。 |
| **最低备件库存考核** | **Minimum Parts Stock Requirement** (`minimum_parts_stock_amount`) | 独家代理协议附带的常备备件库存底线（如 `$75,000 CAD`），由经销商财务配件主管（`P12`）跟踪。 |

---

## 六、统一产品、序列号资产与质保时钟（Products, Assets & Warranty Clocks）

| 中文唯一标准术语 | 英文唯一标准术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **在管设备池 / 设备台账** | **Managed Asset Fleet / Equipment Registry** (`fixed_assets`) | 拖车式发电机、照明灯塔、无焰加热器、UTV、叉车、工业轮胎等序列号固定资产集合。**严禁将 `Fleet` 译为「车队」。** |
| **自持租赁设备池启保** | **Rental Pool Activation** (`IN_RENTAL_FLEET`) | 经销商/租赁商将设备转入自持租赁设备池当天即视为投入使用并立即锁定 `AssetWarrantyCoverage` 质保时钟。 |
| **统一产品、多维分类树与产品特性** | **Product / ProductCategory / ProductFeature** (`products` × `product_categories` × `product_features`) | `products` 统一承载整机、总成、零件、耗材与服务（**不设「整机/零件」静态枚举**）；`product_features` 承载极寒包、电压配置、CSA/EPA 认证等结构化特性。 |
| **多对多时态产品关联（可选 BOM）** | **Temporal Product Association** (`product_assocs`) | 表达可选的多对多 BOM、替代、迭代与配套服务关系，支持 `mesh_binding_json` 绑定 3D 网格前缀。 |
| **L0 → L3 渐进增强** | **L0–L3 Progressive Enhancement** | `L0`（纯台账，如轮胎）→ `L1`（目录化）→ `L2`（2D 时态 BOM）→ `L3`（原生 Three.js 3D 孪生）。无 3D、无 BOM 亦可 100% 跑通全流程。 |
| **跨系统产品标识** | **Good Identification** (`good_identifications`) | 规范化映射 `ERP_ITEM_NO`、`DEALER_SKU`、`SUPPLIER_PART_NO`、`MANUFACTURER_ID_NO`、`SKU`。 |
| **物理场所、拓扑、货位与备件库存** | **Facility / Lot / InventoryItem / WorkEffort / TimeEntry** | 覆盖总仓 → 流动工程车（`MOBILE_TRUCK_HOME`）调拨、批次召回追溯、周期盘点差异（只追加）、领料单（`item_issuances`）与现场工单实耗工时。 |
| **统一内容与 PG 二进制存储** | **DataResource & PG `BYTEA` Storage** (`data_resources` × `data_resource_blobs`) | Phase 1 **PostgreSQL-First（零 AWS S3）**，按 `CATALOG_SHARED`（≤50 MiB）/ `AGREEMENT_SCOPED` / `CLAIM_SCOPED` / `OEM_INTERNAL`（≤20 MiB）统一托管 3D `.glb`、协议 PDF、现场原图与打码脱敏图。 |
| **双维度在保判定** | **Dual-Dimension Warranty Clock** | 「日历时间 + 运行小时数，先到为准」（如 `24 个月 / 2,000 HRS`）；V6.0 起优先读取 `GPS_TELEMETRY` 权威小时数，轮胎等无电品类可配置为纯日历/里程判定。 |
| **库存宽限期上限** | **Stock Grace Limit** (`stock_grace_limit_months`) | 防止压库无限推迟启保：超过出厂宽限期（如 6 个月）自动强制起算质保时钟。 |
| **穿透质保（配套原厂追偿）** | **Pass-Through Warranty** (`adjudication_status = 'PASS_THROUGH'` / `coverage_scope = 'COMPONENT_OEM'`) | 由核心外购件配套原厂（如原厂B/C/D）承保的部件条款，按**行项目粒度**切分，不阻塞同工单其他直赔行项。 |
| **易损件免责** | **Wear & Tear Exclusion** (`WEAR_AND_TEAR`) | 滤芯、皮带、灯泡、电池等消耗品及缺失例行保养（如 `500h`）导致的故障，确定性规则引擎直接拒赔。 |

---

## 七、理赔核定、覆写、RMA 与财务结算（Claims, Overrides, RMA & Settlement）

| 中文唯一标准术语 | 英文唯一标准术语 / 代码标识 | 精准定义与边界 |
| :--- | :--- | :--- |
| **标准工时表** | **SRT** (`Standard Repair Time`) | 按维修操作标定的核定工时上限，超出部分自动截断以防虚报工时。 |
| **协议人工费率与出车费封顶** | **Approved Labor Rate & Travel Cap** (`approved_labor_rate` / `travel_fee_cap` / `max_round_trip_km`) | 协议固化的质保报销小时费率与偏远井场出车里程补贴上限（如 `400 km`）。 |
| **人工覆写与四眼原则** | **Manual Override & Four-Eyes Principle** (`claim_adjudication_overrides`) | 在确定性基线金额之外记录原因码（如 `-28°C` 极寒锈死）追加或核减金额；超一线授权阈值强制二线总监复核（`second_approved_by <> approved_by`）。 |
| **双向退货与物理物流验真** | **Bidirectional RMA & Shipment Verification** (`return_headers` / `return_items` / `shipments` / `shipment_receipts`) | 覆盖下游旧件返厂（`CUSTOMER_RETURN`）与上游追偿退件（`VENDOR_RETURN`），四态验真（含序列号不符危废隔离仓），逾期或人为损坏触发扣回。 |
| **统一结算凭证与时态汇率** | **Settlement Document & Dated FX** (`settlement_documents` × `uom_conversions_dated`) | 统一承载 `CREDIT_MEMO`（≥0）、`REBATE_ACCRUAL`（≥0）与 `DEBIT_MEMO`（≤0），永久锁定 `fx_rate_snapshot` 消除 USD/CAD 汇差。 |
| **追加式不可变账本** | **Append-Only Ledger (11 Tables)** | 财务流水、规则快照、结算凭证、人工覆写、盘点差异、库存明细、发运/收货/退货/工单/索赔状态流水共 11 表严禁原地 `UPDATE`/`DELETE`（由 `prevent_ledger_mutation()` 强制拦截）。 |
| **离线幂等键与乐观并发锁** | **Offline Idempotency & Optimistic Lock** (`client_submission_id` / `row_version`) | 客户端 UUID 防止弱网重传生重单；12 张可变聚合表携带 `row_version`，`If-Match` 失配返 `412`，业务冲突返 `409`。 |
| **确定性例外与兜底策略** | **Exception & Fallback Policy** (`exception_policies[]` / `fallback_policy`) | 显式声明人工覆写边界与 L0 缺失 BOM/SRT 时的兜底动作，严格 **Fail-Closed**。 |
| **零 LLM 确定性规则引擎与 MCP Server** | **Zero-LLM Rule Engine & Stdio MCP Server** (`src/domain/rule-engine/` / `src/domain/mcp/server.ts`) | 纯 TypeScript 单一事实源引擎（`34/34 npm test`）与 Stdio JSON-RPC 2.0 MCP Server，强制拦截外部 Agent 直激 `ACTIVE` 或直批 `APPROVED`/`SETTLED`。 |

---

## 八、禁用 / 易混淆术语红线对照（Anti-Drift Checklist）

| 应绝对避免（Deprecated / Forbidden） | 必须统一使用（Canonical Standard） | 原因 |
| :--- | :--- | :--- |
| 车队 / 车队台账 / 租赁车队（`Fleet` 直译） | **在管设备池 / 设备台账 / 自持租赁设备池** | 北美设备语境下 `Fleet` 指拖车式移动工业设备群，译为「车队」会误导为运输车辆。 |
| 把 `BlueForce` 当作硬编码平台名 | **BlueForce（1 号种子总代租户）** / 平台名 **FieldTwin** | 平台是多租户 SaaS，BlueForce 只是默认总代租户（`MASTER_DISTRIBUTOR`），代码与文档严禁写死。 |
| 在活文档/界面中出现真实外部公司或品牌商号 | **标准脱敏代号**（`经销商A/B/C`、`原厂A/B/C/D`、`工地-14B/22N`、`终端大客户X/Y`） | 保护商业隐私，确保拜访中国工厂与海外伙伴时可直接演示零脱敏风险。 |
| 撮合市场 / 开放式 B2B 平台（Marketplace） | **自营双向贸易平台（Principal-Led Two-Way Trade Platform, Non-Marketplace）** | 总代作为自营主交易主体居中承接上下游背靠背订单，绝不让上下游直接撮合见面。 |
| 动力件原厂 / 发动机原厂（`ENGINE_OEM`） | **核心外购件原厂（Tier-1 Component OEM / `COMPONENT_OEM`）** | 穿透质保不仅限于发动机，还覆盖发电机头、空压机主机、车桥、控制器等所有核心配套件。 |
| 六大限界上下文（6 Bounded Contexts） | **同一限界上下文内的六大模块** | 严格符合 DDD 定义：FieldTwin 是单一概念完整性的限界上下文。 |
| `credit_memos`（仅正数单表） | **`settlement_documents`**（含 `CREDIT_MEMO` / `DEBIT_MEMO` / `REBATE_ACCRUAL`） | 退货跌档追回与 RMA 扣回需要负向借项单，正数单表无法闭环。 |
| 整单互斥状态 `ROUTED_TO_ENGINE_OEM` | 行项目级 `adjudication_status = 'PASS_THROUGH'` + `pass_through_oem_party_id` | 同工单常混合直赔件与外购件追偿件，单状态会卡死整单。 |
| `equipment_models` + `part_catalogs` 拆表 / 「整机 vs 零件」静态枚举 | 统一 **`products`** + 多对多时态 **`product_assocs`** | 部件在部件原厂处即是成品，静态枚举导致通用件重复建档并阻塞 L0 单品报修。 |
| `OperationalNotification` (`operational_notifications`) | **`CommunicationEvent` (`communication_events`)** | 直接遵循 Apache OFBiz 规范沟通事件实体，不自造并行通知表。 |
| 把业务参与方建模成 `User` 子类 / 混淆 `RoleType` 与 RBAC 权限集 | **第三人称 `Party` + `PartyRole`（业务角色）+ `UserLoginSecurityGroup`（权限集）** | `UserLogin` 仅是软件操作凭证与审计主体，不应进入核心业务参与方抽象；详见 [`45-third-person-party-modeling-principles-and-reflection.md`](./45-third-person-party-modeling-principles-and-reflection.md)。 |
