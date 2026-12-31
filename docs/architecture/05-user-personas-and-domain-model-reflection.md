# FieldTwin 用户角色全景与领域模型架构深度反思（PM × 架构师双视角）

本文档是对前期 Phase 1 MVP 领域模型（`02-phase1-mvp-domain-model.md`）与 PostgreSQL DDL 草案（`04-postgresql-ddl-draft.sql`）的系统性复盘与演进设计：

1. **产品经理视角**：梳理北美油田与工地设备经销生态中的全部参与方、用户角色、端形态与数据隔离边界；
2. **资深架构师视角**：逐条审视已有领域模型与 DDL 的 8 个结构性盲区，给出修正后的 **V2 领域模型 ER 图** 与务实的 **MVP 改造优先级**。

---

## 一、产品经理视角：三层主体与角色权限矩阵

早期版本把业务登录角色、外部导出协作方、租户运维和系统主体混在一张「4 类组织 × 9 种角色」表里。对照真实北美油田/基建设备经销网络（如主机厂 ↔ PowerHaus 区域租赁/经销商 ↔ 终端施工方/大客户 ↔ 核心外购件原厂（如 Kubota / Kohler / Stamford / Nidec Leroy-Somer / ComAp） ↔ 井场移动维修车）与 V4.0/V4.1 OFBiz `parties` / `party_roles` / `party_relationships` / `user_logins`, `party_identifications` 模型后，将其重构为职责边界清晰的 **三层架构（11 个 Phase 1 真实登录角色 + 3 个非登录外部/系统主体 + 1 个 SaaS 平台治理层）**：

### 第一层：Phase 1 真实登录角色（Human Users — 租户内受 PostgreSQL RLS 约束）

#### 1A. 主机厂 / 品牌设备商侧（Equipment OEM — SaaS 买单方与核心租户）

| 编码 | 角色 | `security_group_code`（DDL） | 核心工作流 | 主要端形态 | 权限边界与关键约束 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P1** | **质保理赔经理** (`Warranty Adjudicator`) | `OEM_WARRANTY_ADJUDICATOR` | 审核报修工单、核验小时表/铭牌 OCR、复核 SRT 工时截断、授权极寒/特殊工况人工覆写 | Web 桌面端（双栏工作台） | 一线特批上限 `≤ $250 CAD`；超额必须触发二线四眼复核 |
| **P10** | **售后总监 / 二线复核** (`Warranty Director / VP Aftersales`) | `OEM_WARRANTY_DIRECTOR` | 审批超阈值人工覆写（`requires_second_signoff`）、重大争议仲裁与保外善意赔付 | Web 桌面端（审批队列） | 强制四眼原则：`second_approved_by_user_login_id <> approved_by_user_login_id` |
| **P2** | **渠道销售总监** (`Regional Channel Manager`) | `OEM_CHANNEL_MANAGER` | 拟定/续签经销协议版本、监控独家代理年度考核、Q4 临界点催单、申请宽限期（Cure Period） | Web 桌面端 | **SoD 职责分离**：销售发起与法务/商务审批在中大型 OEM 必须拆分 |
| **P3** | **财务与应收结算专员** (`Finance / AR Controller`) | `OEM_FINANCE_AR` | 审核并同步 Credit Memo / Debit Memo / Rebate Accrual 至 NetSuite/QuickBooks、退货冲销与外审抽查 | Web 桌面端 + ERP 集成 | 只追加结算账本，每笔单据锁定 `fx_rate_snapshot` 与规则快照 |
| **P4** | **售后工程与 BOM 管理员** (`Service Engineering Admin`) | `OEM_SERVICE_ENG_ADMIN` | 维护统一 `Product` 目录、多对多时态 `ProductAssoc`（可选 BOM / 3D 热点）、SRT 标准工时与理赔沉淀候选 | Web 桌面端 | 变更按时态 `ProductAssoc.[from_date, thru_date]` 生效，L0→L3 渐进增强且不污染历史理赔基线 |
| **P11** | **仓库 / RMA 质检员** (`OEM RMA Inspector`) | `OEM_RMA_INSPECTOR` | 收货验真旧件并给出结论（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`），触发超期/假件扣回 | Web 桌面端（仓储质检视图） | 无权直接修改赔付金额，仅提交质检结论联动财务 Debit Memo |

#### 1B. 区域经销商 / 设备租赁商侧（Dealer / Rental House — 如 PowerHaus，按 `party_id` / `app.dealer_id` RLS 隔离）

| 编码 | 角色 | `security_group_code`（DDL） | 核心工作流 | 主要端形态 | 权限边界与关键约束 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P5** | **经销商服务经理** (`Dealer Service Manager`) | `DEALER_SERVICE_MANAGER` | 提交质保索赔、补传工单发票、申诉 SRT 截断（Dispute）、安排旧件 RMA 寄回、追踪 Credit Memo | Dealer Portal（Web） | 仅见本经销商 `party_id` 数据（支持异地维修作为 `servicing_dealer_party_id` 提交，严禁访问 OEM 内部 `VENDOR_RETURN`） |
| **P6** | **现场维修技师** (`Field Service Technician`) | `FIELD_SERVICE_TECH` | 井场扫码/拍铭牌与小时表、拍故障件、语音录入 `-28°C` 工况手记、提交基础工时 | **独立移动端 App（`5181`，离线优先）** | 严格 `NO PRICING`；通过 `is_subcontractor` 区分经销商自有员工与第三方外协流动技师 |
| **P7** | **经销商老板 / 采购总监** (`Dealer Principal / Procurement VP`) | `DEALER_PRINCIPAL` | 查看 YTD 净采购额、阶梯返利实时应计、距下一档全额追溯门槛差额、年度独家配额健康度 | Dealer Portal（Web） | 严禁跨商可见；无法看到其他区域代理的折扣率与采购台账 |
| **P12** | **经销商财务与配件主管** (`Dealer Finance & Parts Manager`) | `DEALER_FINANCE_PARTS` | 对账应收 Credit Memo / Debit Memo、维护备件库龄并跟踪 `$75K` 最低备件库存考核达标率 | Dealer Portal（Web） | 与 `P5` 分离报修与财务对账；不开放协议阶梯修改权 |

#### 1C. 租户 IT 治理侧

| 编码 | 角色 | `security_group_code`（DDL） | 核心工作流 | 主要端形态 | 权限边界与关键约束 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P9** | **租户系统管理员** (`Tenant IT Admin`) | `TENANT_IT_ADMIN` | 单租户内配置 SSO、管理 RBAC 权限、邀请/停用经销商账号、配置 ERP/IoT 连接器与审批阈值 | Web 管理后台 | **严格限定在单一 `tenant_id` 内**，与 SaaS 平台方运维完全分离 |

### 第二层：非登录外部协作方与系统主体（External & System Parties）

| 编码 | 主体 | `security_group_code` / `party_class` | 交互形态 | 核心定位与数据边界 |
| :--- | :--- | :--- | :--- | :--- |
| **P8** | **核心外购件原厂质保对接方** (`Tier-1 Component OEM / Pass-Through Vendor`) | `COMPONENT_OEM_SUBROGATION_RO` / `COMPONENT_OEM` | 早期导出包 / 邮件；中后期 API/EDI 或只读门户 | 接收 Kubota / Kohler / Stamford / Nidec Leroy-Somer / ComAp 等核心外购件代位追偿包（含部件 SN、小时表证据、故障码），不强制登录 |
| **EU** | **终端用户 / 工地施工方** (`End User / House Accounts`) | `END_USER_PORTAL_GUEST` / `END_USER` | 免登录扫码查保 / PDI 启保签收 / 停机报修（H5） | 补齐 `OEM → Dealer → End User` 链路末端；同时映射跨国油气大客户直采（House Accounts）主数据 |
| **AGT** | **AI 预审与规则引擎主体** (`SYSTEM_AGENT`) | `SYSTEM_AGENT_PIPELINE` / `party_class = 'SYSTEM_AGENT'` | 异步流水线（无 UI 登录） | 执行铭牌/小时表 OCR、协议条款草稿结构化、确定性规则试算并写入不可篡改审计快照 |

### 第三层：SaaS 平台治理层（Platform Plane — 跨租户）

| 编码 | 主体 | `role_code`（DDL） | 核心工作流 | 权限边界与关键约束 |
| :--- | :--- | :--- | :--- | :--- |
| **OPS** | **SaaS 平台方运维管理员** (`Platform Ops Admin`) | `PLATFORM_OPS` | 租户开通、计费配额、系统健康监控、跨租户故障排查 | 独立于 `P9 Tenant IT Admin`；默认无权读写租户业务明细，仅在授权工单窗口内临时访问 |

### 产品视角的关键结论：三层隔离与“最小摩擦”设计

- **数据可见性红线**：系统必须支持 **平台层 → 租户（OEM）→ 组织/经销商（Dealer Party）→ 岗位（Security Group）** 四级纵深隔离（PostgreSQL `FORCE RLS`）。经销商角色（P5/P6/P7/P12）严格限定在所属经销商 `party_id`（会话变量 `app.dealer_id`）内；**技师（P6）严禁看到商业返利与采购价**，外协技师（`is_subcontractor = true`）仅可见被指派工单的设备与采集表单。
- **采集端与审批端彻底分离**：审批端（P1/P10）追求高信息密度与严谨四眼留痕；现场采集端（P6）追求极简离线容错与人性化现场语境留存（文字/语音转写），两者通过 `SYSTEM_AGENT` 异步证据管线衔接。

### 核心辨析：设备原厂（Host OEM）vs. 核心外购件原厂（Tier-1 Component OEM）的功能边界

| 对比维度 | 设备原厂（Host Equipment OEM） | 核心外购件原厂（Tier-1 Component OEM / Pass-Through Vendor） |
| :--- | :--- | :--- |
| **系统身份** | SaaS 核心租户与买单方（`Tenant`） | 非租户、外部代位追偿协作方（`EXTERNAL_PARTNER`） |
| **使用的功能模块** | 全部六大模块（协议、账本、资产/BOM、理赔、RMA、结算） | **仅用代位追偿接收**（脱敏证据包 + 回传追偿结果） |
| **商业与财务可见性** | 可见经销协议、返利阶梯、结算净价、人工覆写与 ERP 凭证 | **严禁可见**经销返利、独家配额、主机厂结算价与极寒人工覆写额 |
| **典型动作** | 签协议、管配额、审 SRT、批覆写、验 RMA、开 Credit/Debit Memo | 接收 `SUB-KB-9921` 等追偿证据包、核对部件 SN 与小时表、确认回款状态 |
| **Phase 1 接入形态** | 全功能 Web 桌面端（`5179`） | 免登录导出包 / 邮件（中期开放只读追偿门户或 API/EDI） |

---

## 二、资深架构师视角：对已有领域模型与 DDL 的 8 大深度反思

逐行审视 `02-phase1-mvp-domain-model.md` 与 `04-postgresql-ddl-draft.sql` 后，可以确认原模型在 **Append-only 交易账本、双维度质保时钟、版本化规则 JSON 快照、Phase 2 3D/IoT 预留位** 四个核心决策上是扎实的；但如果直接按原 DDL 投入生产研发，会在以下 **8 个关键位置** 踩坑：

### 反思 1：缺失多方主体身份与访问边界模型（OFBiz `Party` 缺位）
- **现状问题**：初版 DDL 仅有 `tenant_id` 与孤立的经销商表，没有任何用户/账号/角色表，`warranty_claims.reviewed_by` 退化为裸字符串 `VARCHAR(128)`。
- **生产风险**：无法支撑 Dealer Portal（P5/P7）与技师移动端（P6），无法做严格的行级安全隔离（PostgreSQL RLS），也无法按组织角色控制字段可见性（如对技师隐藏结算金额）。
- **修正方案（OFBiz Party × Security 对齐）**：采用 Apache OFBiz `Party` + `Security` 模型——`parties`（含 `party_class` 支撑零子查询无环 RLS）、时态 `party_roles`、纯净时态 `party_relationships`（仅表达组织/外协/渠道关系）、`user_logins`（五态生命周期 + `superseded_by_user_login_id` 合并链）及独立 RBAC 授权表 `user_login_security_groups`（承载 `security_group_code`、`scope_party_id`、`can_view_pricing` 与 `max_override_amount`；跨租户 `PLATFORM_OPS` 与登录路由收口至 `04b` 的 `platform_user_tenant_bindings`），所有审批、提交、覆写动作均强外键引用 `user_login_id`。
- **进一步深度反思（第三人称旁观者视角）**：对照《不要用“我”的视角去设计核心模型》，当前 `04`（原厂视角）与 `04c`（总代视角）仍残留 `app.dealer_id`、`parties.party_class`、`trade_order_pairs` 以及 20 处 `*_user_login_id` 混杂业务执行人与操作审计人等 5 处第一人称疤痕，完整剖析与 P0/P1/P2 演进路线见 [`45-third-person-party-modeling-principles-and-reflection.md`](./45-third-person-party-modeling-principles-and-reflection.md)。

### 反思 2：经销协议版本（Amendment）与质保政策快照（Warranty Policy）耦合过紧
- **现状问题**：初版 `sales_transactions` 和 `warranty_claims` 直接外键指向特定版本的协议行，且 `approved_labor_rate`、`travel_fee_cap` 写死在协议头表里。
- **生产风险**：
  1. **年中补充协议割裂财年台账**：若 FY26 年中签了补充条款调整人工费率，按原模型必须新建协议主档，会导致同一财年的 `annual_quotas` 与 `sales_transactions` 被割裂在两个协议 ID 下，无法自然汇总。
  2. **质保适用“交付时条款”而非“报修时返利协议”**：一台 2024 年交付的机器在 2026 年报修，质保期与排除项受 2024 年交付时的质保政策约束，但现场人工费率可能适用 2026 年现行服务协议——混用一个协议 ID 必然导致算账错乱。
- **修正方案（V4.0/V4.1 OFBiz 对齐）**：
  - 采用 OFBiz `Agreement` 体系，拆为 **合同主档（`agreements`）** + **生效版本切片（`agreement_versions`）** + **规范化条款（`agreement_terms`）** + **地理适用（`agreement_geographical_appls`）**，年度考核（`annual_quotas`）与交易流水挂在主档上，计算时按 `tx_date` 路由到对应生效版本；
  - 将 **质保政策快照（`asset_warranty_coverages`）** 独立绑定到每台 `fixed_assets` 的启保事件，彻底解耦「采购返利周期」与「设备质保周期」。

### 反思 3：人工覆写（Human Override）与经销商申诉（Dispute）未建模为一等公民
- **现状问题**：原型中设计了极具“人味”的 **极寒腐蚀例外人工覆写开关（+\$142.50 CAD）**，但初版 DDL 完全没有对应的结构化模型，只有 `review_comment TEXT`。
- **生产风险**：财务审计时无法结构化拆分「规则引擎确定性核定额」与「人工特批溢价额」；无法实施分级审批权限（例如：理赔经理特批上限 \$250，超额需总监二次复核）。
- **修正方案**：新增 Append-only 不可变表 **`claim_adjudication_overrides`**（记录 `base_amount`、`override_delta`、`reason_code`、`policy_ref`、`approved_by_user_login_id`、`second_approved_by_user_login_id`、`requires_second_signoff`），数据库强制四眼约束与防篡改触发器。

### 反思 4 & 5：外购件穿透追偿（Subrogation）与 RMA 旧件验真需要行项目级解耦与双向单据
- **现状问题**：初版把 `ROUTED_TO_ENGINE_OEM` 当作整张工单的互斥状态，且仅在工单表放了两个平铺 RMA 字段。
- **生产风险**：油田现场一张工单常混合主机厂直赔件与外购件原厂追偿件（如 Kubota/Kohler/ComAp）；且退件既包含「经销商→OEM 退旧件」，又包含「OEM→外购件原厂追偿退件」，还必须记录仓库三态验真（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`）及逾期/假件扣回。
- **修正方案（V4.0/V4.1 OFBiz Return）**：行项目 `claim_line_items` 粒度标记 `adjudication_status = 'PASS_THROUGH'` + `pass_through_oem_party_id`，并独立拆出 OFBiz 规范的 **`return_headers`**（双向 `CUSTOMER_RETURN` 与 `VENDOR_RETURN`）+ **`return_items`**（OEM 独占写的三态验真与归因约束）；V4.1 进一步在 RLS 层彻底阻断经销商读取 OEM 内部 `VENDOR_RETURN`。

### 反思 6：财务结算凭证被写死为正向 `CreditMemo`，缺少反向冲抵（Debit Memo）与时态汇率
- **现状问题**：初版表约束 `CHECK (amount > 0)`，且未存储交易币种与结算币种的时态汇率快照。
- **生产风险**：年底大额退货跌档追回（Tier Clawback）或 RMA 逾期/假件扣回需要开具负向 **Debit Memo**；美加跨境业务（USD 协议 + CAD 现场人工费）缺少汇率锁会导致对账差额。
- **修正方案（V4.0/V4.1 OFBiz Invoice × UomConversionDated）**：升级为不可变 **`settlement_documents`**（统一 `CREDIT_MEMO` / `DEBIT_MEMO` / `REBATE_ACCRUAL` + `reversed_doc_id`），联动 OFBiz **`uom_conversions_dated`** 永久冻结 `fx_rate_snapshot`。

### 反思 7：忽略了「自持租赁设备池启保」与「销售经销商 ≠ 维修经销商（异地联保）」
- **现状问题**：初版资产表只有单一归属字段，且假设设备二次销售给终端客户才进入 `IN_SERVICE`。
- **生产风险**：PowerHaus 作为设备租赁商，设备转入自持租赁设备池（`IN_RENTAL_FLEET`）当天即开始高强度运转；且油田设备跨省作业极普遍，A 经销商售出的设备常由 B 经销商异地维修并收款。
- **修正方案**：
  - `fixed_assets` 拆分为 `selling_dealer_party_id`（归属销售业绩与返利）与 `current_custodian_dealer_party_id`（当前托管/租赁方）；
  - `warranty_claims` 显式记录 `servicing_dealer_party_id`（实际干活并收 Credit Memo 的维修方）；
  - 资产状态机补充 `IN_RENTAL_FLEET`，与 `IN_SERVICE` 同等触发启保时钟。

### 反思 8：静态「成品/零件」拆表、3D/BOM 强耦合与双套二进制表冗余（已升级为 V4.0/V4.1）
- **现状问题**：早期草案把整机与配件静态拆表并在无 3D/无 BOM 时阻塞报修；R17–R19 虽然实现了 PG 原生存储，但存在两套重复的二进制分表。
- **修正方案（V4.0/V4.1 OFBiz Product × Content）**：
  1. 统一 **`products`**（含 `specs_json`、`pass_through_oem_party_id`，不设成品/零件枚举）+ 可选多对多时态有向图 **`product_assocs`**（含 `uom_code`、`callout_code`、`mesh_binding_json`）；
  2. 合并为单一 OFBiz **`data_resources`** + **`data_resource_blobs`**（`OtherDataResource` 1:1 `BYTEA` `STORAGE EXTERNAL` + `SHA-256 ETag`，零 S3 依赖），由 `product_contents` 与 `claim_contents` 统一挂载 3D `.glb`、协议 PDF 与现场照片/语音；
  3. 松绑 **`standard_repair_times`** 与 **`claim_line_items`**（支持 `WHOLE_UNIT` / `UNCATALOGED` + 协议 `fallback_policy`），实现 L0→L3 渐进增强，无 3D/无 BOM 亦可 100% 跑通全流程。

---

## 三、V5.4（R39）领域模型架构（单一限界上下文内的 6 大模块 + 平台运行与集成层）

基于上述反思、Apache OFBiz 规范对齐与 `FreshFruitAndVegetableTraceability`（OFBiz + DDDML）深度考古实践，FieldTwin 整体仍是**同一个维护统一概念完整性的限界上下文**；在此边界内划分为 **6 个核心模块 + 4 张 AI/集成平台表（83 张租户表 + `tenants` = 84 张表，算式 `1 + 8 + 9 + 2 + 40 + 16 + 4 + 4 = 84`）**：

1. **身份与组织边界（OFBiz Party × Security × ContactMech，8 张租户表）**：`parties`, `party_roles`, `party_relationships`, `user_logins`, `user_login_security_groups`, `party_identifications`, `contact_mechs`, `party_contact_mechs`
2. **协议、层级区域与商业规则（OFBiz Agreement × Geo，9 张租户表）**：`geos`, `geo_assocs`, `geo_points`, `agreements`, `agreement_versions`, `agreement_terms`, `agreement_product_appls`, `agreement_geographical_appls`, `warranty_policy_templates`
3. **业绩与配额账本（Transaction & Quota Ledger，2 张租户表）**：`annual_quotas`, `sales_transactions`（Append-only）
4. **统一内容、产品目录与特性、价格、供应商、场所拓扑、批次、调拨盘点、序列化资产、托管分配、维保工单派工/状态/计划备件与工时领料（40 张租户表）**：`data_resources`, `data_resource_blobs`, `products`, `product_categories`, `product_category_members`, `product_features`, `product_feature_appls`, `good_identifications`, `product_contents`, `product_assocs`, `product_prices`, `supplier_products`, `standard_repair_times`, `product_maints`, `facilities`, `facility_assocs`, `facility_contact_mechs`, `facility_parties`, `facility_locations`, `product_facilities`, `lots`, `fixed_assets`, `party_fixed_asset_assignments`, `inventory_items`, `physical_inventories`, `inventory_item_variances`（Append-only）, `inventory_transfers`, `fixed_asset_idents`, `fixed_asset_registrations`, `asset_warranty_coverages`, `fixed_asset_meters`, `fixed_asset_geo_points`, `work_efforts`, `work_effort_party_assignments`, `work_effort_statuses`（Append-only）, `work_effort_good_standards`, `time_entries`, `fixed_asset_maints`, `item_issuances`, `inventory_item_details`（Append-only）
5. **质保理赔、干系人、状态流水、覆写、双向 RMA 与物流发运收货（OFBiz CustRequest × Return × Shipment × Receipt，15 张租户表）**：`rule_evaluation_logs`（Append-only）, `warranty_claims`, `claim_line_items`, `claim_contents`, `claim_adjudication_overrides`（Append-only）, `cust_request_parties`, `cust_request_statuses`（Append-only）, `return_headers`, `return_items`, `shipments`, `shipment_items`, `shipment_route_segments`, `shipment_statuses`（Append-only）, `shipment_receipts`（Append-only）, `return_statuses`（Append-only）
6. **财务结算、时态汇率、单据发号器与运营告警（OFBiz Invoice × UomConversionDated × Sequence × CommunicationEvent，4 张租户表）**：`uom_conversions_dated`, `document_number_generators`, `settlement_documents`（Append-only）, `communication_events`
7. **AI 运行态审计与外部集成暂存/外发层（Platform Runtime & Integration，4 张租户表）**：`agent_runs`（含 HITL `reviewed_by_user_login_id`/`reviewed_at`）, `integration_import_batches`, `integration_staging_rows`, `erp_sync_outbox`（第 12 张 `row_version` 乐观锁表）

```mermaid
erDiagram
    Tenant ||--o{ Party : "owns_parties"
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
    AgreementVersion ||--o{ AgreementProductAppl : "sku_net_prices"
    Geo ||--o{ GeoAssoc : "contains_regions"
    Geo ||--o{ AgreementGeoApplic : "scopes_territory"
    Geo ||--o{ Facility : "locates_facility"
    GeoPoint ||--o{ Facility : "locates_pad"
    GeoPoint ||--o{ FixedAssetGeoPoint : "tracks_gps"
    AgreementVersion ||--o{ AgreementGeoApplic : "exclusive_geos"
    Agreement ||--o{ AnnualQuota : "tracks_period"
    Agreement ||--o{ SalesTransaction : "records_ledger"

    DataResource ||--o| DataResourceBlob : "pg_bytea_1to1"
    Product ||--o{ ProductCategoryMember : "categorized_by"
    ProductCategory ||--o{ ProductCategoryMember : "groups_products"
    Product ||--o{ ProductFeatureAppl : "has_features"
    ProductFeature ||--o{ ProductFeatureAppl : "applied_to"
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

    Facility ||--o{ FacilityAssoc : "hub_to_truck_topology"
    Facility ||--o{ FacilityContactMech : "multi_purpose_contact"
    ContactMech ||--o{ FacilityContactMech : "bound_to_facility"
    Facility ||--o{ FacilityParty : "staff_and_inspectors"
    Party ||--o{ FacilityParty : "operates_facility"
    Facility ||--o{ FacilityLocation : "structured_bins"
    Facility ||--o{ ProductFacility : "min_stock_rules"
    Facility ||--o{ FixedAsset : "hosts_at_site"
    Facility ||--o{ InventoryItem : "stocks_parts"
    Lot ||--o{ InventoryItem : "tracks_recall_batch"
    Product ||--o{ InventoryItem : "stocked_sku"
    InventoryItem ||--o{ PhysicalInventory : "cycle_count"
    PhysicalInventory ||--o{ InventoryItemVariance : "append_only_variance"
    InventoryItem ||--o{ InventoryTransfer : "transfers_to_truck"
    InventoryItem ||--o{ ItemIssuance : "issues_to_maint"
    InventoryItem ||--o{ InventoryItemDetail : "append_only_ledger"
    InventoryTransfer ||--o{ InventoryItemDetail : "traces_transfer"
    ItemIssuance ||--o{ InventoryItemDetail : "traces_issuance"

    FixedAsset ||--o{ PartyFixedAssetAssignment : "custody_history"
    FixedAsset ||--o{ FixedAssetIdent : "multi_serials"
    FixedAsset ||--o{ FixedAssetRegistration : "compliance_certs"
    FixedAsset ||--o{ FixedAssetGeoPoint : "gps_history"
    FixedAsset ||--|{ AssetWarrantyCoverage : "locks_policy_snapshot"
    FixedAsset ||--o{ FixedAssetMeter : "logs_meters"
    FixedAsset ||--o{ FixedAssetMaint : "logs_pdi_and_pm"
    FixedAsset ||--o{ WorkEffort : "field_work_orders"
    WorkEffort ||--o{ WorkEffortPartyAssignment : "assigns_tech"
    WorkEffort ||--o{ WorkEffortStatus : "append_only_we_status"
    WorkEffort ||--o{ WorkEffortGoodStandard : "planned_parts"
    WorkEffort ||--o{ TimeEntry : "actual_labor_hours"
    FixedAssetMaint ||--o{ ItemIssuance : "consumes_parts"

    FixedAsset ||--o{ WarrantyClaim : "subject_of"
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
    ReturnHeader ||--o{ Shipment : "ships_rma_cores"
    Shipment ||--o{ ShipmentRouteSegment : "carrier_tracking"
    Shipment ||--o{ ShipmentStatus : "append_only_ship_status"
    ReturnHeader ||--o{ ShipmentReceipt : "append_only_receipt"
    ShipmentReceipt ||--o{ InventoryItemDetail : "traces_receipt"
    ReturnHeader ||--o{ ReturnStatus : "append_only_rma_status"

    WarrantyClaim ||--o{ SettlementDocument : "settles_via"
    UomConversionDated ||--o{ SettlementDocument : "locks_fx_snapshot"
    RuleEvaluationLog ||--o{ SettlementDocument : "audits"
    SettlementDocument ||--o| ErpSyncOutbox : "syncs_to_erp"
    Tenant ||--o{ AgentRun : "audits_ai_runs"
    Tenant ||--o{ IntegrationImportBatch : "stages_erp_imports"
    IntegrationImportBatch ||--|{ IntegrationStagingRow : "validates_rows"
    Tenant ||--o{ DocumentNumberGenerator : "issues_doc_nos"
    Party ||--o{ CommunicationEvent : "receives_alerts"
```

---

## 四、务实落地建议：Phase 1 MVP 必改项 vs Phase 2 演进项

为了避免过度设计拖慢 MVP 交付，建议按「现在不动以后返工成本极高」的原则做分层取舍：

### 已纳入 Phase 1 MVP 并落地至 V5.4（R15–R35 Apache OFBiz × FFV × R33 第一性原理加固）DDL（低成本、防返工）
1. **全面对齐 Apache OFBiz 规范模型，零重复造轮子（R20）**：
   - **OFBiz Party**：`parties` + `party_roles` + `party_relationships` + `user_logins` 统一承接 OEM、经销商、外购件原厂（`COMPONENT_OEM`）、终端用户与系统 Agent；
   - **OFBiz Agreement**：`agreements` + `agreement_versions` + `agreement_terms` + `agreement_product_appls` + `agreement_geographical_appls`，用结构化条款、SKU 专属协议净价与独家地理适用表替代散落字段；
   - **OFBiz Content × Product × FixedAsset**：统一 `data_resources` × `data_resource_blobs`（1:1 PG `BYTEA` `STORAGE EXTERNAL` 零 S3，覆盖 3D `.glb`、协议 PDF 与现场照片/语音），`products` + `product_categories`/`product_category_members` + `product_features`/`product_feature_appls` + `product_contents` + `product_assocs` 实现 L0→L3 渐进增强，`fixed_assets`（含 `parent_fixed_asset_id`）+ `fixed_asset_idents` + `fixed_asset_meters` 替代自造单表；
   - **OFBiz Return（双向 RMA）与时态 FX**：`return_headers`（`CUSTOMER_RETURN` / `VENDOR_RETURN`）+ `return_items`（四态验真）从 `claim_line_items` 正式抽离，`uom_conversions_dated` 为跨币种结算提供时态汇率基准。
2. **拆分 `selling_dealer_party_id`、`current_custodian_party_id` 与 `servicing_dealer_party_id`**，并在资产状态机补上 `IN_RENTAL_FLEET`，同步补齐跨商联保无环 DAG RLS 与移动端 `client_submission_id` 离线幂等去重（覆盖 `warranty_claims`、`fixed_asset_meters`、`claim_contents`）。
3. **新增 `claim_adjudication_overrides` 结构化表**，将「规则引擎基线金额」与「人工特批覆写额」彻底拆开落库，并挂载 `prevent_ledger_mutation()` 不可变触发器与四眼原则 `CHECK`（`second_approved_by_user_login_id <> approved_by_user_login_id`）。
4. **将 `credit_memos` 泛化为 `settlement_documents`**（支持 `CREDIT_MEMO` / `DEBIT_MEMO` / `REBATE_ACCRUAL` 及 `fx_rate_snapshot`），与 `sales_transactions`、`rule_evaluation_logs`、`claim_adjudication_overrides` 等全量账本/审计表统一防篡改。
5. **V4.2（R22）FFV × OFBiz 考古新增 3 张高价值规范表**：以 **`good_identifications`**（OFBiz `GoodIdentification`）取代非规范化的 `products.alt_identifiers_json`；引入 **`facilities`**（OFBiz `Facility`）统一建模 OEM 质检仓、经销商堆场与井场工地；引入 **`document_number_generators`** 统一承接 8 类业务单据租户级顺序发号（V5.1 扩展 `WORK_EFFORT`、`SHIPMENT`）。
6. **V4.3（R23）FFV 深度考古补闭环（+3 张核心规范表与状态完善）**：新增 **`geos` + `geo_assocs`**（OFBiz 层级区域图谱）与 **`inventory_items`**（OFBiz `InventoryItem`），补齐 `COMPONENT_OEM_RETURN_DOCK` 与 `INSPECTION_ON_HOLD`。
7. **V4.4（R24）OFBiz `FixedAssetMaint` + FFV 乐观锁写契约**：新增 `fixed_asset_maints` 闭合 PDI 启保与 `>500h` 预防性维保核验缺口；确立 `row_version` 乐观并发锁与 `412 vs 409` 写契约纪律。
8. **全库 83 / 83 张租户表启用状态机级读写分离三层 PostgreSQL `FORCE RLS`（V5.4+ 第三人称无环 DAG）**：统一使用 `app.tenant_id` 与 `NULLIF(current_setting('app.scoped_party_id', true), '')` 会话 GUC，共计 `332` 条离散 `SELECT/INSERT/UPDATE/DELETE` 策略（`0 FOR ALL`）：读隔离 `13 Tier A + 53 Tier B + 17 Tier C = 83`；写权限 `54 租户内部独占写 + 23 合作方/收件方受控写 + 6 现场追加 = 83`；`data_resources` 新增 `OEM_INTERNAL` 作用域隔离原厂导入文件；`APPEALED` 窗口拆分（允许 `claim_contents`/`data_resources` 追加证据，禁止改写 `claim_line_items`）；**12 个守卫触发器**（11 张只追加账本 `prevent_ledger_mutation()` + `warranty_claims` `guard_warranty_claim_dealer_mutation()`）；**12 张可变聚合表**启用 `row_version` 乐观锁。
9. **V4.6（R26）OFBiz `GeoPoint` / `ProductMaint` / `FixedAssetGeoPoint` / `PartyIdentification` / `FixedAssetRegistration` / `InventoryItemDetail` + `CommunicationEvent`**：归一化井场/资产 GPS 坐标、250h/500h/1000h PM 模板、法定税务/安全证照与不可变库存明细账，规范化跨角色沟通告警，全部 B-Tree 索引 100% `tenant_id` 前导。
10. **V4.7（R27）OFBiz `ContactMech` / `PartyContactMech` / `FacilityLocation` / `ProductFacility` / `ReturnStatus`**：补齐 B2B 多用途联系机制、结构化仓库货位层级、仓库级安全库存考核阈值及 RMA 退件不可变状态流水。
11. **V4.8（R28）OFBiz `ProductPrice` / `SupplierProduct` / `FacilityContactMech` / `ItemIssuance` / `CustRequestStatus`**：消除单列成本与供应商外键局限，以 `ItemIssuance` 闭合「库存 → 维保 → 流水」证据链，以 `CustRequestStatus` 建立索赔状态不可变审计流水，并通过 Tier B RLS 物理隔离原厂内部成本与上游采购底价。
12. **V4.9（R29）OFBiz `Lot` / `FacilityParty` / `InventoryTransfer` / `CustRequestParty` / `ShipmentReceipt`**：以 `Lot` 替代裸字符串批次号；以 `FacilityParty` 明确仓库与 RMA 质检员时态授权；以 `InventoryTransfer` 打通总仓 → 流动工程车调拨闭环；以 `CustRequestParty` 固化索赔多方干系人分工；以 `ShipmentReceipt` 固化 RMA 验真收货数量。
13. **V5.0（R30）OFBiz `AgreementProductAppl` / `ProductCategory` / `ProductCategoryMember` / `FacilityAssoc` / `PhysicalInventory` / `InventoryItemVariance`**：新增协议版本级 SKU 专属协议净价与返利资格表；以规范层级产品分类树替代散落硬编码标签；以 `FacilityAssoc` 建模总仓 ↔ 流动工程车/井场场所拓扑；以 `PhysicalInventory` × `InventoryItemVariance` 闭合 `$75K` 备件周期盘点盈亏审计并挂接 `inventory_item_details.physical_inventory_id`。
14. **V5.1（R31）OFBiz `ProductFeature` / `ProductFeatureAppl` / `WorkEffort` / `TimeEntry` / `Shipment` / `ShipmentItem` / `ShipmentRouteSegment` / `ShipmentStatus`**：以结构化 `ProductFeature` 表达极寒包与电压配置；以 `WorkEffort × TimeEntry`（`assetmaint` 规范）打通维保任务、技师实耗工时、领料与核赔闭环；以 `Shipment` 家族与第 10 张只追加账本表 `shipment_statuses` 补齐头程与 RMA 退回物流链路，且 `work_efforts`、`shipments` 纳入 `row_version` 乐观锁契约。
15. **V5.2（R32）OFBiz `PartyFixedAssetAssignment` / `WorkEffortPartyAssignment` / `WorkEffortStatus` / `WorkEffortGoodStandard`**：以时态托管分配表记录租赁与外协保管历史；以 `WorkEffort` 派工、只追加状态轨迹（第 11 个 `prevent_ledger_mutation()` 触发器）与计划备件清单打通计划-实领-索赔三方核对闭环；同时明确暂缓 `AgreementRole`、`ShipmentPackage`、`ReturnAdjustment` 与完整 `OrderHeader`/`Invoice`/`Quote` 体系以防过度工程化。
16. **V5.3–V5.4（R34–R35）R33 第一性原理补齐与空杯安全加固（82 表，Schema `v1.1.0`）**：完整保留 V5.2 OFBiz 78 表基线，增量落地 `clause_provenance_json`、`agent_runs`（含 HITL `reviewed_by_user_login_id` / `reviewed_at`）、`integration_import_batches` & `erp_sync_outbox`（复合外键 + `UNIQUE (tenant_id, doc_id)` + 第 12 张 `row_version` 表）、`OEM_INTERNAL` 作用域、`guard_warranty_claim_dealer_mutation()` 第 12 个守卫触发器、`APPEALED` 申诉状态机及规则 Schema `v1.1.0`，并将双轨返利、Spring Breakup 权重、例外边界与条款溯源签批全面落地至前端交互工作台。
17. **V5.4（R36–R39）零 LLM 确定性规则引擎与可运行 Stdio JSON-RPC 2.0 MCP Server 闭环**：在 `src/domain/rule-engine/` 与 `src/domain/mcp/` 落地单一事实源纯 TypeScript 确定性规则引擎（覆盖双轨阶梯返利、`min_units` 封顶、Spring Breakup 季度配额、`stock_grace_limit_months` 库龄惩罚、Fail-Closed 例外与 `>500h` PM 门禁、多原厂穿透名称精准路由、`max_round_trip_km` 400 km 差旅里程上限、缺失 SRT 双分支）及零依赖 Stdio MCP Server（`npm run mcp:server`，拦截 Agent 直激 `ACTIVE` 与直批终态），配备 `21/21 npm test` 回归套件。

### 留待 Phase 1.5 / Phase 2 演进（刻意克制，预留外键与扩展位即可）
1. **核心外购件原厂自动 API/EDI 追偿对账**：Phase 1 已通过 `return_headers (VENDOR_RETURN)`、`supplier_products`、`shipments`/`shipment_receipts` 与 `claim_line_items.adjudication_status = 'PASS_THROUGH'` 落库追偿记录并支持导出脱敏 ZIP 包；Phase 2 再接入外部 EDI/回款自动核销。
2. **自动定时逾期 RMA Debit Memo 批处理**：Phase 1 已在 `return_headers` / `return_items` / `shipments` / `shipment_receipts` / `return_statuses` 落库 `rma_due_date`、承运段追踪号、收货验真量与四态验真状态；Phase 2 增加定时作业自动生成逾期扣回借项单。
3. **IoT 遥测自动写表与实时预警**：Phase 1 已具备 `fixed_asset_idents`、`fixed_assets.parent_fixed_asset_id`、`fixed_asset_geo_points`、多表计 `fixed_asset_meters` 与 `comeback_window_days`/`comeback_window_hours`（60d/200h）确定性返修拦截；Phase 2 接入 IoT 网关实现小时表与故障码自动采集。
4. **OFBiz 其余重量级子系统（刻意延后至 Phase 2）**：细粒度装箱明细 `ShipmentPackage`/`ShipmentPackageContent`、完整制造工艺路线 `WorkEffortInventoryAssign`、`FacilityGroup`、原厂 ERP `OrderHeader`/`Invoice`/`AcctgTrans` 总账及运行时 `status_valid_changes` 表，避免在 MVP 阶段过早引入多余连接复杂度或替代宿主 ERP。
