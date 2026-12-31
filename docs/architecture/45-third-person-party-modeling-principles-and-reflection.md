# 第三人称领域建模原则与 FieldTwin 数据模型深度反思

> **思想来源**：提炼自《不要用“我”的视角去设计核心模型》（*使用 DSL 实现领域驱动设计 · 找回敏捷的软件设计*），结合《数据模型资源手册（卷 1）》与 Apache OFBiz 核心模型，对 FieldTwin 的 `04` / `04b` / `04c` DDL 进行一次“空杯视角”的全面审视与反思，并将 **P0 + P1 + P2 全部落地**，演进至 **100 表 + 1 脱敏视图**（`04` 84 核心表 + `04b` 2 控制面表 + `04c` 14 V6.0 增量表 + 1 视图）。

---

## 一、核心建模原则：为什么必须有 `Party` 这个抽象？

`Party` 绝不仅仅是为了“把个人和公司放进同一张表”，它的真正威力在于**彻底切换领域建模的叙事视角**：

### 1. 放弃第一人称（“我” / UI 视角），切换到第三人称旁观者视角
- **第一人称建模的陷阱**：软件开发者往往不自觉地代入当前业务使用者（“我”）的视角，也就是 UI 驱动建模——于是订单被硬拆成“我的销售订单”和“我的采购订单”，发票被拆成“销售发票”和“采购发票”，发货单被拆成“销售发货”和“采购收货”。
- **演化必然撞墙**：只要商业模式发生演化——例如从“先采后卖”增加 **Dropship（直运）**，或像 FieldTwin 这样从 **原厂直营（`DIRECT_OEM`）** 演进到 **总代双盲隔离（`MASTER_DISTRIBUTOR`）** 与 **独立经销商自用（`DEALER_OPERATOR`）**——写死“我”是谁的表结构立刻捉襟见肘，只能被迫叠建并行表或在代码里硬写胶水逻辑。
- **第三人称解法**：建模者应把自己当成**与业务各方毫无关系的客观旁观者**，只如实记录“甲方、乙方、丙方之间发生了什么”。在“买家”眼里是采购单、在“卖家”眼里是销售单，在旁观者眼里它只是**同一张交易单据**，只是参与各方扮演的 `RoleType` 不同。

### 2. 让 `User` 从核心业务模型中消失
- `User`（`UserLogin`）只是**操作软件的人类账号或程序接口凭证**，而非业务流程的参与者。
- 业务流程中存在大量**根本不登录系统**的参与方（上游制造厂、核心外购件原厂、终端施工工地、被服务经理代录工单的外协技师或签收人）。一旦把业务主体建模成“用户”的子类型，或把业务执行人外键绑死到 `user_login_id`，就会被迫为不登录系统的外部方或现场人员硬造账号。
- **铁律**：除非在做“用户与鉴权系统”，否则核心业务事实表应围绕 **`Party`** 建模；`UserLogin` 只负责**身份认证、RBAC 授权与系统操作审计（谁按了按钮）**。

### 3. OFBiz `Party` 核心五件套的精准分工

| 核心概念 | 客观语义 | 常见误区 / 边界红线 |
| :--- | :--- | :--- |
| **`Party`（业务实体）** | 参与业务流程的自然人、法人、部门、团队或自动代理，**不含“相对我是谁”的立场**。 | 不要把业务实体的外部自然标识（护照号、税号、手机号）直接当主键。 |
| **`PartyIdentification`（实体标识）** | 一个 `Party` 可拥有多种类型的法定/外部标识（税号、安全资质、驾照、手机号等），且可随时间变更或续期。 | 外部标识会换、会过期，不能替代稳定的 `party_id`。 |
| **`RoleType` & `PartyRole`（业务角色）** | 一个 `Party` 在商业生态中可同时或先后扮演多个业务角色（如既是 `DEALER`，又是 `RENTAL_HOUSE` 与 `SERVICING_DEALER`），与 `Party` 是多对多关系。 | **严禁混淆业务 `RoleType` 与权限管理的 `Role`（权限集 / `SecurityGroup`）**；前者描述客观商业身份，后者描述系统操作权限。 |
| **`*Role` 单据/资产上下文关联** | 如 `OrderRole`、`InvoiceRole`、`CustRequestParty`、`PartyFixedAssetAssignment`：在**具体一张单据或一台资产的语境下**记录哪个 `Party` 扮演了什么角色（如下单方、收货方、托管方、维修方）。 | 避免在主表把特定业务角色焊死成硬编码列名（除非明确作为只读查询/隔离投影）。 |
| **`PartyRelationship`（实体关系）** | 客观记录 `party_id_from (role_from)` 与 `party_id_to (role_to)` 在 `[from_date, thru_date]` 时间段内的雇佣、外协、分销或合作关系。 | 不应把 RBAC 权限集、价格可见性或审批金额上限塞进 `PartyRelationship`。 |

> **关于冗余字段（如 `PrimaryRoleTypeId`）的克制原则**：当绝大多数场景下只需查询某 `Party` 的主要角色时，可将其作为类似 CQRS 读模型的**查询/隔离投影属性**维护，但绝不可让它反客为主、替代 `PartyRole` 成为唯一事实源。

---

## 二、以「第三人称」为镜：深度反省 FieldTwin 现有数据模型（`04` / `04b` / `04c`）

用上述原则逐表审计 FieldTwin 当前的 `04-postgresql-ddl-draft.sql`（83 表）、`04b-platform-control-plane-ddl-phase2.sql`（2 表）与 `04c-v6-modular-telemetry-agency-trade-ddl.sql`（13 表 + 1 视图），可以发现一个非常深刻的结构性现实：

> **FieldTwin 虽然引入了 OFBiz 的 `Party` 表名体系，但底层契约仍残留「双重第一人称分裂」**：
> - `04` 核心 DDL 是站在 **“我 = 设备原厂（Host OEM）”** 的视角设计的；
> - `04c` V6.0 增量 DDL 是站在 **“我 = 总代（Master Distributor）”** 的视角设计的。

### 已做对的第三人称基线（继续坚持）
1. **双主体客观建模**：`agreements`（`party_id_from` / `party_id_to`）、`return_headers`（`from_party_id` / `to_party_id`）、`shipments`（`from_party_id` / `to_party_id`）、`party_relationships`、`cust_request_parties`、`party_fixed_asset_assignments`、`work_effort_party_assignments` 均已遵循第三人称双主体范式。
2. **`RoleType` 与 `SecurityGroup` 已彻底解耦**：`user_login_security_groups` 已从 `party_relationships` 独立拆出，跨租户 `PLATFORM_OPS` 与登录路由已收口至 `04b` 的 `platform_user_tenant_bindings`，与文章“业务角色 ≠ 权限集”的原则完全一致。
3. **`PartyIdentification` 与 `PartyRole` 已时态化**：支持税号/安全资质续期核验与多角色生效周期追溯。

### 必须正视的 5 处第一人称结构性疤痕

#### 疤痕 1：`parties.party_class` 写死了“原厂立场”，且混杂了“本体”与“角色”
- **现状**（`04`）：`party_class IN ('OEM_TENANT', 'DEALER', 'COMPONENT_OEM', 'END_USER', 'HUMAN_USER', 'SYSTEM_AGENT')`。
- **问题**：
  1. `OEM_TENANT` 隐含假设“租户一定是原厂”。在 V6.0 `MASTER_DISTRIBUTOR`（总代为租户，整机厂为外部上游）或 `DEALER_OPERATOR`（经销商自用）模式下，租户主体没有合法分类，只能硬借壳 `OEM_TENANT`；
  2. `HUMAN_USER` / `SYSTEM_AGENT` 是实体**本体**（已由 `party_type_id` 表达），而 `DEALER` / `COMPONENT_OEM` / `END_USER` 是相对租户的**商业角色**（应由 `party_roles` 表达），两者混在同一枚举里。
- **改进方向**：去除写死原厂立场的 `OEM_TENANT`；将 `party_class` 降级/重构为中立的隔离投影属性（或由 `tenants.principal_party_id` + `party_roles` 推导），保持本体（`party_type_id`）与角色（`party_roles`）正交。

#### 疤痕 2：RLS 会话变量 `app.dealer_id` 与 `OEM_INTERNAL` 假设“只有一类外部受限方”
- **现状**（`04`）：82 张租户表的 `FORCE RLS` 统一用 `NULLIF(current_setting('app.dealer_id', true), '') IS NULL` 判断是否为内部管理员（OEM），`data_resources.resource_scope` 也命名为 `OEM_INTERNAL`。
- **问题**：在 V6.0 双盲代理隔离模式下，租户同时面对**下游经销商**和**上游原厂 A / 原厂 B**两类互不信任的外部受限方。上游原厂登录只读视角时，若复用 `app.dealer_id` 则语义失真；在 `DEALER_OPERATOR` 模式下，`app.dealer_id IS NULL` 甚至变成“经销商内部”，语义彻底倒挂。
- **改进方向**：将 RLS 会话 GUC 抽象为第三人称中立契约——**`app.tenant_id` + `app.scoped_party_id` + `app.access_scope`（`TENANT_INTERNAL` / `EXTERNAL_SCOPED`）**，并将 `OEM_INTERNAL` 重命名为 **`TENANT_INTERNAL`**。

#### 疤痕 3：`04c` 的 `trade_order_pairs` 与 `upstream_warranty_submissions` 复现了「销售单/采购单」第一人称陷阱
- **现状**（`04c`）：
  - `trade_order_pairs` 把 `upstream_po_no`、`downstream_so_no`、`upstream_factory_id`、`downstream_dealer_id` 焊死在同一行，强绑定“1 张上游 PO 严格 1:1 对应 1 张下游 SO”；
  - `trade_rfqs` 使用 `rfq_direction ('DOWNSTREAM_INQUIRY' | 'UPSTREAM_SOURCING')` + `counterparty_id`；
  - `upstream_warranty_submissions` 将“总代向上游转报”单独建表，与下游 `warranty_claims` 异构割裂。
- **问题**：一旦真实业务出现 **1 票集采 PO 拆卖给 3 个下游经销商**、**1 张下游 SO 合并 2 家工厂供货**、**原厂直营无上游 PO**，或 **二级以上多级代理链式转报**，这些焊死“上下游 1:1 配对”的表结构就会立刻断裂。
- **改进方向**：
  - 贸易单据回归第三人称统一模型：**`trade_orders`（`from_party_id`, `to_party_id`, `order_roles`）+ `trade_order_links`（M:N 关联，原生支持背靠背 1:1、一拆多、多合一与直营单边）**；`trade_rfqs` 改用 `from_party_id` / `to_party_id` 替代方向枚举；
  - 理赔单据中长期可收敛为同构的 **`warranty_claims`（`claimant_party_id`, `obligor_party_id`）+ `claim_assocs`（`PROXY_UPSTREAM_OF` / `SUBROGATION_FOR`）**，天然支持任意层级代理转报。

#### 疤痕 4：核心主表残留第一人称角色列名，与 OFBiz `*Role` 子表双轨并存
- **现状**（`04`）：`fixed_assets` 含 `selling_dealer_party_id`、`current_custodian_dealer_party_id`、`shipped_to_dealer_at`；`warranty_claims` 含 `servicing_dealer_party_id`；`data_resources` 含 `owner_dealer_party_id`；`products` 含 `pass_through_oem_party_id`。与此同时，V5.2 又引入了第三人称的 `party_fixed_asset_assignments` 和 `cust_request_parties`。
- **问题**：同一业务关系同时存在于“第一人称主表列”与“第三人称关联子表”，既存在双写漂移风险，也在 `DEALER_OPERATOR` 等非原厂租户模式下造成列名误导。
- **改进方向（务实平衡）**：为维持高频无环 DAG `FORCE RLS` 的查询性能，主表允许保留 1–2 个冗余指针（视同查询/隔离投影），但**列名必须去角色化**（如 `owner_party_id`、`custodian_party_id`、`servicing_party_id`、`warranty_obligor_party_id`），由 `party_roles` 而非列名表达该参与方的商业角色。

#### 疤痕 5：`UserLogin` 过度渗透进核心业务事实表（20 处 `*_user_login_id`）
- **现状**（`04` + `04c`）：全库共 20 个 `*_user_login_id` 列，既包含操作审计列，也包含 `performed_by_user_login_id`、`inspected_by_user_login_id`、`received_by_user_login_id` 等业务执行主体列。
- **问题**：把“现场实际干活/收货/质检的人”绑死到 `user_login_id`，会导致无系统账号的外协技师、工地签收员或外部质检员无法被代录，违背“让 `User` 从核心业务模型消失”的原则。
- **改进方向（一分为二）**：
  - **保留 `user_login_id`**：系统安全与操作审计列（`created_by_user_login_id`、`change_by_user_login_id`、`uploaded_by_user_login_id`、`activated_by_user_login_id`、`approved_by_user_login_id`、`second_approved_by_user_login_id`）；
  - **改指 `party_id`**：客观业务行为主体列（`performed_by_party_id`、`inspected_by_party_id`、`received_by_party_id`），允许“无账号的 `Party` 干活、有账号的 `UserLogin` 代录”。

---

## 三、务实改进路线（避免过度抽象，按真实卡点分批落地）

| 优先级 | 改造项 | 目标收益 | 落地边界（不教条原则） |
| :--- | :--- | :--- | :--- |
| **P0（已落地）** | 1. RLS 会话变量 `app.dealer_id` → `app.scoped_party_id`（+ `app.access_scope`），`OEM_INTERNAL` → `TENANT_INTERNAL`<br>2. `04c` `trade_order_pairs` → `trade_orders` + `trade_order_links`（M:N）；`trade_rfqs` 改用 `from_party_id` / `to_party_id`；`order_payment_milestones` 与 `ocean_shipments` 改挂 `order_id` | 彻底消除 `04` 与 `04c` 的双重第一人称分裂，让总代双盲、上游原厂只读、一拆多/多合一贸易在数据库层原生通畅 | 保留 `return_headers` / `shipments` 已有的 `from_party_id` + `to_party_id` 结构，不强行重构稳定的 OFBiz 标准子表 |
| **P1（已落地）** | 1. 业务执行人列（`performed_by_party_id` / `inspected_by_party_id` / `received_by_party_id`）改指 `parties(party_id)`，与审计列 `recorded_by_user_login_id` 分离<br>2. 清理 `parties.party_class` 中的 `OEM_TENANT`/`HUMAN_USER`；主表高频外键列去角色化命名（`owner_party_id`/`selling_party_id`/`custodian_party_id`/`servicing_party_id`/`channel_party_id`/`warranty_obligor_party_id`） | 解决无账号现场人员代录卡点，消除本体/角色语义混杂 | 保留高频 RLS 所需的轻量冗余指针（如 `custodian_party_id`、`servicing_party_id`），维持严格无环 DAG 性能 |
| **P2（已落地）** | `warranty_claims` 补充 `claimant_party_id` / `obligor_party_id` + 新增 `claim_assocs`（`FORCE RLS`），并在 `04c` 的 `upstream_warranty_submissions` 增加 `upstream_claim_id` 桥接 | 原生支持两级以上多级代理链式转报与双盲代理投影并存 | 保持 `upstream_warranty_submissions` 承载双盲脱敏壳字段，零破坏现有 V6.0 双盲契约 |
