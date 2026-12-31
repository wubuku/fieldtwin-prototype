# FieldTwin V6.0 战略升级：模块化架构、双盲代理隔离与双向贸易平台融合改进规划

> **文档状态**：待审阅讨论（Draft for Review — 尚未修改原型代码与现有 V5.4 DDL）  
> **视角**：资深产品经理 × 全栈架构师  
> **基线版本**：V5.4（R41 / Round 28，`1782475`，82 核心表 + 1 Phase-2 表，15 角色 / 17 桌面路由 / 4 移动角色，177 张实机截图）  
> **文档目的**：完整沉淀用户提出的 3 项核心战略新需求，深度剖析当前原型与数据模型的结构性差距，并提出可分阶段落地的「原型 + 数据模型 + 演示脱敏」改进规划，供审阅与深入讨论后实施。

---

## 一、原始需求整理与结构化记录

### 需求 1：模块化拆分 + 核心优先 + GPS/远程监控升格为底座
- **痛点**：当前 V5.4 方案体量较大、全模块常驻，难以按不同产品线与客户阶段轻量起步。
- **核心底座（Core MVP，默认必选 4 件套）**：
  1. **设备和序列号台账**：在管设备池、序列号（SN）、产品线品类、交付/在租/在库状态。
  2. **GPS 定位和远程监控（升格为基础能力）**：实时查看「设备在哪（位置/围栏）、跑了多少小时（小时数）、有没有报警（故障码/异常告警）」；**核心业务闭环**是采集到的实时小时数直接输入质保判定引擎，自动核验在保/超保。
  3. **质保理赔**：直连 GPS 小时数与日历双维时钟的理赔受理、确定性核定与闭环。
  4. **经销商门户**：经销商查看本渠道在管设备、发起与追踪质保理赔。
- **可开关扩展模块（按租户 / 产品线灵活装配）**：
  - 返利与年度配额（`MOD_REBATE_QUOTA`）
  - RMA 旧件返厂与验真（`MOD_RMA_INSPECTION`）
  - 3D 爆炸图配件选件（`MOD_3D_PARTS_TWIN`）
  - 技师离线移动 App（`MOD_FIELD_MOBILE_OFFLINE`）
  - ERP 财务对接（`MOD_ERP_INTEGRATION`）
  - 配套原厂/上游代位追偿（`MOD_OEM_SUBROGATION`）
  - 交车验收 PDI（`MOD_PDI_COMMISSIONING`）
- **典型按品类装配场景**：
  - **轮胎（Tires）**：台账 + 质保（关闭 GPS 小时表、3D、RMA、返利等）
  - **照明灯塔（Light Towers，首发试点）**：台账 + GPS 定位/小时表 + 质保 + 经销商门户 + 技师端
  - **UTV / 叉车等整机**：台账 + GPS/小时表 + 质保 + 经销商门户 + 经销商网络 + 交车验收（PDI）

### 需求 2：多租户 SaaS 底座（BlueForce = 租户 #1）+ 双盲代理隔离 + 全面去真实公司名
- **核心定位补充（2026-12-30 确认）**：
  - **「BlueForce」不是硬编码的平台本身，而是多租户 SaaS 平台上的一个租户（Tenant #1 / 种子总代租户）**。平台本身保持中立、原生多租户（沿用并强化 V5.4 的 `tenants` + `81/81 FORCE RLS`），从而可以横向作为 SaaS 卖给其他「总代」、直营原厂或大型经销商。
  - 每个租户可通过 `tenants.business_mode` 配置经营模式：
    - **`MASTER_DISTRIBUTOR`（总代双盲隔离模式，如 BlueForce 及其他签约总代租户）**：默认开启双盲代理隔离与租户居中管两头；
    - **`DIRECT_OEM`（原厂直营模式）**：横向售卖给直营主机厂租户时使用，按需开放原厂直管经销商与大客户直采；
    - **`DEALER_OPERATOR`（独立经销商/租赁商自用模式）**：横向售卖给独立租赁商租户时使用。
- **核心业务诉求（总代渠道护城河）**：
  - 现有 V5.4 假设「原厂直管经销商与终端」，原厂能直接看到经销商名称、工地用户，甚至存在「原厂直采大客户（House Account Carve-out）」开关——这对 **总代租户（如 BlueForce）** 等于把辛苦建立的下游渠道直接交给了上游工厂。
  - **目标模式（总代租户居中管两头，平台级可配置）**：
    - **面向上游原厂**：原厂只看到**当前总代租户（如 BlueForce）**是唯一客户/报赔主体；下游实体严格假名化，仅暴露**经销商编号（如 `DLR-001`）、工地编号（如 `SITE-014`）与设备序列号（SN）**。
    - **面向下游经销商**：经销商只看到**当前总代租户（如 BlueForce）**是唯一供货方与质保受理方，不暴露上游中国工厂或配套原厂真实身份与进价。
    - **质保理赔代理转报 + 照片打码**：理赔以**当前总代租户名义**统一转报给原厂；现场照片在上行给原厂前支持**先打码/脱敏**（遮盖工地标识、经销商车贴、车牌、清除 GPS EXIF 元数据）。
    - **GPS 账号归属与数据切分**：GPS/IoT 硬件与服务账号归属**当前总代租户（如 BlueForce）**名下；原厂侧**只能看到质保判定必需的累计小时数与故障码（DTC）**，**彻底屏蔽经纬度、地图位置与工地名称**。
    - **平台化可配置卖点**：做成**按租户与角色可配置的「对方身份屏蔽（Counterparty Identity Masking）」引擎**——所有做总代/主经销的租户都有强刚需，是 SaaS 横向卖软件的核心差异化卖点。
- **全面去真实公司名（脱敏演示）**：
  - 将手册、界面、模拟数据与规则样例中的真实公司名（如 `PowerHaus`、`Kubota`、`Suncor`、`CNRL`、`Stamford`、`ComAp` 等）替换为中性代号（如 `经销商A`、`原厂B`、`大客户X`），方便对外演示，尤其是**拜访中国工厂时避免敏感商业信息外泄**。

### 需求 3：双线演进路线 + 与「双向贸易平台」自然过渡融合
- **横向演进（SaaS 工具软件线）**：对外推广给其他总代、经销商与原厂使用的模块化 SaaS 工具。
- **纵向演进（自营业务主平台 → 双向贸易平台融合）**：
  - **Phase 1（MVP 起步）**：先用核心模块跑通 **BlueForce 照明灯塔 + 1 家租赁经销商** 的真实业务闭环；
  - **Phase 2（多品类拓展）**：按品类开关逐步接入 **UTV、叉车、轮胎** 等设备；
  - **Phase 3（向前半段延伸，融合双向贸易平台）**：补齐交付前交易链条——**供应商与产品目录 → 询价报价（RFQ/Quote）→ 采购/销售订单与付款节点 → 海运清关跟踪**；
  - **商业定位明确**：由 **BlueForce 作为自营交易主体（Principal / Merchant of Record）** 居中承接上游采购与下游销售的「自营双向贸易平台」，**不是开放式撮合市场（Non-Marketplace）**，且海运清关入库后自动生成 `FixedAsset` 序列号台账，与后半段 GPS/质保/售后无缝贯通。

---

## 二、现状差距深度诊断（当前 V5.4 原型 vs. V6.0 目标）

| 维度 | 当前 V5.4 原型与数据模型现状 | V6.0 目标要求 | 结构性差距与影响 |
|---|---|---|---|
| **1. 系统形态与模块化** | 15 角色 / 17 路由 / 82 表全量常驻，无租户/产品线模块开关 | 4 核心模块常驻 + 7 扩展模块按租户与品类自由开关 | 首次展示显得过重；无法演示「轮胎仅台账+质保」与「灯塔/UTV 按需装配」的轻重弹性 |
| **2. GPS 与远程监控** | 仅在 P9 中有 1 张 Phase-2 IoT 防倒拨卡片与 `fixed_asset_geo_points` 表，无独立监控中心；质保小时数依赖拍照 OCR | GPS 定位、运行小时数、报警/DTC 升级为**核心基础模块**，小时数直连质保规则引擎 | 缺少 `/telemetry` 核心工作台；质保工作台缺少「GPS 遥测小时数直采 vs. 人工 OCR 兜底」双源判定 |
| **3. 业务拓扑与代理隔离** | 默认「2 层直连（OEM ↔ 经销商 ↔ 终端）」；原厂 P1/P2/P8 可见真实经销商与工地名；存在 `HOUSE_ACCOUNT_CARVEOUT`（原厂直采大客户）开关 | **3 层双盲总代模型（上游原厂 ↔ BlueForce ↔ 下游经销商/工地）**；可按租户/角色配置身份屏蔽、照片打码、GPS 位置剥离 | **架构级颠覆点**：原厂视角需切换为「仅见 BlueForce + 编号 + 小时数/故障码」；总代模式下隐藏/禁用原厂直采开关 |
| **4. 演示实体命名** | 源码与手册中广泛硬编码 `PowerHaus`、`Kubota`、`Suncor`、`CNRL`、`Stamford`、`ComAp`、`Apex Power` | 全部替换为中性代号（`BlueForce`、`经销商A/B`、`原厂A/B`、`工地-14B`、`大客户X`） | 涉及 `src/`、`mobile-app/`、`docs/user-manual/` 及规则样例 JSON，需集中抽离至统一实体词典以便一键切换 |
| **5. 交易前半段（贸易平台）** | 仅覆盖交付后（PDI → 质保 → 返利 → RMA → 结算），无上游供应商寻源、RFQ、背靠背订单与海运清关 | 预留并可演进至「供应商目录 → 询价报价 → 订单/付款节点 → 海运清关 → 自动入台账」 | 需在架构与原型中明确预留「贸易前半段」模块边界与 OFBiz 扩展表，保证从工具平滑长成自营贸易平台 |

---

## 三、架构与原型改进规划（供 Review 后实施）

### 3.1 模块化架构重塑（Core + Pluggable Modules）

#### A. 模块分层与默认策略
| 层级 | 模块代码 | 模块名称 | 对应路由 / 能力 | 轮胎预设 | 灯塔试点预设 | UTV/叉车预设 | 完整旗舰预设 |
|---|---|---|---|---|---|---|---|
| **Core 1** | `CORE_ASSET_REGISTRY` | 设备与序列号台账 | `/assets`（在管设备池、SN、品类、状态） | ✅ 必选 | ✅ 必选 | ✅ 必选 | ✅ 必选 |
| **Core 2** | `CORE_GPS_TELEMETRY` | GPS 定位与远程监控 | `/telemetry`（位置/小时数/报警/DTC → 联动质保） | ⚪ 可按品类关 | ✅ 必选 | ✅ 必选 | ✅ 必选 |
| **Core 3** | `CORE_WARRANTY_CLAIMS` | 质保理赔工作台 | `/warranty`（直连遥测小时数 + 双维时钟 + 代理转报） | ✅ 必选 | ✅ 必选 | ✅ 必选 | ✅ 必选 |
| **Core 4** | `CORE_DEALER_PORTAL` | 经销商门户 | `/role/dealer-service`（本渠道台账、报修、理赔追踪） | ✅ 必选 | ✅ 必选 | ✅ 必选 | ✅ 必选 |
| **Ext 1** | `MOD_PDI_COMMISSIONING` | 交车验收（PDI）与扫码 | `/role/end-user-qr`、移动端 EU QR | ❌ | ⚪ 可选 | ✅ 推荐 | ✅ |
| **Ext 2** | `MOD_FIELD_MOBILE_OFFLINE` | 技师离线移动 App | `/role/field-mobile`、`mobile-app/` | ❌ | ✅ 推荐 | ✅ 推荐 | ✅ |
| **Ext 3** | `MOD_3D_PARTS_TWIN` | 3D 爆炸图配件选件 | `/` 3D 画布、P4 3D BOM、移动 3D 选件 | ❌（走 L0） | ⚪ 可选 | ⚪ 可选 | ✅ |
| **Ext 4** | `MOD_RMA_INSPECTION` | RMA 旧件返厂与验真 | `/role/rma-inspector`、移动 P11 RMA | ❌ | ⚪ 可选 | ⚪ 可选 | ✅ |
| **Ext 5** | `MOD_REBATE_QUOTA` | 返利与年度配额 | `/rebates`、P2 渠道配额、P7 老板看板 | ❌ | ❌ | ⚪ 可选 | ✅ |
| **Ext 6** | `MOD_OEM_SUBROGATION` | 配套原厂/上游代位追偿 | `/role/oem-subrogation`（强制走代理隔离投影） | ❌ | ⚪ 可选 | ⚪ 可选 | ✅ |
| **Ext 7** | `MOD_ERP_INTEGRATION` | ERP 财务同步发件箱 | `/role/finance` Outbox、P12 财务对账 | ❌ | ❌ | ⚪ 可选 | ✅ |
| **Trade 1–4** | `MOD_TRADE_*`（Phase 3 预留） | 供应商目录 / 询报价 / 订单付款节点 / 海运清关 | `/trade/catalog`、`/trade/rfq`、`/trade/orders`、`/trade/logistics`（原型先提供轻量预演蓝图或独立开关） | ❌ | ❌ | ❌ | 🔜 Phase 3 |

#### B. 原型交互改造要点
1. **新增 `ModuleConfigContext`（全局模块配置上下文）**：
   - 顶栏或 P9 治理台新增 **「业务模板 / 模块开关」配置抽屉**，支持一键切换 4 套预设（`照明灯塔首发 MVP` / `轮胎极简模式` / `UTV 整机经销模式` / `全功能旗舰模式`）以及单个模块实时勾选开关；
   - 关闭某模块后：**左侧导航栏自动隐藏对应入口**、**首页/工作台隐藏对应卡片**、**3D 关闭时自动降级为 L0/L2 列表**、**移动端同步隐藏对应 Tab**，直观证明产品可轻可重。
2. **新增核心页面 `/telemetry`（GPS 定位与远程监控中心）**：
   - **三合一核心看板**：① 在管设备实时地图/井场分布（按角色受代理隔离控制）；② 实时运行小时数（`telemetry_hours`）与距质保上限进度条；③ 实时故障码（DTC）与离线/低电压/超温报警列表；
   - **与质保理赔直连**：点击报警设备可「一键发起质保理赔」，`/warranty` 自动带入 **GPS 遥测权威小时数（`source = GPS_TELEMETRY`）** 参与确定性规则判定，并在遥测离线/无 GPS 品类（如轮胎）时无缝回退至人工拍照 OCR。

---

### 3.2 双盲代理隔离引擎（Agency Isolation Engine）设计

#### A. 平台级视角隔离矩阵（核心卖点）
当租户开启 **`MASTER_DISTRIBUTOR_DOUBLE_BLIND`（总代双盲隔离模式）** 时，系统在数据投影层与权限层强制执行以下策略：

| 业务数据维度 | BlueForce（中间总代视角） | 上游工厂 / 配套原厂视角（原厂A / 原厂B） | 下游经销商视角（经销商A） |
|---|---|---|---|
| **客户 / 渠道身份** | 完整可见（经销商A、工地-14B、终端客户） | **仅见 BlueForce 为主客户**；下游全部脱敏为 `DLR-001`、`SITE-014B`、`SN-xxx` | 仅见本经销商自己 + **BlueForce 为唯一供货方** |
| **上游工厂 / 配套厂身份** | 完整可见（原厂A、原厂B、出厂价） | 仅见自身负责产品与单据 | **完全屏蔽**（仅显示 BlueForce 品牌/料号） |
| **质保理赔主体** | 双账本映射：下游理赔单 ↔ 上游转报单 | 仅见 **以 BlueForce 名义提交的转报理赔单** | 仅见向 **BlueForce** 提交的理赔单 |
| **现场照片 / 附件** | 原始高清图 + 脱敏图双版本留痕 | **仅见打码脱敏版**（遮盖工地牌匾/车贴/车牌 + 剥离 GPS EXIF） | 仅见自己上传的原图 |
| **GPS 与遥测数据** | 完整可见（地图位置、轨迹、小时数、DTC、报警） | **严格屏蔽位置/经纬度/地图**；仅可见质保核验所需的**累计小时数 + 故障码（DTC）** | 可见本渠道在管设备的位置、小时数与报警 |
| **大客户直采开关** | 默认关闭（可由租户策略决定是否启用直营模式） | **不可见 / 禁用**（杜绝原厂绕过总代直触终端） | 不可见 |
| **价格与毛利** | 完整可见（上游采购价、经销商净价、加价毛利） | 仅见与 BlueForce 约定的出厂/追偿结算价 | 仅见 BlueForce 给本经销商的协议价 |

#### B. 原型交互改造要点（让客户一眼看懂「总代护城河」）
1. **角色架构清晰化（从「原厂中心」转为「BlueForce 总代中心」）**：
   - 明确平台默认运营主体为 **BlueForce（总代/平台方）**，角色分组清晰划分为三栏：
     - **BlueForce 内部团队**（服务/理赔、渠道、财务、工程、管理员等）
     - **下游渠道侧**（经销商A 服务/老板/财务、技师、工地扫码）
     - **上游供应侧**（原厂A 整机工厂、原厂B 配套厂）
2. **新增「对方身份屏蔽策略」配置面板（P9 租户治理）**：
   - 可按租户/角色勾选开启：`屏蔽下游真实名称（改用编号）`、`屏蔽上游工厂身份`、`上行照片强制打码去 EXIF`、`上游屏蔽 GPS 位置（仅透传小时数与 DTC）`、`禁用原厂直采大客户`。
3. **新增「BlueForce 代理转报 & 照片打码审校台」（`/warranty` → 转报上游原厂）**：
   - 演示一条完整闭环：经销商A 提交原始理赔与现场照 → BlueForce 审核后点击 **「脱敏打码并代理转报给原厂」** → 系统生成**原图 vs. 打码图对比预览**（自动覆盖经销商 Logo / 工地铭牌区域 + 清除 EXIF 坐标）并生成以 BlueForce 为申报主体的上游单据 → 切换至 **原厂A / 原厂B 视角** 立即看到：只显示 `BlueForce`、`DLR-001`、`SITE-014B`、`SN`、小时数、故障码与打码照片，**地图卡片明确提示「GPS 位置已按代理隔离策略屏蔽」**！

---

### 3.3 数据模型增量演进规划（V5.4 → V6.0，基于现有 OFBiz 82 表平滑扩展）

遵循「不推翻 V5.4 82 张核心表、增量演进」原则，在现有 `tenants` 表基础上扩展多租户经营模式字段，并规划新增 **3 组核心扩展表（共约 11 张表，全部纳入 `FORCE RLS` 按 `tenant_id` 强隔离）**：

#### 组 0：多租户主体扩展（增强现有 `tenants` 表）
- `tenants` 表增量字段：`business_mode ENUM('MASTER_DISTRIBUTOR', 'DIRECT_OEM', 'DEALER_OPERATOR')`、`principal_party_id`（当前租户的自营法人主体，如 BlueForce）、`brand_display_name`（白标展示名称）、`default_masking_enabled`（总代模式默认 `true`）。
- 任何代理转报主体、GPS 账号归属与对外白标均动态读取当前 `tenant_id` 的 `principal_party_id`，绝不将 BlueForce 硬编码进平台代码。

#### 组 1：模块化配置与产品线模板（2 张表）
1. `tenant_module_entitlements`：`tenant_id`、`module_code`（`CORE_*` / `MOD_*`）、`enabled`、`config_jsonb`、`updated_by`（支持租户级动态开关与 SaaS 商业化售卖）。
2. `product_line_module_profiles`：`tenant_id`、`product_category_id`（如 `TIRE` / `LIGHT_TOWER` / `UTV` / `FORKLIFT`）、`enabled_modules[]`、`requires_gps_hours`、`requires_pdi`（实现按产品品类自动装配 UI 与校验规则）。

#### 组 2：GPS 定位与远程监控核心底座（3 张表，升格为核心模块）
3. `telematics_devices`：`telematics_device_id`、`tenant_id`、`fixed_asset_id`、`owner_party_id`（**动态绑定当前租户的 `principal_party_id`，如 BlueForce 租户归 BlueForce，其他总代租户归该总代**）、`imei_or_esn`、`provider_code`、`status`、`last_heartbeat_at`。
4. `telematics_snapshots`（或时序分区表）：`snapshot_id`、`tenant_id`、`fixed_asset_id`、`recorded_at`、`latitude`、`longitude`、`engine_hours`（**直接供质保规则引擎读取**）、`battery_voltage`、`fuel_level_pct`、`online_status`。
5. `telematics_alarms`：`alarm_id`、`tenant_id`、`fixed_asset_id`、`dtc_code`（故障码）、`severity`、`triggered_at`、`cleared_at`、`linked_warranty_claim_id`（实现报警一键转理赔）。
> **规则引擎联动**：`warranty_claims` 与规则引擎输入新增 `meter_source ENUM('GPS_TELEMETRY', 'OCR_PHOTO', 'MANUAL_ENTRY')`，当 `GPS_TELEMETRY` 可用且心跳新鲜时优先作为权威小时数。

#### 组 3：双盲代理隔离与脱敏投影引擎（4 张表 + RLS 视图）
6. `identity_masking_policies`：`policy_id`、`tenant_id`、`viewer_role_code`、`mask_downstream_party`、`mask_upstream_party`、`mask_gps_location`、`allow_telemetry_hours_and_dtc`、`require_media_redaction`、`disable_house_account_carveout`。
7. `party_external_aliases`：`tenant_id`、`internal_party_id`（经销商/工地/工厂）、`audience_scope`（`UPSTREAM_OEM` / `DOWNSTREAM_DEALER`）、`alias_code`（如 `DLR-001`、`SITE-014B`、`OEM-B`），确保跨单据编号一致但不泄真名。
8. `upstream_warranty_submissions`：`submission_id`、`tenant_id`、`downstream_claim_id`（关联经销商原理赔单）、`principal_party_id`（BlueForce）、`target_oem_party_id`（原厂A/B）、`masked_dealer_code`、`masked_site_code`、`upstream_claim_amount`（与下游赔付金额彻底解耦）。
9. `media_redaction_records`：`redaction_id`、`tenant_id`、`source_data_resource_id`（原图）、`redacted_data_resource_id`（打码去 EXIF 后的 `PG BYTEA` 图）、`redaction_boxes_jsonb`、`exif_stripped = true`、`approved_by_user_login_id`。
> **数据库强制保障**：上游原厂角色查询遥测与理赔时，**只能访问受 RLS 保护的投影视图**（如 `v_oem_telemetry_sanitized`：列级剔除 `latitude / longitude / site_name`，仅暴露 `serial_number / engine_hours / dtc_code`），从数据库层根治越权泄露。

#### 组 4：双向贸易平台前半段预留（Phase 3，2–4 张核心衔接表，与 OFBiz 架构无缝对齐）
- `trade_rfqs` & `trade_quotes`（双边询价与加价报价，BlueForce 居中报价）
- `trade_order_pairs` & `order_payment_milestones`（**Back-to-Back 背靠背自营订单**：`upstream_po_id ↔ BlueForce ↔ downstream_so_id` + 定金/生产/装船/清关付款节点）
- `ocean_shipments`（提单 B/L、柜号、ETD/ETA、清关状态 → 到港清关放行后**一键批量生成 `fixed_assets` 序列号台账**，打通贸易前半段与售后/GPS/质保后半段）

---

### 3.4 全面去真实公司名映射方案（供确认）

为方便对外展示（尤其是拜访中国工厂时避免暴露真实北美客户与配套品牌），建议在原型与手册中建立**集中式实体词典**（`src/data/entityRegistry.ts`），统一替换如下：

| 原名称（V5.4） | 建议替换（中文） | 建议替换（英文） | 对上游展示代号（开启隔离时） |
|---|---|---|---|
| `Apex Power`（原主机厂） | **BlueForce**（总代主体） / **主机原厂A**（制造厂） | **BlueForce** (Master Distributor) / **OEM Factory A** | `BlueForce`（唯一客户） |
| `PowerHaus Equipment Rentals` | **经销商A（租赁）** | **Dealer A (Rentals)** | `DLR-001` |
| `NorthStar Oilfield Rentals` | **经销商B（租赁）** | **Dealer B (Rentals)** | `DLR-002` |
| `Northern Ridge Fleet Services` | **经销商C（服务商）** | **Dealer C (Services)** | `DLR-003` |
| `Kubota` / `Kubota Canada` | **原厂B（动力配套）** | **OEM B (Powertrain)** | `OEM-B`（对下游屏蔽） |
| `Stamford` / `ComAp` / `Perkins` | **原厂C（电机）** / **原厂D（电控）** / **原厂E** | **OEM C (Alternator)** / **OEM D (Controller)** / **OEM E** | `OEM-C / D / E`（对下游屏蔽） |
| `Suncor Energy` / `CNRL` | **终端大客户X** / **终端大客户Y** | **Key Account X** / **Key Account Y** | `SITE-KEY-01`（总代模式默认关闭直采） |
| `Clearwater Operating` / `Northern Ridge Operating` | **工地-14B** / **工地-22N** | **Site-14B** / **Site-22N** | `SITE-014B` / `SITE-022N` |

---

## 四、分阶段实施路线图（待确认后启动）

| 阶段 | 聚焦目标 | 核心交付物 | 验收标准 |
|---|---|---|---|
| **Phase A（脱敏 + 模块化底座）** | 立即满足「可对外拿给中国工厂演示」与「核心轻量起步」 | 1. 抽离 `entityRegistry.ts` 完成全仓去真实公司名（源码 + 移动端 + 手册）<br>2. 上线 `ModuleConfigContext` 与 4 套产品线预设（轮胎 / 灯塔 / UTV / 全功能）<br>3. 侧边栏、工作台与移动端响应模块开关动态显隐 | 0 真实公司名残留；切换「轮胎」仅见台账+质保；切换「灯塔」见核心+技师端 |
| **Phase B（GPS 核心底座 + 质保联动）** | 将 GPS 定位与远程监控升格为核心基础模块 | 1. 新增 `/telemetry` 实时监控中心（位置/小时数/报警/DTC）<br>2. `/warranty` 规则引擎支持 `GPS_TELEMETRY` 小时数直连判定与一键报警转报修<br>3. 补充 `telematics_*` DDL 与单元测试 | 实时小时数直接驱动在保/超保判定；报警可一键转入理赔流 |
| **Phase C（双盲代理隔离引擎）** | 将「BlueForce 居中管两头 + 对方身份屏蔽」打造成平台核心卖点 | 1. P9 上线「对方身份屏蔽策略」租户/角色配置台<br>2. `/warranty` 增加「照片打码去 EXIF + BlueForce 名义代理转报」交互<br>3. 上游原厂视角实装双盲投影（仅见 `BlueForce + DLR-001 + SITE-014B + SN + 小时数/DTC`，**GPS 位置锁死屏蔽**）<br>4. 默认隐藏/策略控制原厂直采开关；补齐隔离 DDL 与 RLS 视图 | 切至原厂视角 0 真实经销商/工地名泄露、0 GPS 坐标泄露；切至经销商视角 0 上游工厂泄露 |
| **Phase D（贸易平台前半段蓝图与衔接）** | 支撑「纵向自营双向贸易平台」演进叙事与架构衔接 | 1. 新增可开关模块 `MOD_TRADE_UPSTREAM`（轻量演示：供应商目录 → 双边询报价 → 背靠背订单/付款节点 → 海运清关一键入台账）<br>2. 更新全套用户手册（含新截图）、HTML/PDF 与 UX E2E 验收脚本 | 端到端演示「海运清关入库 → 生成 SN 台账 → GPS 监控 → 质保代理转报」完整闭环 |

---

## 五、待与您确认的 4 个关键设计决策

在正式修改原型代码和数据模型前，建议重点对齐以下 4 点（其中第 1、2 点已结合「BlueForce = 租户」进一步细化）：
1. **多租户切换与上游工厂视角**：原型顶栏是否增加轻量 **「租户切换器」**（默认租户为 **`BlueForce（总代双盲模式）`**，可选切换 **`示范总代B（总代双盲模式）`** 或 **`示范原厂租户（原厂直营模式）`**），并在总代租户内提供 **「原厂A（整机工厂）」** 与 **「原厂B（配套厂）」** 外部只读视角，方便向中国工厂或其他总代 SaaS 客户直观演示多租户与双盲隔离？
2. **「原厂直采大客户」开关处理**：结合多租户模式，将其绑定到 `tenants.business_mode`——在 `MASTER_DISTRIBUTOR`（总代双盲模式，如 BlueForce）下**彻底隐藏并禁用**，仅在 `DIRECT_OEM`（原厂直营模式）租户下可按需开启，这样既保护总代渠道，又不损失横向卖给直营原厂的能力，您看是否合适？
3. **GPS 模块在「轮胎」类无电设备上的表现**：GPS 虽然是平台核心基础能力，但按品类配置时（如轮胎），是否允许在**产品线模板层级**将 `requires_gps_hours = false`，从而在轮胎视图下自动隐藏小时表与地图、仅保留序列号台账 + 日历/里程质保？
4. **Phase D（贸易平台前半段）在当前原型的深度**：您希望本轮原型改造**聚焦 Phase A–C**（模块化 + GPS 核心 + 代理隔离 + 脱敏，贸易前半段先写入架构规划与数据模型预留），还是**同时在原型中做出一个可开关的「贸易前半段（目录/询报价/订单付款/海运清关）」轻量交互演示页**，方便对外展示完整蓝图？
