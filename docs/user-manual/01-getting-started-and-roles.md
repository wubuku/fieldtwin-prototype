# 第 01 章 · 产品入门、三层主体与 AI 协作铁律

## 1.1 产品定位与双端形态

**FieldTwin** 是面向北美油田与重型工业设备行业（发电机、移动照明灯塔、无焰加热器等）的**设备数字孪生与经销结算操作系统**，覆盖从原厂协议签约、年度配额与阶梯返利、3D BOM 孪生、工地离线维修取证、质保理赔自动核定、双向 RMA 验真扣回，到一级配套原厂（Co-OEM）追偿与 ERP 财务对账的完整业务闭环。

系统提供两套共享同一确定性后端与 PostgreSQL `FORCE RLS` 安全底盘的交互终端：

1. **桌面端 Web 工作台（Desktop Web）**：面向原厂（OEM）、经销商管理/财务/服务经理、一级配套原厂及运维团队，提供多维度看板、3D 爆炸图与确定性规则推演器。
2. **移动端离线外勤 App（Mobile Field App）**：面向油田无信号井场的一线维修技师（自有与外协）、零登录扫码终端用户（EU）与仓库扫码质检员（P11），支持 `IndexedDB` 离线队列、现场铭牌/小时表 OCR 采证与冲突裁决。

## 1.2 三层 15 类主体与权限矩阵

FieldTwin 采用 **单租户隔离（`tenant_id`）× 组织与角色矩阵（解耦 `user_login_security_groups` RBAC + PostgreSQL 83/83 核心 & 14/14 V6 `FORCE RLS`）**，将所有参与者划分为三层共 15 个视角：

| 层级 | 编号 | 角色名称 | `roleCode` / 主体类型 | 典型终端 | 价格可见性 | 核心权限与硬边界 |
|------|------|----------|------------------------|----------|------------|------------------|
| **L1 · 原厂内部** | **P1** | 质保理赔经理 | `OEM_WARRANTY_ADJUDICATOR` | 桌面端 | 可见 | 一线核赔；单笔例外特批上限 `≤ $250 CAD`，超额强制流转 P10 |
| **L1 · 原厂内部** | **P2** | 渠道销售总监 | `OEM_CHANNEL_MANAGER` | 桌面端 | 可见 | 管辖大区 RLS 隔离；负责协议版本核验激活与 30 天宽限期提醒 |
| **L1 · 原厂内部** | **P3** | 财务结算与对账经理 | `OEM_FINANCE_CONTROLLER` | 桌面端 | 可见 | 只读/签发 Append-Only 结算账本与 ERP Outbox 同步，严禁直接改写已入账金额 |
| **L1 · 原厂内部** | **P4** | 售后工程与 BOM 管理员 | `OEM_SERVICE_ENG_ADMIN` | 桌面端 | `NO PRICING` | 维护统一 `Product × ProductAssoc`（L0→L3）、SRT 标准工时与 3D 资产 |
| **L1 · 原厂内部** | **P10** | 质保与渠道总监 | `OEM_WARRANTY_DIRECTOR` | 桌面端 | 可见 | 四眼复核（`second_approved_by ≠ P1`），处理超 `$250` 例外与高危返修 |
| **L1 · 原厂内部** | **P11** | 仓库 / RMA 质检员 | `OEM_RMA_INSPECTOR` | 桌面端 + 移动端 | `NO PRICING` | 执行四态旧件验真，仅 `NO_FAULT_FOUND` / `NON_OEM_PART` 触发财务 `DEBIT_MEMO` |
| **L1 · 原厂内部** | **P9** | 租户系统管理员 | `TENANT_IT_ADMIN` | 桌面端 | `NO PRICING` | 单一 `tenant_id` 内管理 SSO、连接器、RLS 策略与外协账号即时熔断 |
| **L2 · 经销与外部** | **P5** | 经销商服务经理 | `DEALER_SERVICE_MANAGER` | 桌面端 | 仅本经销商 | 提交理赔、追踪审核与登记 RMA 发运；受 `guard_warranty_claim_dealer_mutation` 保护，无法越权篡改状态与金额 |
| **L2 · 经销与外部** | **P6** | 现场维修技师（自有/外协） | `DEALER_FIELD_TECH` | 移动端 | `NO PRICING` | 离线工单采证；外协（`is_subcontractor=true`）仅限已派发单台设备（`work_effort_party_assignments`） |
| **L2 · 经销与外部** | **P7** | 经销商总经理 | `DEALER_EXECUTIVE` | 桌面端 | 仅本经销商 | 查看 YTD 净采购额、Q4 返利悬崖测算与备货决策 |
| **L2 · 经销与外部** | **P12** | 经销商财务与备件主管 | `DEALER_FINANCE_PARTS` | 桌面端 | 仅本经销商 | 核对 Credit/Debit Memo、监控 `$75,000 CAD` 最低常备备件违约红线 |
| **L2 · 经销与外部** | **P8** | 一级配套原厂（Co-OEM） | `COMPONENT_OEM_PORTAL` | 桌面端 | `NO PRICING` | 仅接收脱敏后的外购总成（如发动机）故障包与追偿单，屏蔽终端客户与商业折扣 |
| **L2 · 经销与外部** | **EU** | 终端工地操作员 | `END_USER_QR`（零登录） | 桌面端 / 手机扫码 H5 | `NO PRICING` | 扫描设备铭牌二维码查看在保状态、签收 PDI、一键停机报修派单 |
| **L3 · 自动化与平台** | **AGT** | AI 预审与规则引擎主体 | `SYSTEM_AGENT` | 异步流水线 / MCP | 仅流水线内 | OCR 提取、编译协议 `DRAFT` 草稿与证据打包，**严禁直激协议或直批赔付** |
| **L3 · 自动化与平台** | **OPS** | SaaS 平台运维 | `PLATFORM_OPS` | 平台控制面 | 零默认权限 | 默认禁止触达任何租户业务数据；仅在带审计工单的 30 分钟限时提权窗口内排障 |

## 1.3 首页总览、角色切换与未授权路由拦截（RBAC 异常路径）

登录桌面端工作台后，原厂核心角色（如 P1 质保理赔经理）首先进入 **总览首页**（`/`），一屏掌握 YTD 净采购额与返利悬崖倒计时、活跃理赔审核池、3D 数字孪生就绪率与 ERP 财务对账健康度，并可一键下钻到对应业务工作台。

![FieldTwin 桌面端总览首页](./assets/21-desktop-home-overview.png)
*图 1-1：桌面端总览首页（`/`），汇总展示渠道配额与返利进度、理赔待办队列、BOM 成熟度分布与快捷业务入口。*

![桌面端总览首页交互式 3D 热点选件与底部语义绑定联动视图](./assets/136-desktop-home-3d-hotspot-semantic-rail.png)
*图 1-1a：首页实时 Three.js 3D 爆炸图（`85%`）交互选件与语义绑定联动——点选热点 `#04 原厂B 柴油发动机总成` 实时呈现 `原厂B 原厂穿透`、`SRT 4.5 HRS`、`PG_BYTEA` 网格绑定与双维质保时钟（`6.2/12.0 MOS`、`486.0/1,500 HRS`），并联动底部 `SemanticBindingRail` 切换至 `02 · 统一 Product 与可选 BOM (L0→L3)`（`ST-4420-12V (L3) · LH-750K (L0 直报)`）。*

![桌面端总览首页开启架构透视 X-Ray 模式展示底层数据库 Schema 映射](./assets/142-desktop-home-arch-xray-mode.png)
*图 1-1a2：点击底部 `SemanticBindingRail` 右上角 `</> 架构透视` 开关后，实时展开底层 PostgreSQL Schema 映射行（`fixed_assets.serial_number`、`current_facility_id`、`geo_id`、`latest_meter_value`、`in_service_at`），便于架构师与研发直观核对 UI 到数据模型的 1:1 映射。*

在桌面端右上角点击 **「切换主体视角（三层 / 15）」** 下拉面板，可随时在不同主体之间切换体验对应的工作台与权限边界：

![桌面端三层 15 类主体视角切换器展开态](./assets/115-desktop-role-switcher-15-personas.png)
*图 1-1b：点击右上角「切换主体视角（三层 / 15）」展开完整三层主体列表——清晰划分第一层 11 个租户登录角色、第二层 3 个外部/系统主体（P8/EU/AGT）与第三层 1 个 SaaS 平台运维主体（OPS），左侧同步实时渲染 Three.js 3D 爆炸图。*

- **Happy Path**：切换到目标角色后，左侧导航栏会自动收缩为该角色被授权的菜单项，系统自动跳转至该角色的 `defaultRoute`。
- **Exception Path（越权访问拦截）**：如果当前角色尝试通过 URL 直接访问未被授权的页面（例如经销商服务经理 `P5` 手动访问 `/role/finance` 或 `P4` 访问 `/rebates`），前端 `RouteGuard` 会立即拦截并渲染红色 `RBAC / RLS 权限边界拦截` 卡片，提供一键返回本人默认工作台的按钮；同时后端 PostgreSQL `FORCE RLS` 会在数据库层直接拒绝对未授权表与行的读写。

![P5 经销商服务经理越权访问财务页面被 RBAC 拦截](./assets/22-desktop-rbac-access-denied.png)
*图 1-2：异常路径演示——当经销商服务经理（P5）尝试直接访问 `/role/finance` 时，路由守卫立即触发 `RBAC / RLS 权限边界拦截`，杜绝跨角色敏感财务数据泄露。*

![P9 租户系统管理员控制台与 FORCE RLS 隔离策略](./assets/14-desktop-p9-it-admin-rls.png)
*图 1-3：租户 IT 管理员（P9）视图下展示的 83/83 核心（+14 V6）`FORCE RLS`、332 条核心离散策略、12 个数据库守卫触发器与外协账号即时熔断状态。*

## 1.4 AI 协作与确定性引擎四方铁律

FieldTwin 在设计之初就确立了不可逾越的**四方职责边界**，既充分利用大模型的非结构化理解能力，又保证每一分钱的返利与理赔都 100% 可复算、可审计：

1. **Agent 负责「审核前代做」**：通过桌面端右下角悬浮的 **「AI 代做助手 · MCP」** 抽屉或外部 Stdio JSON-RPC 2.0 MCP Server（支持 Codex 等外部 Agent），代替人在 GUI 上反复录入、比对合同 PDF、编译协议草案与打包申诉证据。
2. **确定性规则负责「裁决与例外边界」**：包括什么时候允许例外（如 `-25°C` 极寒拆卸）、前置条件、必需证据、封顶上限（`+0.8h / $250 CAD`）与审批层级，全部显式编码在零 LLM 的纯 TypeScript 确定性引擎（Schema `v1.1.0`）中，**绝不允许 Agent 凭推理覆盖或发明例外**。
3. **人负责「最终审核签批」**：协议从 `DRAFT` 激活为 `ACTIVE`、超阈值例外覆写、财务凭证签发等关键门禁，始终必须由人工主体（P1 / P2 / P3 / P10）审核确认。
4. **传统 GUI 负责「人审与兜底」**：与 Agent 共享同一套确定性后端 API 与规则校验，作为人机审校面以及 Agent 失效、低置信度或异常时的兜底操作界面。

![AI 代做助手正向路径：生成协议修订草案 v2（DRAFT_PREPARED）并挂载 PDF 溯源锚点](./assets/79-desktop-agent-drawer-draft-ok.png)
*图 1-4a：Happy Path 演示——点击「1. 正常代做：生成协议修订 DRAFT（带 PDF 溯源）」后，`fieldtwin_prepare_agreement_draft_diff` 生成带 §6.2 第 14 页逐字引文与 `98.5%` 置信度的协议草案 `v2`（`DRAFT_PREPARED`），状态严格锁定在 `DRAFT` 并推送 P2/P10 人工签批。*

![AI 审核前代做助手抽屉与铁律拦截演示](./assets/04-desktop-agent-assist-drawer.png)
*图 1-4b：Exception Path 演示——当测试「2. 越权测试：尝试直接激活 ACTIVE」时，确定性引擎立即返回 `FORBIDDEN_DIRECT_ACTIVATION` 红色拦截，强制状态留在 `DRAFT` 并要求 P2/P10 人工签批。*

![AI 代做助手第 3 项铁律：极寒工时超额 +1.2h > +0.8h 上限拦截](./assets/81-desktop-agent-drawer-block-overage.png)
*图 1-4c：Exception Path 演示——点击「3. 例外边界：极寒工时申请 +1.2h > +0.8h 上限」后，`fieldtwin_adjudicate_warranty_claim` 严格执行 `EX_COLD_WEATHER_EXTRACTION` 规则的 `+0.80h` 硬性封顶，返回红色 `EXCEPTION_POLICY_DENIED`（`override_delta=$0`，基础核定 `$672.50 CAD`），并强制降级至 `PENDING_HUMAN_REVIEW` 交由人工签批。*

![AI 代做助手第 4 项铁律：已申诉单据二次申诉 1/1 上限拦截](./assets/82-desktop-agent-drawer-block-appeal.png)
*图 1-4d：Exception Path 演示——点击「4. 申诉拦截：对已申诉单据发起二次申诉 (1/1)」后，`fieldtwin_prepare_claim_appeal_packet` 校验协议 `max_appeal_count = 1`，立即返回红色 `APPEAL_POLICY_REJECTED`（`BLOCKED (MAX_APPEAL_COUNT_EXCEEDED)`），拒绝再次进入 `APPEALED` 状态。*

- **并发乐观锁契约（`412 PRECONDITION_FAILED / STALE_ROW_VERSION`）**：除上述 4 项铁律外，全局 AI 助手抽屉还提供第 5 项并发乐观锁测试（至此 **5/5 项铁律演示全覆盖**），模拟携带陈旧 `expectedVersion=2` 对已推进至 `row_version=3` 的记录发起提交；系统立即返回 `412 PRECONDITION_FAILED (STALE_ROW_VERSION)` 拒绝盲写覆盖（与业务状态冲突 `409 CONFLICT` 严格区分），确保 12 张可变核心聚合表在多审理员或 Agent 并发协作下零静默覆盖。

![AI 代做助手第 5 项铁律：412 STALE_ROW_VERSION 乐观锁并发冲突拦截](./assets/44-desktop-agent-412-optimistic-lock.png)
*图 1-5：点击「5. 并发乐观锁：陈旧版本提交」后，确定性接口校验 `expectedVersion=2 ≠ DB row_version=3`，立即返回 `412 PRECONDITION_FAILED (STALE_ROW_VERSION)` 并要求刷新最新快照后重试。*

## 1.5 北美双语国际化支持（ZH / EN i18n 即时切换）

FieldTwin 面向加拿大阿尔伯塔油田及北美重型设备经销网络，桌面端与移动端均内置原生 **中/英双语即时切换**（侧边栏顶部 `EN / 中文` 切换器，持久化至 `fieldtwin_locale`），涵盖全部 15 类主体视角、确定性规则校验文案、异常模拟器标签与 3D 孪生控制条，同时保持 `AGR-CA-2026-PH01`、`ST-4420-12V`、状态枚举与金额货币单位（`CAD`）在全球协同中的严格一致性。

![桌面端英文双语模式（EN）实机验证：质保理赔工作台](./assets/60-desktop-en-i18n-warranty.png)
*图 1-6a：桌面端英文双语验证——侧边栏点击 `EN` 后，导航栏、角色切换器（`Switch Principal (3-Tier / 15)`）、异常模拟器与规则引擎校验清单全量无缝切换为北美行业英文术语。*

![移动端英文双语模式（EN）实机验证：现场离线采集页](./assets/86-mobile-p6-en-i18n-capture.png)
*图 1-6b：移动端英文双语验证——点击顶部 `EN` 切换后，`Field Capture`、`NO PRICING`、`P6 Staff / P6 Sub / EU QR / P11 RMA` 角色条、在保时钟与 `Verified Meter 486 HRS · OCR 99.4%` 全量切换为北美油田现场英文术语。*

