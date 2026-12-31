# FieldTwin V6.0 系统全景：多租户模块化、双盲代理隔离与双向贸易 Big Picture {#fieldtwin-big-picture}

FieldTwin 以**模块化 Core-4 底座 × GPS 遥测直连确定性规则引擎 × 平台原生双盲代理隔离 × 自营双向贸易演进**为内核。它把跨境与北美工业设备从海运入库、现场报修直接贯通为可审计财务凭证。

- 多租户 SaaS 底座（`BlueForce` 为 1 号种子总代租户，非硬编码平台），按 `MASTER_DISTRIBUTOR` / `DIRECT_OEM` / `DEALER_OPERATOR` 三模式适配总代、直营原厂与租赁商。[](source:v6plan)
- 模块化 Core-4（台账 / GPS 监控 / 质保理赔 / 经销商门户）+ 7 扩展模块按品类开关。轮胎关闭 GPS 小时表走纯日历质保；灯塔与 UTV 按需装配技师端、PDI、3D 与返利。[](source:v6plan)
- 平台原生双盲代理隔离：上游原厂A/原厂B 只见总代与脱敏编号（`DLR-001`/`SITE-014B`）与打码去 EXIF 照片。遥测侧只提供 `v_oem_telemetry_sanitized` 小时数/DTC，彻底屏蔽 GPS 坐标；下游经销商只见总代为唯一供货方。[](source:v6ddl)
- 双线演进：横向卖模块化 SaaS 工具；纵向由灯塔试点延伸至 Phase D 自营双向贸易平台（非撮合市场）。海运清关可一键生成序列号台账。[](source:v6plan)

@answer scope="多租户工业与油田设备经销资产孪生及自营双向贸易 SaaS · V6.0 全景蓝图（100 表 + 1 安全视图）"
@meta locale=zh-CN style=swiss
@source bizbg title="FieldTwin 业务背景、需求原点与系统分析（Big Picture）" path=docs/业务背景.md
@source glossary title="FieldTwin V6.0 统一中英领域词汇表（SSOT）" path=docs/architecture/GLOSSARY.md
@source v6plan title="V6.0 战略升级规划：模块化、双盲代理隔离与自营双向贸易" path=docs/architecture/44-v6-modular-agency-isolation-and-trade-evolution-plan.md
@source v6ddl title="V6.0 增量 PostgreSQL DDL（13 张 FORCE RLS 表 + v_oem_telemetry_sanitized）" path=docs/architecture/04c-v6-modular-telemetry-agency-trade-ddl.sql
@source coreddl title="V5.4 核心 PostgreSQL DDL（84 表 / 83/83 读写分离 FORCE RLS / 332 策略 / 12 触发器）" path=docs/architecture/04-postgresql-ddl-draft.sql
@source schema title="经销协议可执行规则 JSON Schema v1.1.0" path=docs/architecture/03-rule-engine-agreement-schema.json
@source reflection title="PM 与架构师双视角用户角色及领域模型反思" path=docs/architecture/05-user-personas-and-domain-model-reflection.md
@source r41plan title="R41 确定性规则引擎 Schema v1.1.0 闭环与 MCP Server" path=docs/architecture/43-r41-architecture-archify-and-ui-polish.md

## 产品经理视角：总代居中管两头的 16 角色与双盲隔离边界 {#pm-personas}

平台默认以 `BlueForce`（1 号种子总代租户）居中管两头。按「总代内部 / 下游渠道 / 上游原厂 / 系统与平台运维」划分 16 个角色与 20 条桌面路由（外加 4 角色移动端）。全仓统一采用脱敏代号。[](source:glossary)

| 角色（编号） | 所属组织 / 侧别 | 核心诉求 | 层级 · 主用端 | 关键隔离与约束 |
| --- | --- | --- | --- | --- |
| **P1 · 质保理赔经理** | 总代内部（BlueForce） | GPS 小时数直连核赔、照片打码去 EXIF 代理转报 | L1 登录 · 桌面 `5179` | 一线覆写上限 `≤ $250 CAD` {caution:审计强约束} |
| **P10 · 售后总监** | 总代内部（BlueForce） | 超阈值二线复核、申诉仲裁与合规冻结 | L1 登录 · 桌面 `5179` | 四眼原则 `P10 <> P1` |
| **P2 · 渠道销售总监** | 总代内部（BlueForce） | 协议版本、配额考核、宽限期与双向贸易管理 | L1 登录 · 桌面 `5179` | 总代模式锁定大客户直采开关 |
| **P3 · 财务应收专员** | 总代内部（BlueForce） | 对账贷项单/借项单、返利计提、ERP Outbox 与付款节点 | L1 登录 · 桌面 `5179` | 严禁篡改流水 {good:Append-only} |
| **P4 · 工程与 BOM 管理员** | 总代内部（BlueForce） | 统一 `Product`、时态 `ProductAssoc`、3D 与 SRT | L1 登录 · 桌面 `5179` | L0→L3 渐进增强，严格 `NO PRICING` |
| **P11 · RMA 质检员** | 总代内部（BlueForce） | 旧件物流签收、SN 验真与危废隔离仓管理 | L1 登录 · 桌面 / 移动 | 严格 `NO PRICING`，无权直改金额 |
| **P9 · 租户系统管理员** | 总代内部（BlueForce） | 租户模块开关、RLS 探针与 5 项「对方身份屏蔽」策略矩阵 | L1 登录 · 桌面 `5179` | 限于单一 `tenant_id`，严格 `NO PRICING` |
| **P5 · 经销商服务经理** | 下游渠道（经销商A） | 本渠道台账、报修、外协单机授权与理赔追踪 | L1 登录 · 经销商门户 | 只见总代为供货方，屏蔽上游工厂 |
| **P6 · 现场维修技师** | 下游渠道 / 外协 | 井场真断网采证、3D 选件、照片打码去 EXIF 与轮胎无电模式 | L1 登录 · 移动端 `5181` | 严格 `NO PRICING` {good:离线优先} |
| **P7 · 经销商老板/采购** | 下游渠道（经销商A） | 年度配额、返利悬崖测算、召回排期与 FY27 续签 | L1 登录 · 经销商门户 | 盲于上游进价与其他经销商折扣 |
| **P12 · 财务与配件主管** | 下游渠道（经销商A） | 贷项单对账、`$75K` 备件库存达标与 AOG 急调 | L1 登录 · 经销商门户 | 屏蔽总代与上游原厂成本 |
| **OEM-A · 整机工厂** | 上游供应（原厂A） | 查收以总代名义提交的转报理赔与脱敏遥测小时数/DTC | L2 外部 · `/role/oem-factory` | 仅见 `BlueForce`/`DLR-001`/`SITE-014B`，屏蔽 GPS 坐标 |
| **P8 · 配套原厂追偿方** | 上游供应（原厂B） | 查收核心外购件穿透追偿包与打码去 EXIF 证据 | L2 外部 · `/role/oem-subrogation` | 严格 `NO PRICING`，彻底屏蔽下游真名与坐标 |
| **EU · 工地操作员** | 下游终端（工地-14B） | 免登录扫码查保、PDI 交车签收与井场报修 | L2 外部 · 免登录 H5 / 移动 | 严格 `NO PRICING` |
| **AGT · AI 预审与规则主体** | 自动化系统主体 | OCR 提取、条款草稿化与零 LLM 确定性规则试算 | L2 系统 · MCP / 异步流水线 | 严禁越权激活协议或直批放款 |
| **OPS · SaaS 平台运维** | 平台方（FieldTwin） | 跨租户开通、监控与 30 分钟 TTL 只读授权排障 | L3 平台 · 平台控制台 | 独立于 P9，零默认业务数据权 |

@callout level=note title="双盲代理隔离与多租户卖点（BlueForce = 1 号种子租户）"
| 总代双盲隔离模式（`MASTER_DISTRIBUTOR`）由数据库列级投影视图 `v_oem_telemetry_sanitized` 与 `identity_masking_policies` 强制保障。上游原厂看不到下游真实客户与 GPS 坐标，下游经销商看不到上游制造厂。切换至直营原厂租户（`DIRECT_OEM`）时可按需解锁原厂直采大客户。 |

## 系统全景：从自营双向贸易入库到 GPS 监控与双盲质保结算 {#system-big-picture}

FieldTwin 用统一多租户底座串起「贸易前半段（Phase D）→ 序列号台账与 GPS 核心 → 确定性核赔与双盲代理转报 → 财务结算账本」。[](source:v6plan)

@architecture id=fieldtwin-arch title="FieldTwin V6.0 系统架构：多租户模块化、双盲隔离与双向贸易"
| field_app | 移动端 PWA (5181 · NO PRICING) | frontend |
| dealer_web | 经销商门户 (5179 · 仅见总代) | frontend |
| tenant_web | 总代工作台 (5179 · TenantModuleBar) | frontend |
| oem_portal | 上游原厂A/B 只读门户 (双盲脱敏) | external |
| trade_svc | 自营双向贸易服务 (/trade) | backend |
| telematics_svc | GPS 核心遥测服务 (/telemetry) | backend |
| rule_svc | 零 LLM 确定性规则引擎 + MCP | backend |
| isolation_svc | 双盲代理隔离与打码引擎 | security |
| settle_svc | 理赔 / RMA / 返利结算账本 | backend |
| pg_rls | PostgreSQL 100 表 FORCE RLS + 脱敏视图 | database |
| trade_svc > pg_rls | 海运清关生成 SN 台账 |
| field_app > telematics_svc | 离线采证与打码同步 |
| dealer_web > settle_svc | 提交理赔与查进度 |
| tenant_web > trade_svc | 背靠背 PO/SO 与清关 |
| tenant_web > isolation_svc | 配置屏蔽策略与代理转报 | emphasis |
| telematics_svc > rule_svc | 权威小时数与 DTC 直连 | emphasis |
| rule_svc > settle_svc | 确定性核赔与返利试算 |
| isolation_svc > oem_portal | 仅透传总代+编号+打码照+小时数/DTC | emphasis |
| telematics_svc > pg_rls | 遥测快照与脱敏视图 |
| settle_svc > pg_rls | 11 张只追加不可变账本 |

@steps id=four-layer-steps
| l1 | 自营双向贸易服务 (/trade) | 第一环（Phase D 可选）：租户作为主交易主体承接上游采购与下游销售，完成双边询报价与背靠背 PO/SO 付款节点。海运清关后一键批量生成 `FixedAsset` 序列号台账。 | fieldtwin-arch | trade_svc |
| l2 | GPS 核心遥测服务 (/telemetry) | 第二环（Core 2）：实时采集设备位置、累计运行小时数与 DTC 故障码，报警一键转理赔；轮胎等无电品类可通过 `requires_gps_hours = false` 关闭。 | fieldtwin-arch | telematics_svc |
| l3 | 零 LLM 确定性规则引擎 + MCP | 第三环（Core 3）：优先读取 `GPS_TELEMETRY` 权威小时数（离线回退 `OCR_PHOTO`），执行双维质保、SRT 截断、极寒例外四眼复核与阶梯返利试算。 | fieldtwin-arch | rule_svc |
| l4 | 双盲代理隔离与打码引擎 | 第四环（核心卖点）：对现场照片遮罩打码并强制剥离 EXIF，以总代名义生成上游代理转报单。上游原厂A/原厂B 通过 `v_oem_telemetry_sanitized` 仅见小时数与 DTC，彻底屏蔽 GPS 坐标与下游真名。 | fieldtwin-arch | isolation_svc |

## 架构师视角：100 表 + 1 安全视图的同一限界上下文领域模型 {#conceptual-domain-model}

FieldTwin 在单一限界上下文内整合 84 张第三人称 OFBiz 核心表（含 `user_login_security_groups` 与 `claim_assocs`）、2 张控制面表（`platform_support_elevations` / `platform_user_tenant_bindings`）与 14 张 V6.0 全量 `FORCE RLS` 表及 1 个列级脱敏视图（合计 **100 表 + 1 视图**）。[](source:v6ddl)

@diagram erd id=domain-erd source=fieldtwin-domain-model.erd.json title="FieldTwin V6.0 概念层级领域模型（100 表 + 1 安全视图 · 全量 FORCE RLS）"

@facts
| 1. 多租户模式与模块化配置（V6.0 扩展 + 2 表） | `tenants` 扩展 `business_mode` / `principal_party_id` / `default_masking_enabled`，新增 `tenant_module_entitlements` 与 `product_line_module_profiles`（支持 `requires_gps_hours`）。 |
| 2. GPS 遥测核心底座（V6.0 · 3 表 + 1 视图） | `telematics_devices`（归属总代）、`telematics_snapshots`、`telematics_alarms` 与列级安全投影视图 `v_oem_telemetry_sanitized`（剔除经纬度与工地名）。 |
| 3. 双盲代理隔离与照片打码（V6.0 · 4 表） | `identity_masking_policies`、`party_external_aliases`（`DLR-001`/`SITE-014B`）、`upstream_warranty_submissions` 与 `media_redaction_records`（`exif_stripped = TRUE`）。 |
| 4. 自营双向贸易前半段（V6.0 Phase D · 5 表） | `trade_rfqs`、`trade_orders`、`trade_order_links`（M:N 对称贸易订单关联）、`order_payment_milestones` 与 `ocean_shipments`（清关放行自动入台账）。 |
| 5. 第三人称 OFBiz 核心资产、协议、理赔与账本（84 + 2 表） | 84 核心表 + 2 控制面表、83/83 读写分离 `FORCE RLS`（332 策略）、12 守卫触发器（11 只追加账本 + 申诉守卫）、12 表 `row_version` 乐观锁与 PG-First `BYTEA` 零 S3 存储。 |

## 业务闭环：从 GPS 报警到双盲代理转报与财务结算 {#closed-loop}

以 `BlueForce` 总代租户下「经销商A · 工地-14B」照明灯塔触发 DTC 报警并完成脱敏转报原厂A 为例。下文展示 V6.0 确定性规则与双盲隔离的端到端配合。[](source:bizbg)

@workflow id=warranty-flow title="V6.0 GPS 报警 → 确定性核赔 → 照片打码双盲代理转报闭环"
| lane field | 井场与遥测 |
| lane decide | 总代核赔与打码 |
| lane oem | 上游原厂双盲侧 |
| lane settle | 财务结算账本 |
| alarm | GPS 小时数与 DTC 报警 | external | field |
| repair | 技师离线维修与采证 | frontend | field |
| engine | 规则引擎直连 GPS 核定 | backend | decide |
| redact | 照片打码去 EXIF 代理转报 | security | decide |
| oemview | 原厂A/B 只见编号与小时数/DTC | external | oem |
| memo | 签发不可变贷项单 | database | settle |
| alarm > repair | 一键转报修 |
| repair > engine | 同步证据与小时数 |
| engine > redact | 在保核定通过 | emphasis |
| redact > oemview | BlueForce 名义转报 | emphasis |
| oemview > memo | 审核确认放款 | emphasis |

@steps id=warranty-steps
| s1 | GPS 小时数与 DTC 报警 | `/telemetry` 监测到设备运行小时数与故障码报警，坐标仅总代与经销商A 可见，一键带出序列号发起理赔。 | warranty-flow | alarm |
| s2 | 技师离线维修与采证 | 现场技师在无信号井场使用移动端（`5181`，严格 `NO PRICING`）完成 3D 选件与拍照，支持端侧先打码并剥离 EXIF。 | warranty-flow | repair |
| s3 | 规则引擎直连 GPS 核定 | 零 LLM 规则引擎优先采用 `GPS_TELEMETRY` 权威小时数判定双维在保与 SRT 工时上限，超阈值极寒覆写触发四眼复核。 | warranty-flow | engine |
| s4 | 照片打码去 EXIF 代理转报 | 总代核赔员复核打码遮罩并生成 `upstream_warranty_submissions`，以 `BlueForce` 名义向上游发起代理转报。 | warranty-flow | redact |
| s5 | 原厂A/B 只见编号与小时数/DTC | 原厂A/原厂B 登录只读门户，仅见 `BlueForce`、`DLR-001`、`SITE-014B`、打码照片及 `v_oem_telemetry_sanitized` 小时数/DTC，地图位置锁死屏蔽。 | warranty-flow | oemview |
| s6 | 签发不可变贷项单 | 审核通过后落盘只追加 `SettlementDocument`，下游赔付与上游追偿金额双账本彻底解耦。 | warranty-flow | memo |

## 演进路线与交付验证：横向 SaaS × 纵向自营双向贸易 {#reflection-roadmap}

V6.0 已将「模块化起步、双盲代理隔离、全面去真实公司名与自营双向贸易蓝图」全部落地。交付范围覆盖双端原型、规则引擎、增量 DDL 与 10 章 187 图用户手册。[](source:v6plan)

| 演进阶段 | 核心目标 | 已落地关键能力 | 状态 |
| --- | --- | --- | --- |
| **Phase A（脱敏 + 模块化）** | 轻装起步，适配中国工厂演示 | 全仓去真实公司名；`TenantModuleBar` 支持 3 租户 × 4 品类预设（含轮胎无 GPS）× 11 模块开关 | V6.0 {good:已落地} |
| **Phase B（GPS 核心底座）** | 遥测直连质保判定 | `/telemetry` 监控中心、`telematics_*` 3 表 + `v_oem_telemetry_sanitized`、规则引擎 `GPS_TELEMETRY` 单测 | V6.0 {good:已落地} |
| **Phase C（双盲代理隔离）** | 打造总代渠道护城河卖点 | 原厂A `/role/oem-factory`、原厂B 脱敏投影、P9 5 项屏蔽策略台、照片打码去 EXIF、总代锁定直采开关 | V6.0 {good:已落地} |
| **Phase D（自营双向贸易）** | 纵向延伸至交付前交易链条 | `/trade` 供应商目录 → 询报价 → 背靠背 PO/SO 付款节点 → 海运清关一键入台账（非撮合市场） | V6.0 {good:已落地} |

- [x] **100 表 + 1 脱敏视图**全面启用 `FORCE RLS`（84 核心 + 2 控制面 + 14 张 V6.0 增量表 + `v_oem_telemetry_sanitized`），141/141 UX→DDL 双向追踪闭环。[](source:v6ddl)
- [x] **零 LLM 确定性规则引擎与 Stdio MCP Server**：`34/34 npm test` 全绿，覆盖双轨返利、4/4 例外边界、`GPS_TELEMETRY` vs `OCR_PHOTO` 双源判定与防越权拦截。[](source:r41plan)
- [x] **零后门双端 UX E2E 验收**：`22/22 npm run test:ux-e2e` 全绿（桌面 17 项 + 移动 5 项），0 报错、0 溢出、0 真实公司名泄露与全量 `NO PRICING` 校验。[](source:v6plan)
- [x] **全角色仿真用户手册（v2.0）**：10 章节 + 187 张唯一中文实机截图，可重复编译为带可点击目录的离线 HTML 与 A4 书签 PDF。[](source:bizbg)
