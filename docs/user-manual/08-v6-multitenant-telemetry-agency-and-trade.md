# 08 · 多租户 SaaS、核心模块化、GPS 远程监控、双盲代理隔离与双向贸易（V6.0）

本章面向**总代高管 / 渠道运营、上游整机制造工厂（原厂A）、上游动力配套厂（原厂B）、下游区域经销商、现场服务技师及租户 IT 管理员**，系统说明 FieldTwin V6.0 的五大战略能力：**多租户 SaaS 底座、按品类可开关模块化装配、GPS 定位与远程监控核心底座、平台级双盲代理隔离，以及 Phase D 自营双向贸易前半段**，同时覆盖 Happy Path 与关键异常/防护路径。

---

## 8.1 多租户 SaaS 架构与 4 套品类装配预设

FieldTwin 在 V6.0 中将 **BlueForce** 正式建模为**平台 1 号总代租户（`tenant_code = 'blueforce'`, `business_mode = 'MASTER_DISTRIBUTOR'`）**，而非将系统硬编码为某一家企业的内部工具。同一套软件通过 PostgreSQL `FORCE RLS`（`app.current_tenant_id`）天然支持向其他总代公司（如 `示范总代B`）、直营主机厂（如 `示范原厂（直营）`）或区域经销商以 SaaS 形态交付。

在桌面端顶栏右侧点击**「租户与模块控制条（TenantModuleBar）」**，可即时切换当前演示租户、4 套品类装配预设与单项功能开关：

1. **照明灯塔 · 首发 MVP**：核心 4 件套（设备序列号台账 + GPS 定位/小时表 + 质保理赔 + 经销商门户）+ 交车验收 PDI + 技师离线 App + 配套原厂追偿，适合先拿照明灯塔与 1 家租赁经销商快速落地。
2. **轮胎 · 极简质保（无电品类）**：自动关闭 `gpsTelemetry` 与 `requiresGpsHours = false`，仅保留序列号台账、纯日历质保与经销商门户；导航栏隐藏 GPS 监控、3D 爆炸图、RMA、返利与 ERP 入口。
3. **UTV / 叉车 · 经销网络**：核心 4 件套 + PDI + 返利配额 + RMA 旧件验真 + 配套原厂追偿 + 技师端 + Phase D 贸易前半段。
4. **全功能旗舰（含双向贸易）**：开启全部核心、扩展及 Phase D 模块，用于完整方案汇报与端到端走查。

![顶栏多租户切换与 4 套品类装配预设展开态](./assets/178-v6-tenant-switcher-and-presets.png)
*图 8-1：顶栏多租户切换（BlueForce / 示范总代B / 示范原厂直营）与 4 套品类装配预设、单项模块热开关实时控制面板。*

### 异常 / 边界路径：无电品类（轮胎）关闭 GPS 后的自适应降级

当业务线切换为**「轮胎 · 极简质保」**（`requires_gps_hours = false`）时，系统不会出现无效的空白地图或报错弹窗，而是：
- 左侧导航栏自动隐藏 `/telemetry`、`/parts`、`/rma`、`/rebates` 等无关模块；
- 质保核定工作台自动回落为**纯日历期限 + 序列号台账**模式，不再强制要求发动机小时表读数或小时表 OCR 照片；
- 若用户直接访问 `/telemetry`，页面会呈现清晰的**「当前品类已关闭 GPS / 小时表模块」**降级提示，并提供一键重新开启入口。

![轮胎无电品类极简质保模式与导航自适应精简态](./assets/179-v6-tire-minimal-preset-no-gps.png)
*图 8-2：切换「轮胎 · 极简质保」预设后，系统自动关闭 GPS/小时表（requires_gps_hours = false），侧边栏与质保核定界面平滑降级为纯台账 + 日历质保。*

---

## 8.2 GPS 定位与远程监控核心底座（`/telemetry`）

V6.0 将 **GPS 定位、运行小时数与故障码（DTC）监控**提升为与序列号台账、质保理赔并列的基础核心能力。GPS 账号与终端数据资产归属当前总代租户名下（如 `BlueForce`），在管设备池（Asset Pool）的每一台带电设备均实时同步：
- **实时位置与工地归属**（经纬度、作业工地编号、在线/离线状态、电池电压与油位）；
- **权威发动机运行小时数**（`telematics_snapshots.engine_hours`），直接喂入确定性规则引擎参与质保双时钟裁决（`meter_source = 'GPS_TELEMETRY'`，命中规则码 `WARRANTY_GPS_TELEMETRY_HOURS` 时可直接跳过低 OCR 置信度人工复核拦截）；
- **DTC 故障报警队列**：当设备上报过温、低油压或控制器故障码时，运维/质保人员可在报警行点击**「一键转质保工单」**，自动携带设备 SN、权威 GPS 小时数与故障码创建理赔草稿。

![GPS 定位与远程监控核心视图（总代全视野）](./assets/180-v6-gps-telemetry-monitor-happy.png)
*图 8-3：/telemetry 总代视角下的在管设备池实时定位、发动机运行小时数、DTC 报警队列与一键转质保工单闭环。*

### 关键隔离边界：原厂脱敏遥测视图（`v_oem_telemetry_sanitized`）

为防止上游制造工厂借 GPS 数据反向定位工地与终端大客户，平台在数据库视图层（`v_oem_telemetry_sanitized`）实施**硬屏蔽**：当在 `/telemetry` 切换至**「原厂脱敏视图」**或以上游原厂角色登录时，**地图、经纬度、工地真实名称及经销商真实名称全部置空/打码**，仅向原厂透传质保核定所必需的**序列号（SN）、权威运行小时数与 DTC 故障码**。

![原厂脱敏遥测视图（GPS 位置硬屏蔽，仅放行小时数与故障码）](./assets/181-v6-gps-telemetry-oem-sanitized.png)
*图 8-4：切换原厂脱敏遥测视图（v_oem_telemetry_sanitized）后，GPS 坐标与地图完全硬屏蔽，仅透传 SN、发动机小时数与 DTC 故障码。*

---

## 8.3 平台级「双盲代理隔离」与租户身份屏蔽策略台

对于以总代为核心的跨境设备经销业务，**保护上下游渠道归属**是决定软件能否落地的核心卖点。FieldTwin V6.0 将「对方身份屏蔽」做成**按租户与角色可配置的平台级原生能力（`identity_masking_policies`）**：

- **向上游原厂屏蔽下游**：原厂只看到当前总代（如 `BlueForce`）是唯一客户；下游经销商与工地仅暴露匿名编号（`DLR-001`、`SITE-014B`）与设备序列号（SN）；理赔现场照片在代报原厂前强制执行**自动打码（模糊客户 Logo/车牌）+ 擦除 GPS EXIF 坐标**。
- **向下游经销商屏蔽上游**：经销商门户只看到当前总代（`BlueForce`）为唯一供货方与质保受理方，不暴露上游中国整机厂、配套动力厂及 FOB 采购底价。

### 视角一：原厂A · 整机制造工厂只读门户（`/role/oem-factory`）

面向整机工厂的质量/售后对接人，展示总代名义代报的理赔单、序列号、权威小时数、DTC 故障码以及已打码去 EXIF 的现场照片，所有位置坐标与下游商业实体名称均受双盲策略保护。

![原厂A 整机制造工厂只读门户与双盲隔离视图](./assets/182-v6-oem-factory-a-double-blind.png)
*图 8-5：/role/oem-factory 原厂A（整机工厂）只读视角——仅见 BlueForce 为唯一客户，下游以 DLR-001 / SITE-014B 脱敏呈现，GPS 位置硬屏蔽且照片已打码去 EXIF。*

### 视角二：原厂B · 动力配套厂代位追偿门户（`/role/oem-subrogation`）

面向发动机/控制器等核心外购件配套厂，在原有代位追偿证据包、70% 折让分摊与具有约束力的仲裁闭环基础上，V6.0 统一接入**双盲代理隔离横幅**，确保追偿协作同样不泄露终端客户、工地位置及经销商经销价。

![原厂B 动力配套厂双盲隔离追偿视图](./assets/183-v6-oem-b-subrogation-double-blind.png)
*图 8-6：/role/oem-subrogation 原厂B（动力配套）视图接入双盲隔离横幅，明示当前委托总代、脱敏渠道/工地编号、GPS 硬屏蔽与打码去 EXIF 策略。*

### 租户级策略治理：P9 身份屏蔽策略配置台（`/role/it-admin`）

租户 IT 管理员可在 P9 治理工作台实时启停 5 项平台级身份屏蔽规则，所有开关即时联动影响 `/telemetry`、`/role/oem-factory`、`/role/oem-subrogation` 与 `/rebates`：
1. 对上游原厂屏蔽经销商/工地真名（`maskDownstreamToUpstream`）；
2. 对下游经销商屏蔽上游制造工厂（`maskUpstreamToDownstream`）；
3. 对上游原厂硬屏蔽 GPS 经纬度与地图（`maskGpsLocationToUpstream`）；
4. 代报原厂前强制照片打码与 EXIF 擦除（`requirePhotoRedactionForUpstream`）；
5. 锁定关闭「原厂大客户直采」通道（`disableHouseAccountCarveout`）。

![P9 租户级对方身份屏蔽策略矩阵配置台](./assets/184-v6-p9-identity-masking-policy-matrix.png)
*图 8-7：/role/it-admin P9 租户 IT 治理工作台中的 5 项「对方身份屏蔽」策略矩阵配置台（identity_masking_policies），支持按租户模式即时热切换。*

### 关键渠道保护边界：总代模式锁定「原厂大客户直采」开关（`/rebates`）

在早期的直营主机厂视角中，`/rebates` 提供「原厂大客户直采例外（House Account Carve-out）」开关；但在 V6.0 总代模式（`MASTER_DISTRIBUTOR`）下，为杜绝原厂绕开总代直采终端大客户，该通道被**平台级硬锁定禁用**，并给出明确治理提示；仅当顶栏切换至**「示范原厂（直营）」**（`DIRECT_OEM`）租户时，该开关才重新解锁用于直营场景演示。

![总代模式下锁定关闭原厂大客户直采通道](./assets/185-v6-rebates-house-account-locked.png)
*图 8-8：/rebates 在 BlueForce 总代模式下自动锁定关闭「原厂大客户直采」开关，防止渠道被上游穿透。*

---

## 8.4 Phase D · 自营双向贸易前半段演示（`/trade`）

当总代希望将软件从「售后与质保底座」自然延伸至**采购与跨境交付前半段**时，可按需开启 `tradeUpstream` 模块（非第三方撮合市场，而是**总代自营背靠背贸易闭环**）：

1. **工厂供货目录（`trade_supplier_catalog_items`）**：仅总代内部可见上游原厂 A/B 的 FOB 采购底价与交期，下游经销商不可见；
2. **双边询报价（`trade_rfqs` / `trade_quotes`）**：下游经销商向总代发起询价，总代汇总上游工厂报价后叠加自营毛利生成对外报价单，全程保持双盲隔离；
3. **背靠背 PO/SO 与付款里程碑（`trade_back_to_back_orders` / `trade_payment_milestones`）**：一份下游销售订单（SO）自动锚定一份上游采购订单（PO），同步追踪 30% 定金、60% 见提单尾款与 10% 质保金节点；
4. **海运/清关追踪与一键铸造序列号台账（`trade_shipments` → `fixed_assets`）**：集装箱清关放行后，点击**「一键铸造入设备序列号台账」**，直接生成带出厂序列号与质保起算基线的 `FixedAsset` 记录，无缝衔接交付 PDI、GPS 远程监控与质保理赔。

![Phase D 自营双向贸易前半段全流程演示](./assets/186-v6-trade-upstream-principal-flow.png)
*图 8-9：/trade Phase D 轻量可开关的自营双向贸易前半段——串联供货目录、双边询报价、背靠背 PO/SO 付款节点、海运清关与一键铸造设备台账。*

---

## 8.5 移动端 V6.0 对齐：照片自动脱敏与无电品类切换（严格 `NO PRICING`）

为确保桌面端与外勤移动端在 V6.0 下的业务规则完全一致，移动端外勤 App（P6 技师采集页）同步新增两项零价格暴露（严格 `NO PRICING`）交互能力：
- **品类装配模式切换**：可在**「照明灯塔 · 含 GPS 小时表」**与**「轮胎 · 无电免 GPS（`requires_gps_hours = false`）」**间即时切换；切至轮胎模式后，自动隐藏发动机小时表校验，提示仅采集轮胎序列号 SN、安装日期与花纹深度，走纯日历质保。
- **代报原厂照片脱敏开关**：默认开启**「自动高斯模糊客户 Logo/车牌 + 擦除 GPS EXIF」**，现场技师拍照上传后仅向总代内部保留完整取证，对外代报上游原厂时自动生成脱敏副本。

![移动端 V6.0 照片自动脱敏与无电品类切换态](./assets/187-v6-mobile-photo-redaction-and-tire-mode.png)
*图 8-10：移动端外勤 App 在采集页支持 V6.0 轮胎无电纯日历模式与代报原厂照片自动打码/去 EXIF 策略（全页面严格 NO PRICING）。*
