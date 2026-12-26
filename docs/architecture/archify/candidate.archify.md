# FieldTwin 系统全景：从现场设备到财务结算的 Big Picture {#fieldtwin-big-picture}

FieldTwin 以**统一 `Product` × 可选多对多 BOM/3D 孪生 × 可执行合同规则引擎**为内核，把北美油田设备报修直接变成可审计的财务贷项单。

- 三层主体架构（11 登录角色、3 外部/系统主体、平台运维）共享同一设备台账，打通原厂与经销商。[](source:reflection)
- L0→L3 渐进增强：无 3D 甚至无 BOM/无 SRT 的产品依然 100% 跑通签约、在保、报修、兜底核赔与结算；有 3D 时按产品建一次复用全量设备。[](source:r15plan)
- 协议条款编译为确定性 JSON 规则（含 `fallback_policy`），自动试算双维质保、SRT 工时上限与阶梯返利。[](source:schema)
- AI 读懂合同与现场证据，确定性引擎算准每一分钱，人工覆写留存审计快照，兼顾合规与灵活。[](source:reflection)

@answer scope="北美油田与工地移动设备经销 SaaS · MVP 到 V4.7 蓝图"
@meta locale=zh-CN style=swiss
@source proposal title="FieldTwin 行业调研与产品立项提案" path=docs/architecture/01-domain-knowledge-and-product-proposal.md
@source mvpmodel title="Phase 1 MVP V4.7 领域模型" path=docs/architecture/02-phase1-mvp-domain-model.md
@source schema title="经销协议可执行规则 JSON Schema v1.0" path=docs/architecture/03-rule-engine-agreement-schema.json
@source reflection title="PM 与架构师双视角用户角色及领域模型反思" path=docs/architecture/05-user-personas-and-domain-model-reflection.md
@source r15plan title="R15 统一 Product 与无 3D/无 BOM 全链路降级规划" path=docs/architecture/20-product-bom-decoupling-plan-r15.md
@source r17plan title="R17 真实 3D 爆炸图与 PostgreSQL 原生存储演进" path=docs/architecture/22-3d-twin-pg-storage-and-ui-polish-r17.md
@source r19plan title="R19 全链路架构与 UI 统一化打磨（V3.2 24/24 RLS）" path=docs/architecture/23-architecture-and-ui-polish-r19.md
@source r20plan title="R20 Apache OFBiz 全面对齐与 V4.0 领域模型（30/30 RLS）" path=docs/architecture/24-ofbiz-domain-alignment-and-ui-polish-r20.md
@source r21plan title="R21 状态机级 RLS 安全加固与全栈打磨（V4.1）" path=docs/architecture/25-architecture-and-ui-polish-r21.md
@source r22plan title="R22 FFV/OFBiz 考古与 V4.2 领域模型及原型打磨（33/33 RLS）" path=docs/architecture/26-ffv-ofbiz-archaeology-and-polish-r22.md
@source r23plan title="R23 FFV 深度考古与 V4.3 Geo/InventoryItem/Agent API 闭环（36/36 RLS）" path=docs/architecture/27-ffv-deep-archaeology-and-polish-r23.md
@source r24plan title="R24 OFBiz × FFV 深度考古（V4.4 FixedAssetMaint / 乐观锁写契约 / 告警，38/38 RLS）" path=docs/architecture/28-ffv-archaeology-v44-and-ui-polish-r24.md
@source r26plan title="R26 OFBiz × FFV 深度考古（V4.7 InventoryItemDetail / PartyIdentification / FixedAssetRegistration` / `ContactMech` / `FacilityLocation` / `ProductFacility` / `ReturnStatus，50 表 49/49 RLS）" path=docs/architecture/30-ofbiz-ffv-archaeology-v46-and-ui-polish-r26.md
@source r25plan title="R25 OFBiz × FFV 深度考古闭环（V4.7 GeoPoint/ProductMaint/FixedAssetGeoPoint/CommunicationEvent，49/49 RLS）" path=docs/architecture/29-ofbiz-ffv-archaeology-v45-and-ui-polish-r25.md

## 产品经理视角：按组织与三层边界划分用户 {#pm-personas}

系统按「组织/公司」归口业务主体，并叠加 L1 登录、L2 外部/系统、L3 平台运维三层边界，完整保留每类角色的核心诉求。[](source:reflection)

| 角色（编号） | 所属组织 / 公司 | 核心诉求 | 层级 · 主用端 | 关键约束 |
| --- | --- | --- | --- | --- |
| **P1 · 质保理赔经理** | 设备原厂（OEM） | 核验故障证据，一线审批覆写 | L1 登录 · OEM 后台 | 特批上限 `≤ $250 CAD` {caution:审计强约束} |
| **P10 · 售后总监** | 设备原厂（OEM） | 超阈值二线复核与争议仲裁 | L1 登录 · OEM 后台 | 四眼原则 `P10 <> P1` |
| **P2 · 渠道销售总监** | 设备原厂（OEM） | 协议版本、配额与宽限期管理 | L1 登录 · OEM 后台 | SoD：销售与法务审批分离 |
| **P3 · 财务应收专员** | 设备原厂（OEM） | 对账贷项单、借项单与返利计提 | L1 登录 · OEM 后台 | 严禁篡改流水 {good:Append-only} |
| **P4 · 工程与 BOM 管理员** | 设备原厂（OEM） | 维护统一 `Product`、时态 `ProductAssoc`、3D 与 SRT | L1 登录 · OEM 后台 | L0→L3 渐进增强，接理赔沉淀 |
| **P11 · RMA 质检员** | 设备原厂（OEM） | 旧件验真与逾期/假件扣回触发 | L1 登录 · OEM 后台 | 三态验真，无权直改金额 |
| **P9 · 租户系统管理员** | 设备原厂（OEM） | 单租户 SSO、RBAC 与 ERP 连接器 | L1 登录 · 管理控制台 | 严格限于单一 `tenant_id` |
| **P5 · 经销商服务经理** | 经销商（PowerHaus） | 提交索赔、RMA 与工时申诉 | L1 登录 · 经销商门户 | 按经销商 `party_id` RLS 隔离 |
| **P6 · 现场维修技师** | 经销商 / 外协维修方 | 井场离线拍照、扫铭牌与小时表 | L1 登录 · 移动端 `5181` | `NO PRICING` + `is_subcontractor` {good:离线优先} |
| **P7 · 经销商老板/采购** | 经销商（PowerHaus） | 年度配额进度与返利悬崖测算 | L1 登录 · 经销商门户 | 盲于其他代理折扣率 |
| **P12 · 财务与配件主管** | 经销商（PowerHaus） | 贷项单对账与 `$75K` 备件库存达标 | L1 登录 · 经销商门户 | 分离报修与财务对账 |
| **P8 · 核心外购件原厂对接方** | 核心外购件原厂（Kubota / Stamford 等） | 接收核心件穿透追偿证据包 | L2 外部 · 导出包/只读 | 早期免登录，仅只读授权 |
| **EU · 工地施工方** | 终端用户 / 大客户 | PDI 启保签收、扫码查保与报修 | L2 外部 · 免登录 H5 | 关联 `House Accounts` 配额与分佣 |
| **AGT · AI 预审与规则主体** | 自动化系统主体 | OCR 提取、条款草稿化与规则试算 | L2 系统 · 异步流水线 | `SYSTEM_AGENT` 留痕 |
| **OPS · SaaS 平台运维** | SaaS 平台方（FieldTwin） | 跨租户开通、监控与工单支持 | L3 平台 · 平台控制台 | 独立于 P9，零默认业务数据权 |

@callout level=note title="双端门户隔离 & 设备原厂 vs. 核心外购件原厂"
| 设备原厂（OEM）是 SaaS 租户，使用全部六大模块；核心外购件原厂（Kubota / Stamford 等）是外部协作方，只接收脱敏追偿包，不看返利与结算价。桌面端（`5179`）与离线移动端（`5181`，`NO PRICING`）物理隔离。 |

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
| l1 | 3D BOM 资产服务 | 第一层：L3 点选 3D 热点、L2 选 BOM 列表、L0 直接针对 `Product` 整机/自由录入配件报修，全链路不阻塞。 | fieldtwin-arch | twin_svc |
| l2 | 理赔与 RMA 服务 | 第二层：锁定序列号设备，校验月数与工时双维度质保快照。 | fieldtwin-arch | claim_svc |
| l3 | 合同规则引擎 | 第三层：按生效协议版本执行 JSON 规则（无 BOM/SRT 走 `fallback_policy`），算出标准赔付上限。 | fieldtwin-arch | rule_svc |
| l4 | 结算与返利账本 | 第四层：冻结人工覆写与规则快照，生成 `CM-2026-4418` 并同步 ERP。 | fieldtwin-arch | settle_svc |

## 架构师视角：同一限界上下文内如何划分六大核心模块？ {#conceptual-domain-model}

FieldTwin 作为单个限界上下文维护统一的概念完整性；内部按职责拆为六个模块，用追加式账本与快照表保证财务可追溯。[](source:reflection)

@diagram erd id=domain-erd source=fieldtwin-domain-model.erd.json title="FieldTwin 概念层级领域模型（V4.7 · Apache OFBiz × FFV 深度闭环）"

@facts
| 1. 身份与组织边界（OFBiz Party） | 统一 `Party`、`PartyRole`、时态 `PartyRelationship` 与 `UserLogin`，完整覆盖原厂、经销商、核心外购件原厂、工地大客户与外协技师。 |
| 2. 协议与规则引擎（OFBiz Agreement） | `Agreement` + 版本切片 `AgreementVersion` + 统一 `AgreementTerm` + `AgreementGeographicalApplic`，续签与改款不污染历史单据。 |
| 3. 交易与配额账本 | Append-only 销售与退货流水联动 `AnnualQuota`，退货自动扣减 YTD 净额。 |
| 4. 统一产品、场所、库存与 FixedAssetMaint | 统一 `Product` + `GoodIdentification` + 时态 `ProductAssoc` + PG `DataResource` + `Facility` + `InventoryItem`（P12 `$75K` 备件考核）+ `FixedAsset`/`Ident`/`Meter`/`FixedAssetMaint`（PDI 与 500h 维保）。 |
| 5. 质保、覆写与 OFBiz Return/RMA | `WarrantyClaim` + `ClaimContent` + `ClaimOverride` 不可变覆写 + 独立 `ReturnHeader`（含 `destination_facility_id`）/`ReturnItem` 双向退件验真。 |
| 6. 财务结算、汇率、发号器与运营告警 | `SettlementDocument` 统一贷项/借项/返利，联动 `UomConversionDated` 汇率快照、`DocumentNumberGenerator` 与 `OperationalNotification` 跨角色告警，8 张核心聚合表内置 `row_version` 乐观锁（`412 vs 409`）。 |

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
| s1 | 扫码拍工时表 | 技师在 Red Deer 14 号井场拍铭牌与 1,842.4 小时表盘，离线暂存本地。 | warranty-flow | scan |
| s2 | 3D 定位启动马达 | 系统关联 `G100-T4F` 型号 3D 节点，带出 `ST-4420-12V` 净价 300 加元与 1.5 小时标准工时。 | warranty-flow | bom |
| s3 | 双维在保达标? | 校验库存宽限期（3.0/6 月）、双维时钟（18.3/24 月与 1,842.4/2,000 小时）及 500 小时保养记录，均通过。 | warranty-flow | clock |
| s4 | 算 SRT 标准上限 | 按 125 加元/小时算出标准赔付 487.50 加元（300 + 187.50），180 公里出车费按区域服务费封顶 0 加元。 | warranty-flow | srt |
| s5 | 批 -28°C 极寒覆写 | 核赔员核对现场低温照片，批准追加 142.50 加元极端工况工时。 | warranty-flow | override |
| s6 | 签发贷项单 | 签发 `CM-2026-4418`（630.00 加元）；本年净采购 142 万加元，距 150 万返利档差 8 万，冲刺增量 +33,200 加元。 | warranty-flow | memo |

## 架构反思与交付路线：初版模型的盲区如何分期改造？ {#reflection-roadmap}

复盘初版 DDL 的九处结构盲区已在 V4.0/V4.1 中全面对齐 Apache OFBiz 并落地 Phase 1 MVP DDL，二期仅聚焦外部 EDI 自动核销与 IoT 遥测接入。[](source:reflection)

| 模型盲区 | 初版问题 | V4.0 / V4.1 OFBiz 改造方案 | 交付阶段 |
| --- | --- | --- | --- |
| 3D/BOM 强耦合与存储 | 静态拆表、硬编码 3D 且依赖外部 S3 | 统一 `Product` + 时态 `ProductAssoc` + PG `DataResource`/`OtherDataResource`（`BYTEA`） | Phase 1 MVP {good:已落地} |
| 协议版本与条款 | 一协议一行，续签覆盖历史 | `Agreement` + `AgreementVersion` + `AgreementTerm` + 地理适用表 | Phase 1 MVP {good:已落地} |
| 异地跨商维保 | 单经销商字段无法分账 | 拆 `selling_dealer_party_id` / `current_custodian_dealer_party_id` / `servicing_dealer_party_id` | Phase 1 MVP {good:已落地} |
| 自持租赁设备周期 | 未区分库存与出租机 | 引入 `IN_RENTAL_FLEET` 状态立即启保 | Phase 1 MVP {good:已落地} |
| 质保快照缺失 | 整机单一起止日 | 拆 `AssetWarrantyCoverage` 质保覆盖快照表 | Phase 1 MVP {good:已落地} |
| 人工覆写审计 | 缺覆写留痕与归因 | 新增不可变 `ClaimAdjudicationOverride` 与四眼约束 | Phase 1 MVP {good:已落地} |
| 结算单与币种 | 缺退货扣回与汇率锁 | 统一 `SettlementDocument` + `UomConversionDated` 时态汇率锁 | Phase 1 MVP {good:已落地} |
| 部件级多标识与追偿 | 未关联核心外购件原厂 | `FixedAsset.parent_fixed_asset_id` + `FixedAssetIdent` + 行项目穿透追偿 | Phase 1 MVP {good:V4.0 已落地} |
| 双向 RMA 旧件验真 | 仅靠行项目平铺字段 | 独立 `ReturnHeader`（`CUSTOMER_RETURN`/`VENDOR_RETURN`）+ `ReturnItem` 三态验真 | Phase 1 MVP {good:V4.0 已落地} |

- [x] 在 `04-postgresql-ddl-draft.sql` 落地 V4.4（39 张表，新增 `FixedAssetMaint` 与 8 表 `row_version` 乐观锁）。[](source:r24plan)
- [x] 升级 V4.7（50 张表，新增 `GeoPoint`/`ProductMaint`/`FixedAssetGeoPoint` 与 `CommunicationEvent`）。[](source:r25plan)
- [x] 统一 `parties`/`party_roles`/`party_relationships`/`user_logins` 主体与权限模型。
- [x] 新增 `good_identifications`、`facilities`（井场/RMA 检验仓）与按租户 `document_number_generators`。[](source:r22plan)
- [x] 统一 `fixed_assets`/`fixed_asset_idents`/`fixed_asset_meters`、`return_headers`/`return_items` 与 4 张不可变触发器。
- [x] 全库 49 张租户表启用状态机级读写分离无环 `FORCE RLS`（11A+18B+12C）。[](source:r25plan)
- [x] 写权限 29 OEM 独占写 · 9 经销商/收件方受控写 · 3 现场追加。[](source:r25plan)
- [x] 补齐时态成员校验与全套 RLS/反查热路径索引，杜绝串读、越权与伪造。
- [ ] 用 PowerHaus FY26 规则 JSON（含 `fallback_policy`）跑通 L3（`ST-4420-12V` 直赔与 Kubota 追偿）与 L0（无 BOM 整机/自由录入配件兜底审核）回归测试。
