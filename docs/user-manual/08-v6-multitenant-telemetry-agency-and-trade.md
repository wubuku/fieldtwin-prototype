# 08 · 多租户 SaaS、核心模块化、GPS 远程监控、双盲代理隔离与双向贸易（V6.0）

本章面向**总代高管 / 渠道运营、上游整机制造工厂（原厂A）、上游动力配套厂（原厂B）、下游区域经销商、现场服务技师及租户 IT 管理员**，系统说明 FieldTwin V6.0 的五大战略能力：**多租户 SaaS 底座、按品类可开关模块化装配、GPS 定位与远程监控核心底座、平台级双盲代理隔离，以及 Phase D 自营双向贸易前半段**，同时覆盖 Happy Path 与关键异常/防护路径。

---

## 8.1 多租户 SaaS 架构与 4 套品类装配预设

FieldTwin 在 V6.0 中将 **BlueForce** 正式建模为**平台 1 号总代租户（`tenant_code = 'blueforce'`, `business_mode = 'MASTER_DISTRIBUTOR'`）**，而非将系统硬编码为某一家企业的内部工具。同一套软件通过 PostgreSQL `FORCE RLS`（`app.tenant_id`）天然支持全部 3 种租户商业模式（`tenants.business_mode`）：**跨境总代（`MASTER_DISTRIBUTOR`：BlueForce / 示范总代B）**、**直营主机厂（`DIRECT_OEM`：示范原厂（直营））**，以及**独立租赁商/经销商自用（`DEALER_OPERATOR`：独立租赁商C（自用））**。

在桌面端顶栏右侧点击**「租户与模块控制条（TenantModuleBar）」**，可即时切换全部 4 个演示租户（3 种商业模式）、4 套品类装配预设与单项功能开关：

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

### 第三种租户商业模式：独立租赁商 / 经销商自用（`DEALER_OPERATOR`）

当平台售卖给拥有自有在管设备池的区域租赁商（如**「独立租赁商C（自用）」**，`TENANT-DLR-04`, `business_mode = 'DEALER_OPERATOR'`）时，顶栏切换租户后系统自动收敛为**自用精简装配**：保留核心 4 件套（序列号台账 + GPS 遥测 + 质保理赔 + 门户）与技师外勤 App，并自动隐藏/关闭上游双向贸易（`tradeUpstream`）、多级返利配额（`rebateQuota`）与配套原厂追偿（`oemSubrogation`），真正做到「同一套 SaaS 覆盖总代、直营原厂与租赁商自用三类客户」。

![独立租赁商C（DEALER_OPERATOR）租户模式自适应精简态](./assets/188-v6-dealer-operator-tenant-mode.png)
*图 8-3：顶栏切换至「独立租赁商C（自用）」（business_mode = DEALER_OPERATOR）后，系统自动收敛为自持设备台账 + GPS + 质保 + 外勤精简模块组合。*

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

### 遥测异常与质保时钟风控路径：离线超 72h 降级 OCR & 小时表倒拨篡改硬冻结

在极寒油田或偏远矿区，GPS 硬件并非永远在线，且存在人为篡改/倒拨小时表的舞弊风险。`/telemetry` 内置完整的异常路径风控栏（`telematics_devices.heartbeat_stale_after_hours = 72`、`telematics_alarms.alarm_category`）：
- **心跳超时离线降级（`STALE_HEARTBEAT > 72h`）**：当终端超过 72 小时无心跳时，质保理赔不会死锁，而是自动降级为 `meter_source = 'OCR_PHOTO'`（要求现场技师通过移动端拍摄实体小时表并通过 OCR 置信度闸门），一键发起按钮同步切换为「降级 OCR 拍照发起理赔」；
- **小时表倒拨篡改硬冻结（`METER_ROLLBACK_SUSPECTED`）**：若最新上报读数（如 `1,610.0 HRS`）低于历史已核验峰值（`1,842.4 HRS`），系统立即写入 `CRITICAL` 级告警（`alarm_category = 'METER_ROLLBACK_SUSPECTED'`），**硬锁禁用「一键发起质保理赔」按钮**并转入工程/质保复核。

![遥测小时表倒拨篡改硬冻结与 72h 离线降级风控栏](./assets/191-v6-telemetry-stale-and-rollback-anomalies.png)
*图 8-5：/telemetry 遥测异常风控演练——模拟小时表倒拨篡改触发 METER_ROLLBACK_SUSPECTED 红色告警并硬锁一键质保发起；同时支持模拟 >72h 离线自动降级为 OCR_PHOTO。*

- **电子围栏越界告警与风控核查派发（`GEOFENCE_BREACH`）**：为防范租赁设备被私自拖离工地或下游跨区串货，当设备驶离授权作业区（如 `SITE-014B` 半径 2.0 km 围栏外 18.4 km）时，系统自动写入 `telematics_alarms (alarm_category = 'GEOFENCE_BREACH', severity = 'CRITICAL')`，在实时地图叠绘红色虚线越界警示圈并支持一键派发资产风控核查单（`#RECOVERY-2026-0418`）与跨区质保冻结；若由上游原厂视角查看，精确经纬度与工地真名仍受 `v_oem_telemetry_sanitized` 硬屏蔽。

![/telemetry 电子围栏越界告警（GEOFENCE_BREACH）、地图警示圈与风控核查派发](./assets/224-v6-telemetry-geofence-breach.png)
*图 8-5a：/telemetry 触发 GEOFENCE_BREACH 电子围栏越界告警——实时地图标示红色越界警示圈（+18.4 km），支持一键生成风控核查单 #RECOVERY-2026-0418 并锁定跨区免费质保结算。*

### 行级数据隔离（`FORCE RLS`）：下游经销商访问 `/telemetry` 仅见本公司设备

当下游经销商角色（P5 / P7 / P12，归属 `DLR-001`）访问 `/telemetry` 时，行级安全策略（`FORCE RLS`）自动将设备台账与实时地图收敛至本公司名下资产，彻底屏蔽跨经销商（如 `DLR-002` 及 `BF-UTV800-2026-0318`）的设备与位置信息：

![P7 经销商访问 /telemetry 触发行级 RLS 隔离](./assets/200-v6-telemetry-p7-dealer-rls-isolated.png)
*图 8-19：P7 经销商进入 /telemetry 时顶部显示 FORCE RLS 行级隔离横幅，仅展示 DLR-001 名下 3 台设备，跨经销商 DLR-002 资产零暴露。*

---

## 8.3 平台级「双盲代理隔离」与租户身份屏蔽策略台

对于以总代为核心的跨境设备经销业务，**保护上下游渠道归属**是决定软件能否落地的核心卖点。FieldTwin V6.0 将「对方身份屏蔽」做成**按租户与角色可配置的平台级原生能力（`identity_masking_policies`）**：

- **向上游原厂屏蔽下游**：原厂只看到当前总代（如 `BlueForce`）是唯一客户；下游经销商与工地仅暴露匿名编号（`DLR-001`、`SITE-014B`）与设备序列号（SN）；理赔现场照片在代报原厂前强制执行**自动打码（模糊客户 Logo/车牌）+ 擦除 GPS EXIF 坐标**。
- **向下游经销商屏蔽上游**：经销商门户只看到当前总代（`BlueForce`）为唯一供货方与质保受理方，不暴露上游中国整机厂、配套动力厂及 FOB 采购底价。

### 视角一：原厂A · 整机制造工厂只读门户（`/role/oem-factory`）

面向整机工厂的质量/售后对接人，展示总代名义代报的理赔单、序列号、权威小时数、DTC 故障码以及已打码去 EXIF 的现场照片，所有位置坐标与下游商业实体名称均受双盲策略保护。

![原厂A 整机制造工厂只读门户与双盲隔离视图](./assets/182-v6-oem-factory-a-double-blind.png)
*图 8-6：/role/oem-factory 原厂A（整机工厂）只读视角——仅见 BlueForce 为唯一客户，下游以 DLR-001 / SITE-014B 脱敏呈现，GPS 位置硬屏蔽且照片已打码去 EXIF。*

#### 异常 / 安全探针路径：原厂越权尝试下载未打码原图与经销商联系方式（`HTTP 403`）

当上游原厂试图越权请求未打码原始照片（含 EXIF GPS 坐标）或下游经销商/工地真实联系方式时，平台安全策略立即返回 **`HTTP 403 AGENCY_ISOLATION_DENIED`** 阻断请求，并写入不可变安全审计日志。

![原厂A 越权探针触发 HTTP 403 AGENCY_ISOLATION_DENIED 拦截](./assets/192-v6-oem-a-unmasked-probe-403-blocked.png)
*图 8-7：原厂A 门户点击越权请求未打码原图/经销商联系信息，触发 HTTP 403 AGENCY_ISOLATION_DENIED 硬拦截与不可变审计留痕。*

当原厂A 对代报理赔包的故障证据存疑时，可点击**「退回要求补件（REQUEST_MORE_EVIDENCE）」**，单据状态即时流转为 `REQUEST_MORE_EVIDENCE` 并经由总代租户中转通知下游经销商补充现场照片或检定记录，全程不暴露任何经销商真实身份：

![原厂A 退回要求补件（REQUEST_MORE_EVIDENCE）状态](./assets/194-v6-oem-a-request-more-info.png)
*图 8-15：原厂A 在只读隔离门户触发 REQUEST_MORE_EVIDENCE 补件分支，经由总代租户双盲中转而不直连下游。*

#### Phase D 上游工厂采购订单履约、装运前检验（Pre-Ship QC）与下游贸易隔离（`HTTP 403`）

开启 Phase D 双向贸易模块后，原厂A 在同一协同台（`/role/oem-factory`）可直接查看以总代为唯一买方的上游采购订单（`#PO-2026-BF-0088`，`trade_orders × order_payment_milestones × ocean_shipments`），依次推进**确认接单排产（`IN_PRODUCTION`）→ 装运前检验合格（`PRE_SHIP_QC_PASSED`）→ 锁定集装箱待发运（`READY_TO_SHIP`）**；若原厂试图探查 `trade_order_links` 关联的下游经销商销售单（SO）或总代转售毛利，系统立即返回 **`HTTP 403 TRADE_ISOLATION_DENIED`** 硬拦截。

![原厂A Phase D 上游采购订单装运前检验与下游销售单 403 硬隔离](./assets/225-v6-oem-factory-trade-po-qc.png)
*图 8-15a：/role/oem-factory 原厂A 视角完成 #PO-2026-BF-0088 装运前检验并锁柜待发运（READY_TO_SHIP），同时对下游经销商 SO 与转售毛利探测触发 HTTP 403 TRADE_ISOLATION_DENIED。*

### 总代代报原厂前强制打码校验闸门（`/warranty` · Happy Path 与未打码拦截）

在总代 P1 质保核定工作台（`/warranty`）向原厂A/原厂B 以总代名义代报理赔（`upstream_warranty_submissions`）时，系统严格执行 `identity_masking_policies.require_media_redaction = true` 闸门：
- **异常路径（未打码原图硬拦截 · `HTTP 422 REDACTION_REQUIRED`）**：若审核员切至「未打码原图预览」状态，系统立即弹出红色阻断告警并**禁用代报按钮**，杜绝含客户 Logo、车牌或 GPS EXIF 的原图误发至上游工厂；
- **正向路径（`EXIF_STRIPPED` 校验通过并代报）**：保持打码与 EXIF 擦除状态（`media_redaction_records`，PG `BYTEA 1.42 MiB`）后，一键生成以当前总代名义报送的代报单 `#UP-WC-2026-0891`。

![质保工作台未打码原图触发 HTTP 422 REDACTION_REQUIRED 阻断代报](./assets/189-v6-warranty-unredacted-proxy-blocked.png)
*图 8-8：/warranty 切换为未打码原图时，策略引擎强制触发 HTTP 422 REDACTION_REQUIRED 并禁用向原厂代报按钮。*

![质保工作台 EXIF_STRIPPED 脱敏通过并完成以总代名义代报原厂](./assets/190-v6-warranty-redacted-proxy-submitted.png)
*图 8-9：/warranty 通过 EXIF 擦除与打码校验后，以 BlueForce 名义成功生成代报单 #UP-WC-2026-0891（upstream_warranty_submissions）。*

### 视角二：原厂B · 动力配套厂代位追偿门户（`/role/oem-subrogation`）

面向发动机/控制器等核心外购件配套厂，在原有代位追偿证据包、70% 折让分摊与具有约束力的仲裁闭环基础上，V6.0 统一接入**双盲代理隔离横幅**，确保追偿协作同样不泄露终端客户、工地位置及经销商经销价。

![原厂B 动力配套厂双盲隔离追偿视图](./assets/183-v6-oem-b-subrogation-double-blind.png)
*图 8-6：/role/oem-subrogation 原厂B（动力配套）视图接入双盲隔离横幅，明示当前委托总代、脱敏渠道/工地编号、GPS 硬屏蔽与打码去 EXIF 策略。*

当租户按业务模式（如独立租赁商自用或轮胎极简套餐）关闭 `oemSubrogation` 模块后，访问 `/role/oem-subrogation` 即时触发运行期守卫（`MODULE_NOT_ENTITLED · OEMSUBROGATION = FALSE`），同步保护 `/role/rma-inspector`（`rmaInspection`）与 `/role/finance`（`erpIntegration` 手工 CSV 降级）：

![关闭配套原厂追偿模块后触发 MODULE_NOT_ENTITLED 运行期守卫](./assets/201-v6-p8-subrogation-module-disabled-guard.png)
*图 8-20：关闭 oemSubrogation 模块后，P8 配套原厂追偿视图进入 MODULE_NOT_ENTITLED 运行期守卫态并支持租户管理员一键启用恢复。*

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

1. **工厂供货目录（`products × supplier_products`）**：仅总代内部可见上游原厂 A/F/G 的 FOB 采购底价与交期，下游经销商不可见；
2. **双边询报价与毛利红线（`trade_rfqs` · `trade_orders / trade_order_links`）**：下游经销商向总代发起询价，总代汇总上游工厂报价后叠加自营毛利生成对外报价单，全程保持双盲隔离；若汇率波动（如 USD/CAD 由 `1.3600` 飙升至 `1.4900`）导致综合毛利率跌破 `15.0%` 红线，系统触发 **`MARGIN_BELOW_FLOOR`** 硬阻断自动生成背靠背 PO/SO，需财务/总监审批或重新报价；
3. **背靠背 PO/SO 与付款里程碑（`trade_orders + trade_order_links` / `order_payment_milestones`）**：一份下游销售订单（SO）自动锚定一份上游采购订单（PO），同步追踪 30% 定金、工厂质检、50% 装船前尾款与 20% 到港清关节点；
4. **海运/清关追踪与一键铸造序列号台账（`ocean_shipments` → `fixed_assets`）**：集装箱清关放行后，点击**「清关放行并一键生成 SN 台账」**，直接写入 `fixed_assets` 并绑定租户 GPS 终端，无缝衔接交付 PDI、GPS 远程监控与质保理赔。

![Phase D 自营双向贸易前半段全流程演示](./assets/186-v6-trade-upstream-principal-flow.png)
*图 8-13：/trade Phase D 轻量可开关的自营双向贸易前半段——串联供货目录、双边询报价、背靠背 PO/SO 付款节点、海运清关与一键铸造设备台账。*

### 异常路径：海关查验扣留阻断台账铸造（`CUSTOMS_HOLD`）与汇率毛利红线拦截

若到港集装箱被温哥华港海关抽检扣留（`ocean_shipments.customs_status_id = 'CUSTOMS_HOLD'`），系统立即弹出红色告警并**硬锁禁用「清关放行并一键生成 SN 台账」按钮**，严防未清关资产提前流入下游可售库存或误绑定 GPS/质保时钟；解除查验后方可恢复放行入账。

![Phase D 海关查验扣留（CUSTOMS_HOLD）硬锁禁止铸造 SN 台账](./assets/193-v6-trade-customs-hold-intake-blocked.png)
*图 8-14：/trade 物流清关页签模拟 CUSTOMS_HOLD 海关查验扣留，系统强制阻断 fixed_assets 序列号台账生成与 GPS 绑定。*

### 异常路径与权限隔离：下游经销商双盲屏蔽（`/trade`）与模块未开通运行期守卫（`MODULE_NOT_ENTITLED`）

- **下游经销商访问 `/trade` 双盲隔离**：当下游经销商角色（P7 / P12）直接访问 `/trade` 路由且租户开启 `mask_upstream_to_downstream = true` 时，系统自动切换至**下游隔离采购视角**，仅展示总代（如 BlueForce）作为唯一供货方的订单履约状态，**彻底屏蔽上游原厂A/F/G、FOB 出厂价及 USD 采购结算信息**（P5 经销商服务台同步展示双盲唯一供货商横幅）：

![P7 经销商直访 /trade 触发下游双盲隔离视图](./assets/195-v6-trade-p7-double-blind.png)
*图 8-16：P7 经销商访问 /trade 时进入双盲隔离视图，上游工厂名称、FOB 出厂价与 USD 结算信息零暴露。*

- **模块开关运行期守卫（`MODULE_NOT_ENTITLED`）**：当租户在顶栏模块配置抽屉中关闭 `tradeUpstream`（或 `rebateQuota`）模块后，访问对应业务页面时即时触发运行期守卫，明确提示 `MODULE_NOT_ENTITLED` 并提供租户管理员一键启用恢复入口：

![关闭双向贸易模块后触发 MODULE_NOT_ENTITLED 运行期守卫](./assets/196-v6-module-not-entitled-guard.png)
*图 8-17：关闭 tradeUpstream 模块后，/trade 页面进入运行期守卫态（MODULE_NOT_ENTITLED），支持管理员一键启用恢复。*

---

## 8.5 移动端 V6.0 对齐：照片自动脱敏与无电品类切换（严格 `NO PRICING`）

为确保桌面端与外勤移动端在 V6.0 下的业务规则完全一致，移动端外勤 App（P6 技师采集页）同步新增两项零价格暴露（严格 `NO PRICING`）交互能力：
- **品类装配模式切换**：可在**「照明灯塔 · 含 GPS 小时表」**与**「轮胎 · 无电免 GPS（`requires_gps_hours = false`）」**间即时切换；切至轮胎模式后，自动隐藏发动机小时表校验，提示仅采集轮胎序列号 SN、安装日期与花纹深度，走纯日历质保。
- **代报原厂照片脱敏开关**：默认开启**「自动高斯模糊客户 Logo/车牌 + 擦除 GPS EXIF」**，现场技师拍照上传后仅向总代内部保留完整取证，对外代报上游原厂时自动生成脱敏副本。

![移动端 V6.0 照片自动脱敏与无电品类切换态](./assets/187-v6-mobile-photo-redaction-and-tire-mode.png)
*图 8-10：移动端外勤 App 在采集页支持 V6.0 轮胎无电纯日历模式与代报原厂照片自动打码/去 EXIF 策略（全页面严格 NO PRICING）。*

切至**无电轮胎模式**后，移动端采集页会自动**隐藏 GPS 围栏偏离开关与换表核验入口**，并将工时表卡片替换为**轮胎 DOT 序列号、装车日期（纯日历 9.5/24 月）与实测花纹深度选择器（18 mm / 12 mm / 6 mm）**，全程严守 `NO PRICING`：

![移动端无电轮胎模式 DOT 码与花纹深度采集卡片](./assets/197-mobile-v6-tire-dot-tread-capture.png)
*图 8-18：移动端切至轮胎无电模式后自动隐藏 GPS/工时控件，展示 DOT 序列号与花纹深度实测卡片（12 mm 选中态，严格 NO PRICING）。*

---

## 8.6 UTV / 叉车品类交车验收（PDI Commissioning）与质保时钟激活

针对 UTV、叉车等高价值经销网络设备（受 `modules.pdiCommissioning` 开关控制，如轮胎极简预设自动关闭），经销商服务主管（P5）在向终端客户交车前须完成 3 项强制 PDI 核验（VIN/铭牌 SN 核验、四驱传动/液压与制动安全测试、客户交车签收与操作培训）：

- **异常路径（`HTTP 422 PDI_CHECKLIST_INCOMPLETE`）**：若存在未勾选的必检安全项（如四驱传动与制动测试未勾选），系统硬阻断交车签收并禁止激活质保时钟，严防带病交车引发首月高额理赔：

![P5 UTV 交车验收未勾选必检项触发 HTTP 422 硬阻断](./assets/198-v6-p5-utv-pdi-incomplete-422-blocked.png)
*图 8-21：P5 在 UTV-800 交车验收卡片漏选安全测试项并提交，系统触发 HTTP 422 PDI_CHECKLIST_INCOMPLETE 阻断交车与质保时钟起算。*

- **主路径（`PDI_COMPLETED · WARRANTY_CLOCK_ACTIVE`）**：补齐全部 3 项必检项并提交后，系统写入 `fixed_asset_registrations` 与 `asset_warranty_clocks`（`clock_start_basis = 'PDI_HANDOVER'`），正式起算 24 个月 / 2,000 小时质保时钟：

![P5 UTV 交车验收通过并正式激活质保时钟](./assets/199-v6-p5-utv-pdi-warranty-activated.png)
*图 8-22：P5 完成全部 3 项 PDI 核验后提交，系统将 UTV-800 状态推进至 PDI_COMPLETED 并正式激活 24 月 / 2,000 小时质保时钟。*

---

## 8.7 全路由模块化运行时降级守卫、终端扫码双盲拦截与 OPS 多租户开通矩阵

除 `/trade`、`/rebates`、P8、P11 与 P3 外，平台在首页（`/`）、工程 BOM（P4）、技师离线采集（P6）、终端扫码门户（EU）以及 SaaS 平台治理平面（OPS）实现了全链路的模块化降级与双盲隔离一致性：

1. **首页与工程 BOM 的 `parts3dTwin = false` 2D 降级模式（`/` & `/role/bom`）**：当租户选用「轮胎极简（无电）」「灯塔 MVP」等未开通 3D 备件数字孪生的预设时，首页自动切换至 **2D 序列号与核心备件台账回退视图**，P4 工程 BOM 同步隐藏 WebGL 3D 画布并保留 L0→L3 2D 目录、ECN 切替与标准工时（SRT）维护（严格 `NO PRICING`），管理员均可一键恢复 3D 模块。

![首页关闭 3D 备件孪生模块后的 2D 序列号台账回退视图](./assets/202-v6-home-3d-disabled-2d-fallback.png)
*图 8-23：关闭 parts3dTwin 后，首页触发 MODULE_NOT_ENTITLED 守卫并自动呈现 2D 序列号与核心备件台账回退表。*

![P4 工程 BOM 在 parts3dTwin=false 下的 2D 目录降级模式](./assets/203-v6-p4-bom-2d-fallback-no-pricing.png)
*图 8-24：P4 工程 BOM 在 parts3dTwin=false 下免加载 WebGL，保持 2D BOM 维护与严格 NO PRICING 隔离。*

2. **技师离线 App 模块未开通守卫（P6 `/role/field-mobile`）**：在 `mobileOffline = false`（如轮胎极简预设）时，P6 视图即时展示 `MODULE_NOT_ENTITLED` 守卫卡片，引导改由经销商服务门户（Web）提交序列号/DOT 编码，并支持租户管理员一键启用离线 App（严格 `NO PRICING`）。

![P6 技师端关闭 mobileOffline 模块触发运行期守卫与 Web 提报引导](./assets/204-v6-p6-mobile-offline-disabled-guard.png)
*图 8-25：P6 技师视图在 mobileOffline=false 下触发运行期守卫，提示转由 Web 门户提报或一键恢复离线 App。*

3. **终端用户扫码门户双盲防绕行护栏（EU `/role/end-user-qr`）**：在总代隔离模式（如 BlueForce，`maskUpstreamToDownstream = true` 且 `houseAccountsEnabled = false`）下，扫码页顶部明确宣告总代为唯一服务供货方并隐藏上游原厂；若触发「大客户直采（House Account）」分支，系统弹出 `AGENCY_ISOLATION_GUARD (HOUSE_ACCOUNT_DISABLED)` 红色硬拦截并禁用原厂直连派单按钮，防止上游原厂绕过总代直接对接终端客户（仅「示范原厂（直营）」租户允许开启原厂直服）。

![EU 终端扫码页在总代隔离模式下硬拦截大客户原厂直连绕行](./assets/205-v6-eu-house-account-agency-guard.png)
*图 8-26：BlueForce 总代租户下，EU 扫码页隐藏上游原厂身份并在大客户直采分支触发 AGENCY_ISOLATION_GUARD 硬拦截。*

4. **SaaS 平台治理平面四租户开通矩阵（OPS `/role/platform-ops`）**：OPS 运维控制台在严格保持零业务明细（Zero Business Rows）与 `NO PRICING` 的前提下，展示 4 个 SaaS 租户的商业模式（`GENERAL_DISTRIBUTOR` / `OEM_DIRECT` / `FLEET_SELF_USE`）、双盲屏蔽开关、大客户直采策略与默认开通模块数，支持控制面一键切换巡检。

![OPS 平台治理平面 V6.0 四租户开通与双盲策略矩阵](./assets/206-v6-ops-four-tenant-provisioning-matrix.png)
*图 8-27：OPS 控制台新增 V6.0 四租户 SaaS 开通与双盲策略矩阵（纯控制面元数据，零业务明细与零价格暴露）。*

---

## 8.8 渠道自用守卫、下游双盲收口（P7/P12）与移动端无电 3D 降级

为确保多租户商业模式与双盲隔离在每一个角色工作台和移动端标签页中均无死角落地，平台在 P2、P7、P12 与移动端 3D 标签页补齐了最后四处关键防线：

1. **P2 渠道治理的 `DEALER_OPERATOR` 自用模式守卫（`/role/channel`）**：当租户切换为「独立租赁商C（自用）」模式时，P2 顶栏立即展示 `DEALER_OPERATOR · SELF-USE MODE` 提示卡片，明确该租户无下级经销渠道且返利配额模块未开通（`rebateQuota = false`），并提供一键切回 BlueForce 总代视角的快捷按钮。

![P2 渠道治理在独立租赁商自用模式下的守卫与返利禁用态](./assets/207-v6-p2-dealer-operator-self-use-guard.png)
*图 8-28：独立租赁商C（自用）租户下，P2 自动弹出 DEALER_OPERATOR 自用守卫并屏蔽返利模拟入口。*

2. **P7 经销商老板与 P12 备件财务双盲脱敏及返利模块守卫（`/role/dealer-exec` & `/role/dealer-finance`）**：在总代双盲隔离（`maskUpstreamToDownstream = true`）下，P7 与 P12 顶部均宣告总代为唯一供货与结算方；P7 召回通告中的上游配套厂名称与 P12 备件目录中的「原厂B / 原厂C」名称均自动脱敏为「BlueForce 授权配套总成」，同时在 `rebateQuota = false` 预设下自动将 `/rebates` 跳转收敛为模块未开通标识。

![P7 经销商老板门户双盲唯一供货方横幅、召回脱敏与返利守卫](./assets/208-v6-p7-downstream-double-blind-and-no-rebate.png)
*图 8-29：P7 门户启用下游双盲脱敏（屏蔽原厂B）并在 rebateQuota=false 下锁定返利入口。*

![P12 经销商备件与财务门户双盲目录脱敏与返利模块守卫](./assets/209-v6-p12-parts-double-blind-and-no-rebate.png)
*图 8-30：P12 备件库存与财务对账台自动脱敏原厂B/原厂C 名称，仅呈现 BlueForce 授权料号与返利未开通标识。*

3. **移动端轮胎无电模式的 3D 标签页 2D 回退（`parts3dTwin = false`）**：当移动端切换至「轮胎极简（无电）」产品线后，点击底部「3D 备件」标签页不再加载灯塔 WebGL 3D 画布，而是切换为 **2D 轮胎结构与 DOT / 花纹核验回退视图**（零 `<canvas>`、严格 `NO PRICING`），并支持一键切回灯塔 3D+GPS 模式。

![移动端轮胎无电模式点击 3D 标签页的 2D DOT 核验回退视图](./assets/210-mobile-v6-tire-3d-disabled-fallback.png)
*图 8-31：移动端在轮胎无电模式下进入 3D 标签页，自动降级为 2D DOT/花纹核验视图（零 WebGL 画布、零价格）。*

---

## 8.9 14/14 桌面全角色租户双盲对齐（P5/P10/AGT）与移动端上游工厂全链路脱敏

经过第 35 轮全量走查，桌面端 14 类角色视图与移动端现场 App 全部实现 100% 租户感知与双盲隔离一致性：

1. **P5 经销商服务台双盲话术一致化（`/role/dealer-service`）**：在总代双盲隔离（`maskUpstreamToDownstream = true`）下，工单提报按钮、复核进度与争议申诉文案自动指向总代核赔中心（如「提交至 BlueForce 核赔预审」），彻底消除对下游暴露「提交至原厂」的措辞残留。
2. **P10 售后总监四眼代报上游审批闸门（`/role/director`）**：在 `MASTER_DISTRIBUTOR` 模式下，P10 顶部呈现总代四眼代报护栏，明确超过 \$250 CAD 的特批覆写必须完成照片打码（`EXIF_STRIPPED + LOGO_BLURRED`）且仅透传 `DLR-001/SITE-014B` 代号方可向原厂A发起上游代报。

![P10 售后总监四眼原则与总代上游代报打码闸门](./assets/211-v6-p10-four-eyes-upstream-proxy-guard.png)
*图 8-32：P10 四眼复核队列接入总代双盲代报闸门，确保超额特批后仍经脱敏打码才推送上游原厂。*

3. **AGT 系统 AI 流水线 MCP 双盲策略强制执行器（`/role/system-agent`）**：AGT 审计控制台实时读取并展示当前租户的 5 项 `identity_masking_policies` 脱敏开关，保证只读 MCP 工具边界零跨端身份与 GPS 坐标泄露。

![AGT 系统 AI 流水线与只读 MCP 双盲脱敏策略执行器](./assets/212-v6-agt-mcp-double-blind-policy-guard.png)
*图 8-33：AGT 视图实时呈现租户级 MCP 双盲策略执行状态（ZERO_CROSS_SIDE_LEAK），防止 LLM 提示词或工具返回越权。*

4. **移动端 P6 技师 3D 备件与资产列表上游配套厂双盲脱敏**：移动端在 3D 选件详情卡与设备台账中自动将上游配套原厂名称与穿透追偿路由脱敏为「BlueForce 授权 / BlueForce 核赔通道」，并置顶「双盲隔离 · 唯一供货方 BlueForce · NO PRICING」徽标。

![移动端 P6 3D 备件详情卡双盲隔离与上游配套厂脱敏态](./assets/213-mobile-v6-p6-double-blind-parts-and-assets.png)
*图 8-34：移动端 P6 3D 备件详情卡自动隐藏上游配套厂名称与穿透路径，全程仅展示唯一供货方 BlueForce 与严格 NO PRICING。*

5. **全局 AI 代做助手抽屉（`AgentAssistDrawer`）双盲越权 403 拦截与零价格隔离**：全局浮窗抽屉同步接入当前租户 `identity_masking_policies` 与 `NO PRICING` 掩码，新增第 6 项「双盲越权测试（探查下游真名/GPS）」按钮，点击即触发 `HTTP 403 AGENCY_ISOLATION_DENIED` 硬拦截并写入不可变安全审计日志。

![全局 AI 助手抽屉第 6 项双盲越权 403 硬拦截与零跨端泄露验证](./assets/214-v6-agent-drawer-double-blind-403-block.png)
*图 8-35：全局 AI 代做助手抽屉接入租户级双盲策略，拦截跨端真名/原始 GPS 探测并返回 HTTP 403 AGENCY_ISOLATION_DENIED。*

6. **移动端 EU 扫码门户大客户直采双盲隔离齐平（`eu_qr` · `AGENCY_ISOLATION_GUARD`）**：移动端零登录扫码页在「大客户直服」分支下与桌面端 EU（图 8-26）完全齐平——默认总代模式（`MASTER_DISTRIBUTOR`）自动拦截绕过总代直连上游原厂派单（禁用派单按钮并展示 `AGENCY_ISOLATION_GUARD` 红色护栏），仅在切换为 `DIRECT_OEM` 直营主机厂模式后解锁直连派单（`#WO-OEM-2026-308`），全程严守 `NO PRICING` 与双语零泄漏。

![移动端 EU 扫码门户大客户直服总代双盲隔离拦截（AGENCY_ISOLATION_GUARD）](./assets/215-mobile-v6-eu-house-account-agency-guard.png)
*图 8-36：移动端 EU 扫码门户在默认 MASTER_DISTRIBUTOR 模式下硬拦截大客户原厂直连绕行，与桌面端双盲护栏 100% 齐平且严守 NO PRICING。*


7. **第三人称对称贸易订单与多对多关联拓扑（`trade_orders` + `trade_order_links`）**：在 `/trade` 订单与付款里程碑页签内，新增第三人称 M:N 订单关联拓扑切换面板，支持在 `1:1 背靠背（BACK_TO_BACK）`、`1:N 拆单分配（SPLIT_ALLOCATION）`、`N:1 集采拼单（CONSOLIDATED_SOURCING）` 与 `厂直发（DROPSHIP）` 间实时切换验证，彻底消除第一人称“我方采购/销售”视角硬编码。

![/trade 第三人称对称贸易订单与 1:N 拆单分配 M:N 关联拓扑视图](./assets/216-v6-trade-mn-order-links.png)
*图 8-37：`/trade` 订单页签的 `trade_orders + trade_order_links` 1:N 拆单分配态（`SPLIT_ALLOCATION`），展示 `PO-2026-CN-041 (qty=4) → SO-2026-CA-088 (2) + SO-2026-CA-091 (2)` 及对称主客体隐私边界。*
