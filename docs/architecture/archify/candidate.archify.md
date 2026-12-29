# FieldTwin 系统全景：从现场设备到财务结算的 Big Picture {#fieldtwin-big-picture}

FieldTwin 以**统一 `Product` × 可选多对多 BOM/3D 孪生 × 可执行合同规则引擎**为内核，把北美油田设备报修直接变成可审计的财务贷项单。

- 三层主体架构（11 登录角色、3 外部/系统主体、平台运维）共享同一设备台账，打通原厂与经销商。[](source:reflection)
- L0→L3 渐进增强：无 3D 甚至无 BOM/无 SRT 的产品依然 100% 跑通签约、在保、报修、兜底核赔与结算；有 3D 时按产品建一次复用全量设备。[](source:r15plan)
- 协议条款编译为确定性 JSON 规则（含 `fallback_policy`），自动试算双维质保、SRT 工时上限与阶梯返利。[](source:schema)
- AI 读懂合同与现场证据，确定性引擎算准每一分钱，人工覆写与 `CustRequestStatus`/`ReturnStatus`/`ShipmentStatus`/`ShipmentReceipt`/`InventoryItemVariance` 留存不可变审计快照，兼顾合规与灵活。[](source:r31plan)

@answer scope="北美油田与工地移动设备经销 SaaS · MVP 到 V5.4 蓝图"
@meta locale=zh-CN style=swiss
@source proposal title="FieldTwin 行业调研与产品立项提案" path=docs/architecture/01-domain-knowledge-and-product-proposal.md
@source mvpmodel title="Phase 1 MVP V5.4 领域模型" path=docs/architecture/02-phase1-mvp-domain-model.md
@source schema title="经销协议可执行规则 JSON Schema v1.1.0" path=docs/architecture/03-rule-engine-agreement-schema.json
@source reflection title="PM 与架构师双视角用户角色及领域模型反思" path=docs/architecture/05-user-personas-and-domain-model-reflection.md
@source r15plan title="R15 统一 Product 与无 3D/无 BOM 全链路降级规划" path=docs/architecture/20-product-bom-decoupling-plan-r15.md
@source r17plan title="R17 真实 3D 爆炸图与 PostgreSQL 原生存储演进" path=docs/architecture/22-3d-twin-pg-storage-and-ui-polish-r17.md
@source r19plan title="R19 全链路架构与 UI 统一化打磨（V3.2 24/24 RLS）" path=docs/architecture/23-architecture-and-ui-polish-r19.md
@source r20plan title="R20 Apache OFBiz 全面对齐与 V4.0 领域模型（30/30 RLS）" path=docs/architecture/24-ofbiz-domain-alignment-and-ui-polish-r20.md
@source r21plan title="R21 状态机级 RLS 安全加固与全栈打磨（V4.1）" path=docs/architecture/25-architecture-and-ui-polish-r21.md
@source r22plan title="R22 FFV/OFBiz 考古与 V4.2 领域模型及原型打磨（33/33 RLS）" path=docs/architecture/26-ffv-ofbiz-archaeology-and-polish-r22.md
@source r23plan title="R23 FFV 深度考古与 V4.3 Geo/InventoryItem/Agent API 闭环（36/36 RLS）" path=docs/architecture/27-ffv-deep-archaeology-and-polish-r23.md
@source r24plan title="R24 OFBiz × FFV 深度考古（V4.4 FixedAssetMaint / 乐观锁写契约，38/38 RLS）" path=docs/architecture/28-ffv-archaeology-v44-and-ui-polish-r24.md
@source r25plan title="R25 OFBiz × FFV 深度考古（V4.5 GeoPoint / ProductMaint / FixedAssetGeoPoint / CommunicationEvent）" path=docs/architecture/29-ofbiz-ffv-archaeology-v45-and-ui-polish-r25.md
@source r26plan title="R26 OFBiz × FFV 深度考古（V4.6 InventoryItemDetail / PartyIdentification / FixedAssetRegistration）" path=docs/architecture/30-ofbiz-ffv-archaeology-v46-and-ui-polish-r26.md
@source r27plan title="R27 OFBiz × FFV 深度考古（V4.7 ContactMech / FacilityLocation / ProductFacility / ReturnStatus，50 表 49/49 RLS）" path=docs/architecture/31-ofbiz-ffv-archaeology-v47-and-ui-polish-r27.md
@source r28plan title="R28 OFBiz × FFV 规范收口（V4.8 ProductPrice / SupplierProduct / FacilityContactMech / ItemIssuance / CustRequestStatus，55 表 54/54 RLS）" path=docs/architecture/32-ofbiz-ffv-archaeology-v48-and-ui-polish-r28.md
@source r29plan title="R29 OFBiz × FFV 深度规范收口（V4.9 Lot / FacilityParty / InventoryTransfer / CustRequestParty / ShipmentReceipt，60 表 59/59 RLS）" path=docs/architecture/33-ofbiz-plugins-ffv-deep-archaeology-v49-and-ui-polish-r29.md
@source r30plan title="R30 OFBiz × FFV 深度规范收口（V5.0 AgreementProductAppl / ProductCategory / FacilityAssoc / PhysicalInventory × InventoryItemVariance，66 表 65/65 RLS）" path=docs/architecture/34-ofbiz-ffv-archaeology-v50-and-ui-polish-r30.md
@source r31plan title="R31 OFBiz × FFV 深度规范收口（V5.1 ProductFeature / WorkEffort × TimeEntry / Shipment × RouteSegment × ShipmentStatus，74 表 73/73 RLS）" path=docs/architecture/35-ofbiz-ffv-archaeology-v51-and-ui-polish-r31.md
@source r32plan title="R32 OFBiz × assetmaint × FFV 深度规范收口（V5.2 78 表）" path=docs/architecture/36-ofbiz-ffv-archaeology-v52-and-ui-polish-r32.md
@source r33gap title="R33 空杯架构评审：Agent 与确定性规则铁律及三大真实缺口" path=docs/architecture/37-first-principles-gap-analysis-and-remediation.md
@source r34plan title="R34 / V5.3 增量补齐（82 表 81/81 RLS / Schema v1.1.0 / APPEALED）" path=docs/architecture/38-r33-remediation-v53-and-ui-polish-r34.md
@source r35plan title="R35 / V5.4 空杯深度加固（12 守卫触发器 / OEM_INTERNAL / 全链路交互）" path=docs/architecture/39-r35-empty-cup-deep-audit-and-remediation.md
@source r38plan title="R38 架构文档收口、Archify V5.4 实编同步与双端 UI/SSOT 精修" path=docs/architecture/40-r38-architecture-archify-and-ui-polish.md
@source r39plan title="R39 架构反思、确定性引擎精修、Archify 同步与 UI/文档收口" path=docs/architecture/41-r39-architecture-archify-and-ui-polish.md
@source r40plan title="R40 空杯架构反思、领域模型/ER/Archify 同步与双端 UI 精修" path=docs/architecture/42-r40-architecture-archify-and-ui-polish.md

## 产品经理视角：按组织与三层边界划分用户 {#pm-personas}

系统按「组织/公司」归口业务主体，并叠加 L1 登录、L2 外部/系统、L3 平台运维三层边界，完整保留每类角色的核心诉求。[](source:reflection)

| 角色（编号） | 所属组织 / 公司 | 核心诉求 | 层级 · 主用端 | 关键约束 |
| --- | --- | --- | --- | --- |
| **P1 · 质保理赔经理** | 设备原厂（OEM） | 核验故障证据，一线审批覆写 | L1 登录 · OEM 后台 | 特批上限 `≤ $250 CAD` {caution:审计强约束} |
| **P10 · 售后总监** | 设备原厂（OEM） | 超阈值二线复核与争议仲裁 | L1 登录 · OEM 后台 | 四眼原则 `P10 <> P1` |
| **P2 · 渠道销售总监** | 设备原厂（OEM） | 协议版本、配额与宽限期管理 | L1 登录 · OEM 后台 | SoD：销售与法务审批分离 |
| **P3 · 财务应收专员** | 设备原厂（OEM） | 对账贷项单、借项单与返利计提 | L1 登录 · OEM 后台 | 严禁篡改流水 {good:Append-only} |
| **P4 · 工程与 BOM 管理员** | 设备原厂（OEM） | 维护统一 `Product`、`ProductCategory` 分类树、`ProductFeature` 特性规格、时态 `ProductAssoc`、`SupplierProduct`、3D 与 SRT | L1 登录 · OEM 后台 | L0→L3 渐进增强，零价格泄露 |
| **P11 · RMA 质检员** | 设备原厂（OEM） | 旧件 `Shipment`/`RouteSegment` 物流签收、`ShipmentReceipt` 收货入库与 `FacilityParty` 授权留痕 | L1 登录 · OEM 后台 | 四态验真，无权直改或查看金额 |
| **P9 · 租户系统管理员** | 设备原厂（OEM） | 单租户 SSO、RBAC 与 ERP 连接器 | L1 登录 · 管理控制台 | 严格限于单一 `tenant_id` |
| **P5 · 经销商服务经理** | 经销商（PowerHaus） | 提交索赔、RMA、`WorkEffort` 现场工单与工时申诉 | L1 登录 · 经销商门户 | 按经销商 `party_id` RLS 隔离 |
| **P6 · 现场维修技师** | 经销商 / 外协维修方 | 井场离线拍照、扫铭牌、小时表、`WorkEffort × TimeEntry` 工时与工程车领料 | L1 登录 · 移动端 `5181` | `NO PRICING` + `is_subcontractor` {good:离线优先} |
| **P7 · 经销商老板/采购** | 经销商（PowerHaus） | 年度配额进度、`AgreementProductAppl` 协议净价与返利悬崖测算 | L1 登录 · 经销商门户 | 盲于其他代理折扣率 |
| **P12 · 财务与配件主管** | 经销商（PowerHaus） | 贷项单对账、`$75K` 备件达标、`PhysicalInventory` 盘点差异与 `InventoryTransfer` 调拨 | L1 登录 · 经销商门户 | 分离报修与财务对账，屏蔽原厂成本 |
| **P8 · 核心外购件原厂对接方** | 核心外购件原厂（Kubota / Kohler / ComAp 等） | 接收核心件穿透追偿证据包与 `SupplierProduct` SKU 映射 | L2 外部 · 导出包/只读 | 早期免登录，仅只读授权 |
| **EU · 工地施工方** | 终端用户 / 大客户 | PDI 启保签收、扫码查保与报修 | L2 外部 · 免登录 H5 | 关联 `House Accounts` 配额与分佣 |
| **AGT · AI 预审与规则主体** | 自动化系统主体 | OCR 提取、条款草稿化与规则试算 | L2 系统 · 异步流水线 | `SYSTEM_AGENT` 留痕 + `row_version` 乐观锁 |
| **OPS · SaaS 平台运维** | SaaS 平台方（FieldTwin） | 跨租户开通、监控与工单支持 | L3 平台 · 平台控制台 | 独立于 P9，零默认业务数据权 |

@callout level=note title="双端门户隔离 & 设备原厂 vs. 核心外购件原厂"
| 设备原厂（OEM）是 SaaS 租户，使用全部六大模块；核心外购件原厂（Kubota / Kohler / ComAp 等）是外部协作方，只接收脱敏追偿包，不看返利与结算价。桌面端（`5179`）与离线移动端（`5181`，`NO PRICING`）物理隔离，且 `ProductPrice` 在数据库 RLS 层物理屏蔽原厂内部制造标准成本。 |

## 系统全景：四层语义绑定如何打通物理设备与财务账本？ {#system-big-picture}

FieldTwin 将物理部件、序列号台账、合同规则与财务凭证串成一条可验证链路。[](source:proposal)

@architecture id=fieldtwin-arch title="FieldTwin 系统架构与四层语义绑定"
| field_app | 现场移动端 (5181) | frontend |
| dealer_web | 经销商门户 (5179) | frontend |
| oem_web | OEM 管理后台 (5179) | frontend |
| twin_svc | 3D BOM 资产服务 | backend |
| rule_svc | 合同规则引擎 | backend |
| claim_svc | 理赔与 RMA 服务 | backend |
| settle_svc | 结算与返利账本 | backend |
| pg_rls | PostgreSQL RLS | database |
| erp_ext | 外部 ERP 与税务 | external |
| field_app > twin_svc | 扫码定位部件 |
| dealer_web > claim_svc | 提交索赔 |
| oem_web > rule_svc | 发布协议 |
| oem_web > claim_svc | 审批覆写 |
| twin_svc > claim_svc | 校验在保 |
| rule_svc > claim_svc | 算 SRT 上限 | emphasis |
| claim_svc > settle_svc | 签发贷项单 | emphasis |
| rule_svc > settle_svc | 算阶梯返利 |
| twin_svc > pg_rls | 序列号台账 |
| settle_svc > pg_rls | 追加式流水 |
| settle_svc > erp_ext | 同步凭证 | dashed |

@steps id=four-layer-steps
| l1 | 3D BOM 资产服务 | 第一层：L3 点选 3D 热点、L2 选 BOM 列表、L0 直接针对 `Product` 整机/自由录入配件报修，并支持工程车 `ItemIssuance` 领料与 `WorkEffort` 工单挂接，全链路不阻塞。 | fieldtwin-arch | twin_svc |
| l2 | 理赔与 RMA 服务 | 第二层：锁定序列号设备，校验月数与工时双维度质保快照，并落盘 `CustRequestStatus` 与 `ShipmentStatus` 不可变状态流水。 | fieldtwin-arch | claim_svc |
| l3 | 合同规则引擎 | 第三层：按生效协议版本与 `ProductPrice (DEALER_NET)` 时态定价执行 JSON 规则（无 BOM/SRT 走 `fallback_policy`），算出标准赔付上限。 | fieldtwin-arch | rule_svc |
| l4 | 结算与返利账本 | 第四层：冻结人工覆写与规则快照，生成 `CM-2026-4418` 并同步 ERP。 | fieldtwin-arch | settle_svc |

## 架构师视角：同一限界上下文内如何划分六大核心模块？ {#conceptual-domain-model}

FieldTwin 作为单个限界上下文维护统一的概念完整性；内部按职责拆为六个核心模块 + AI/集成平台层（**82 张表 = `tenants` + 81 张租户表**），用 12 个守卫触发器（11 只追加账本 + `guard_warranty_claim_dealer_mutation()`）、12 张 `row_version` 乐观锁表与 81/81 读写分离无环 `FORCE RLS` 保证财务与多租户安全可追溯。[](source:r35plan)

@diagram erd id=domain-erd source=fieldtwin-domain-model.erd.json title="FieldTwin 概念层级领域模型（V5.4 · OFBiz × FFV × R40 82 表闭环）"

@facts
| 1. 身份与联系机制（OFBiz Party · 7 表） | 统一 `Party`、`PartyRole`、时态 `PartyRelationship`、`UserLogin`、`PartyIdentification` 与 `ContactMech`/`PartyContactMech`，覆盖原厂、经销商、一级配套商、大客户与外协技师。 |
| 2. 协议、SKU 净价与地理图谱（OFBiz Agreement · 9 表） | `Geo`/`GeoAssoc`/`GeoPoint` + `Agreement` + 版本切片 `AgreementVersion`（含 `clause_provenance_json`）+ `AgreementTerm` + `AgreementProductAppl` + `AgreementGeographicalApplic` + `WarrantyPolicyTemplate`。 |
| 3. 交易与配额账本（2 表） | Append-only `SalesTransaction` 销售与退货流水联动 `AnnualQuota`，退货自动扣减 YTD 净额。 |
| 4. 产品特性、定价、场所拓扑、托管历史、工单派工备件工时与维保领料（40 表） | 统一 `Product` + `ProductCategory`/`Member` + `ProductFeature`/`ProductFeatureAppl` + `ProductPrice` + `SupplierProduct` + PG `DataResource`（含 `OEM_INTERNAL`）+ `Facility` 全家桶 + `Lot`/`InventoryItem`/`PhysicalInventory`/`InventoryItemVariance`/`InventoryTransfer`/`ItemIssuance`/`InventoryItemDetail` + `FixedAsset` 全家桶 + `WorkEffort` × `TimeEntry`。 |
| 5. 质保、干系人、覆写、双向 RMA 与物流发运（15 表） | `RuleEvaluationLog` + `WarrantyClaim`（14 状态含 `APPEALED` + `guard_warranty_claim_dealer_mutation()`）+ `ClaimLineItem`/`ClaimContent`/`ClaimAdjudicationOverride` + `CustRequestParty`/`CustRequestStatus`（只追加）+ `ReturnHeader`/`ReturnItem`/`ReturnStatus`（只追加）+ `Shipment` 全家桶与 `ShipmentReceipt`（只追加）。 |
| 6. 财务结算、汇率、发号器、运营沟通与 AI/集成平台层（8 表） | `SettlementDocument` 联动 `UomConversionDated`、`DocumentNumberGenerator`、`CommunicationEvent`，并扩展 `agent_runs`（HITL 复核列）、`integration_import_batches`、`integration_staging_rows` 与 `erp_sync_outbox`（第 12 张 `row_version` 乐观锁表，`412 vs 409`）。 |

## 业务闭环：一次 -28°C 极寒故障如何算出每一分钱？ {#closed-loop}

以 PowerHaus 序列号 `PH-G100-2024-88412` 启动马达 `ST-4420-12V` 故障为例，展示确定性试算与人工覆写如何配合。[](source:proposal)

@workflow id=warranty-flow title="极寒工况质保核赔与返利联动流程"
| lane capture | 现场采集 |
| lane verify | 孪生校验 |
| lane decide | 规则与覆写 |
| lane settle | 财务结算 |
| scan | 扫码拍工时表 | external | capture |
| bom | 3D 定位启动马达 | backend | verify |
| clock | 双维在保达标? | backend | verify |
| srt | 算 SRT 标准上限 | backend | decide |
| override | 批 -28°C 极寒覆写 | security | decide |
| memo | 签发贷项单 | database | settle |
| reject | 转保外自费报价 | external | settle |
| scan > bom | 离线同步 |
| bom > clock | 匹配配件 |
| clock > srt | 是 | emphasis |
| clock > reject | 否 | dashed |
| srt > override | 超出工时 |
| override > memo | 批准 | emphasis |

@steps id=warranty-steps
| s1 | 扫码拍工时表 | 技师在 Red Deer 14 号井场拍铭牌与 1,842.4 小时表盘，登记 `WorkEffort × TimeEntry` 工时与工程车 `ItemIssuance` 领料并离线暂存为 `DRAFT`。 | warranty-flow | scan |
| s2 | 3D 定位启动马达 | 系统关联 `G100-T4F` 型号 3D 节点，带出 `ST-4420-12V` 时态 `ProductPrice (DEALER_NET)` 300 加元与 1.5 小时标准工时。 | warranty-flow | bom |
| s3 | 双维在保达标? | 校验库存宽限期（3.0/6 月）、双维时钟（18.3/24 月与 1,842.4/2,000 小时）及 500 小时保养记录，均通过。 | warranty-flow | clock |
| s4 | 算 SRT 标准上限 | 按 125 加元/小时算出标准赔付 487.50 加元（300 + 187.50），180 公里出车费按区域服务费封顶 0 加元。 | warranty-flow | srt |
| s5 | 批 -28°C 极寒覆写 | 核赔员核对现场低温照片，批准追加 142.50 加元极端工况工时，落盘不可变 `ClaimAdjudicationOverride` 与 `CustRequestStatus`。 | warranty-flow | override |
| s6 | 签发贷项单 | 签发 `CM-2026-4418`（630.00 加元）；本年净采购 142 万加元，距 150 万返利档差 8 万，冲刺增量 +33,200 加元。 | warranty-flow | memo |

## 架构反思与交付路线：初版模型的盲区如何分期改造？ {#reflection-roadmap}

复盘初版 DDL 的结构盲区已在 V4.0–V5.4 中全面对齐 Apache OFBiz × FFV 规范并落地 Phase 1 MVP DDL，二期仅聚焦外部 EDI 自动核销与 IoT 遥测接入。[](source:r35plan)

| 模型盲区 | 初版问题 | V4.0–V5.4 OFBiz 改造方案 | 交付阶段 |
| --- | --- | --- | --- |
| 3D/BOM 强耦合、分类与特性 | 静态拆表、硬编码分类且缺规格特性表 | 统一 `Product` + `ProductCategory`/`Member` + `ProductFeature`/`Appl` + 时态 `ProductAssoc` + PG `DataResource`（含 `OEM_INTERNAL`） | Phase 1 MVP {good:V5.4 已落地} |
| 配件定价、协议净价与成本隔离 | 单列成本无币种/时效且缺协议 SKU 净价 | `ProductPrice` + `AgreementProductAppl` + RLS 内核级屏蔽 `DEFAULT_COST` / `AVERAGE_COST` | Phase 1 MVP {good:V5.4 已落地} |
| 现场工单工时、盘点与工程车拓扑 | 缺 `WorkEffort × TimeEntry`、盘点差异与领料 | `PartyFixedAssetAssignment` + `WorkEffort`（派工/状态/计划备件）+ `TimeEntry` + `SupplierProduct` + `Lot` + `FacilityAssoc` + `PhysicalInventory`/`Variance` + `ItemIssuance` | Phase 1 MVP {good:V5.4 已落地} |
| 协议版本与地理图谱 | 一协议一行，续签覆盖历史 | `Agreement` + `AgreementVersion`（含 `clause_provenance_json`）+ `AgreementTerm` + `Geo`/`GeoPoint` | Phase 1 MVP {good:已落地} |
| 异地跨商、场地授权与联络 | 单经销商字段与缺仓库/RMA 质检员授权 | 三方经销商拆列 + `FacilityParty` + `ContactMech`/`PartyContactMech`/`FacilityContactMech` | Phase 1 MVP {good:已落地} |
| 质保快照、申诉与不可变审计 | 缺多方干系人分工、申诉窗口守卫与不可变流水 | `AssetWarrantyCoverage` + `CustRequestParty` + 12 守卫触发器（11 只追加账本 + `guard_warranty_claim_dealer_mutation()`） | Phase 1 MVP {good:V5.4 已落地} |
| 结算单、导入暂存与 ERP 对账 | 缺退货扣回、汇率锁、Excel 暂存与 Outbox | `SettlementDocument` + `UomConversionDated` + `integration_import_batches`/`staging_rows` + `erp_sync_outbox`（复合外键） | Phase 1 MVP {good:V5.4 已落地} |
| 双向 RMA 物流发运与收货验真 | 仅靠运单号文本，缺承运段与不可变发运状态 | 独立 `ReturnHeader`/`ReturnItem` + `Shipment`/`ShipmentItem`/`ShipmentRouteSegment`/`ShipmentStatus`（只追加）+ `ShipmentReceipt` | Phase 1 MVP {good:V5.4 已落地} |

- [x] 全库 **82 表（`tenants` + 81 租户表）** 启用状态机级读写分离无环 `FORCE RLS`（读：`13A + 51B + 17C`；写：`52 OEM 独占写 + 23 经销商/收件方受控写 + 6 现场追加`；324 条离散策略，零 `FOR ALL`）。[](source:r35plan)
- [x] **12 个守卫触发器**（11 张只追加账本表 `prevent_ledger_mutation()` + `warranty_claims` `guard_warranty_claim_dealer_mutation()`）与 **12 张核心可变聚合表** `row_version` 乐观锁全面落盘。[](source:r35plan)
- [x] R34–R35（V5.3–V5.4）落地 `clause_provenance_json`、`agent_runs`（HITL 复核列）、`integration_import_batches`/`staging_rows`、`erp_sync_outbox`（复合外键 + `UNIQUE (tenant_id, doc_id)`）、`OEM_INTERNAL`、`APPEALED` 拆分 RLS 与规则 Schema `v1.1.0`。[](source:r35plan)
- [x] 桌面端（`5179`）与离线移动端（`5181`，`NO PRICING`）全面落地双轨返利（含 `next_tier_units_delta` 台数缺口提示）、Spring Breakup、动态双维质保时钟、4/4 例外边界、15d 申诉、条款溯源签批、ERP 导入/Outbox 交互、场景动态 `WorkEffort V5.4` 审计条与 `SAMPLE_AGREEMENT_RULE` 单一事实源，严守 Industrial Swiss 与四方铁律。[](source:r40plan)
- [x] 用 PowerHaus FY26 规则 JSON（含 `fallback_policy`）在零 LLM 确定性引擎（`src/domain/rule-engine/`，覆盖双门槛台数缺口、多原厂穿透匹配、400 km 差旅里程封顶与缺失 SRT 双分支）与可运行 Stdio JSON-RPC 2.0 MCP Server（`src/domain/mcp/server.ts` / `npm run mcp:server`，完整声明风控入参 Schema）跑通 L3/L0 全套 `npm test` 回归测试（24/24 全绿）。[](source:r40plan)
