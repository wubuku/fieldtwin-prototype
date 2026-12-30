# 第 04 章 · 工程 BOM、L0→L3 渐进演进与 3D 数字孪生

> **适用角色**：P4（售后工程与 BOM 管理员 `OEM_SERVICE_ENG_ADMIN`，严格遵循 `NO PRICING` 隔离）、P1（理赔经理，只读引用 BOM 与 3D 热点）。
> **核心场景**：Apache OFBiz 统一 `Product × ProductAssoc` 模型、零阻断 L0→L3 冷启动演进、理赔反哺 BOM 候选收件箱、PostgreSQL `BYTEA` 零 S3 3D 资产托管与原生 Three.js 爆炸图联动。

## 4.1 统一 `Product × ProductAssoc` 与 L0→L3 渐进成熟度

传统工业软件往往强制要求在上线前录全所有机型的 3D 模型和完整 BOM，导致项目卡死在数据准备期。FieldTwin 采用 **统一产品实体（`products`）+ 时态产品关联（`product_assocs`）**，取消僵化的「整机/零件」双表枚举，支持任意机型从 **L0 零数据冷启动** 渐进演进至 **L3 实时 3D 爆炸图**：

| 成熟度 | 含义 | 数据要求 | 在理赔与外勤端的降级表现 |
|--------|------|----------|--------------------------|
| **L0** | 无 BOM / 无 3D（冷启动） | 仅需整机主记录（如 `LH-750K` 75 万 BTU 无焰工业加热器，0 条子件边） | 走协议 `fallback_policy`，允许自由填报故障件号与工时，由人工复核后反哺建库 |
| **L1** | 平面清单 / 2D 规格书 | 挂载 PDF 手册或静态 2D 简图，无结构化子件边 | 展示 2D 文档与常规质保规则 |
| **L2** | 结构化时态 BOM + SRT | 已建立 `product_assocs` 子件关系与标准工时（如 `LT20-LED` 4 条活跃边），无 3D 网格 | 启用自动 SRT 工时截断与易损件黑名单校验，界面显示 2D 规格书 |
| **L3** | 结构化 BOM + 实时 3D 爆炸图 | 具备 `product_assocs.mesh_binding_json` 多前缀网格绑定与 PostgreSQL `BYTEA` `.glb` 模型（如 `BF-4LTHB7P` 12 组 / 19 项子件、`G100-T4F`） | 桌面端与移动端均支持原生 Three.js 实时旋转、爆炸滑块、点击 3D 部件双向高亮 BOM 与 SRT 工时 |

- **工程变更通知（ECN）时态 BOM 切版（`from_date` / `thru_date` × `standard_repair_times`）**：当某总成（如 `ST-4420-12V` 启动马达）升级为改款料号（`ST-4420-12V-REV2`）且标准工时由 `2.0h` 优化为 `1.5h` 时，P4 点击 **「执行 ECN 时态切版」**，系统自动为旧边写入 `thru_date = 2026-12-30`、为新边写入 `from_date = 2026-12-31`，确保新批次按新版核定而历史理赔工单零破坏。

![P4 工程变更通知 ECN 时态 BOM 切版与 SRT 工时更新](./assets/112-desktop-p4-ecn-temporal-cutover.png)
*图 4-1a：P4 执行 `ECN-2026-1231` 时态切版——旧边 `ST-4420-12V` 归档封口（`thru_date=2026-12-30`）而新边 `ST-4420-12V-REV2` 生效（`from_date=2026-12-31 · SRT 1.5h`），历史理赔工单可追溯零破坏。*

- **批次质量召回通告（`FSB-2026-014 · lots × product_assocs × fixed_assets`）**：当特定生产批次（如 `LOT-KB-2026-Q3-088` Kubota 燃油导轨冶金批次）检出质量缺陷时，P4 点击 **「发布批次召回通告」**，系统自动反查在管设备池受影响机组（`14 台`），并对其中 `3 台` 已超保机组自动启用 `recall_bypass_warranty_expiry = true` 豁免过保拦截，同时严守 P4 `NO PRICING` 隔离。

![P4 发布批次质量召回通告 FSB-2026-014 与超保豁免命中视图](./assets/125-desktop-p4-lot-recall-fsb-campaign.png)
*图 4-1a2：P4 批次召回通告态（`FSB-2026-014 · LOT-KB-2026-Q3-088`）——基于 `lots × product_assocs × fixed_assets` 实时锁定 14 台受影响机组（含 3 台超保豁免），全程严守 `NO PRICING`。*

- **供应商交叉料号对照与 500h 强制保养模板（`supplier_products × good_identifications × product_maints`）**：P4 点击 **「查看供应商交叉料号 & 500h 保养模板」**，可在严守 `NO PRICING`（零金额）前提下核对 OEM 料号 `ST-4420-12V` 与 Kubota（`1G962-63012`）、Denso（`428000-1180`）的跨厂对照映射，并维护 `PREVENTIVE_500H` 强制保养清单（机油滤芯 `FLT-G100-PM500`、柴油滤芯 `FLT-G100-FUEL500`、气门间隙检查 `VALVE-CLR-500H`），直接驱动理赔端 `CHK-04 WARRANTY_PM_LOG_GATE` 门禁。

![P4 供应商交叉料号对照表与 500h 强制保养模板维护视图（NO PRICING）](./assets/139-desktop-p4-supplier-crossref-pm-template.png)
*图 4-1a3：P4 交叉料号与保养模板视图——联动 `supplier_products`、`good_identifications` 与 `product_maints`（`PREVENTIVE_500H` 驱动 `CHK-04`），全程严格执行 `NO PRICING · ZERO AMOUNTS`。*

- **油田选装特征矩阵与产品类别归属（`product_features × product_feature_appls × product_category_members`）**：P4 点击 **「查看油田选装特征矩阵」**，可在严格 `NO PRICING` 前提下检视 `G100-T4F` 的三大油田选装特征——极寒 `-40°C` 缸体预热包（`FEAT-ARCTIC-40C`，直接关联极寒质保覆写资格）、油田正压空气切断防爆阀（`FEAT-PAS-VALVE`，井场 H2S 安全合规）及 `480V/208V` 双压切换开关（`FEAT-DUAL-VOLT`），使工程特征配置与质保/合规规则打通。

![P4 油田选装特征矩阵与产品类别归属维护视图（NO PRICING）](./assets/149-desktop-p4-product-features-matrix.png)
*图 4-1a4：P4 油田选装特征矩阵视图——展示 `product_features × product_feature_appls × product_category_members` 3 项核心油田配置（`FEAT-ARCTIC-40C` / `FEAT-PAS-VALVE` / `FEAT-DUAL-VOLT`），全程严格执行 `NO PRICING`。*

- **多层级产品资料可见范围治理（`product_contents × data_resources.visibility_scope`）**：P4 点击 **「管理产品资料可见范围 (`product_contents`)」**，可在严守 `NO PRICING` 前提下为同款机型的技术文档分级授权——面向终端扫码用户的 `PUBLIC_QR`（如操作员快速手册）、仅限授权经销商门户与离线技师的 `DEALER_PORTAL`（如维修电路图与扭矩手册），以及严禁流出的 `OEM_INTERNAL`（如原厂内部工艺与质量分析报告），从数据层杜绝机密工程图纸越权泄露。

![P4 产品技术资料三级可见范围治理视图（NO PRICING）](./assets/154-desktop-p4-content-visibility-tiers.png)
*图 4-1a5：P4 产品资料分级可见范围治理——展示 `product_contents × data_resources.visibility_scope`（`PUBLIC_QR` / `DEALER_PORTAL` / `OEM_INTERNAL`）三层权限边界，全程严格执行 `NO PRICING`。*

## 4.2 理赔反哺 BOM 候选收件箱（L0 → L2 自动化沉淀）

当 L0 冷启动机型（例如 `LH-750K`）在理赔工作台产生首笔已核准索赔（如 `WC-2026-0912` 申报 `IGN-MOD-750` 燃烧器点火控制模块，实测标准工时 `2.0h`）后，系统自动向 P4 工作台顶部的 **「理赔反哺 BOM 候选收件箱」** 推送一条待审核沉淀建议：

- **Happy Path（批准并沉淀）**：P4 工程管理员核对技术参数后点击 **「批准并沉淀为 L2 BOM」**，系统一键原子化创建 `products` 子件记录、带 `from_date` 生效区间的 `product_assocs` 关联边以及 SRT 标准工时基线，并将 `LH-750K` 成熟度自动升级为 **L2**。
- **Exception Path（驳回）**：若该次维修属于非标改装件或一次性外协件，P4 点击 **「驳回」**，避免脏数据污染官方 BOM 树。

## 4.3 PostgreSQL `BYTEA` 零 S3 架构与原生 Three.js 3D 爆炸图

FieldTwin 坚持 **PostgreSQL-First（零外部 S3 / OSS 对象存储依赖）** 与 **零 `<iframe>` 原生 Three.js 渲染**：

1. **二进制托管与强缓存**：所有 `.glb` 3D 模型、预览图与 CAD 附件统一存入 PostgreSQL `data_resources`（`BYTEA` 列启用 `STORAGE EXTERNAL` 免压缩，配合 `ETag` / `304 Not Modified` 响应头），通过 `GET /api/v1/products/{productId}/twin-manifest` 按需下发。
2. **多前缀网格绑定（`mesh_binding_json`）**：每条 `ProductAssoc` 记录可绑定多个 3D Mesh 名称前缀（例如 `BlueForce 4LTHB7+` 的 12 组爆炸结构），点击右侧 BOM 列表中的任意子件，左侧 Three.js 画布立即聚焦高亮对应部件并支持一键展开爆炸视图。
3. **`NO PRICING` 视角隔离**：P4 工程工作台仅展示技术规格（`ProductFeature` 如 `COLD_CLIMATE_KIT (-40°C)`、`CSA C22.2`）、SRT 标准工时与 3D 网格绑定，彻底屏蔽所有采购价、经销折扣与索赔金额。

![P4 售后工程与统一产品 BOM 及 3D 数字孪生工作台](./assets/08-desktop-p4-3d-bom.png)
*图 4-1：P4 售后工程与 BOM 管理员工作台基线态，展示顶部的理赔反哺 BOM 候选收件箱（`LH-750K` 当前处于 `L0`）、4 款统一产品目录以及下方实时 Three.js 3D 爆炸图与 `mesh_binding_json` 联动面板。*

![P4 工程管理员切换至 G100-T4F 柴油发电机 3D BOM 与 4 条时态 ProductAssoc 边](./assets/99-desktop-p4-bom-g100-generator-3d.png)
*图 4-1b：在统一产品目录点击切换至 `G100-T4F 100kW 拖车式柴油发电机` 后，右侧同步加载 `Kubota V3800 柴油发动机本体（KUBOTA 穿透 · SRT 4.0h）`、`ECU 模块`、`起动马达总成` 与 `极寒预热套件` 4 条活跃时态 `ProductAssoc` 边，支持无损跨批次换型（`thru_date` / `from_date`）。*

![P4 批准理赔反哺候选后 LH-750K 从 L0 实时晋级为 L2](./assets/32-desktop-p4-bom-l0-promoted-l2.png)
*图 4-2a：Happy Path 交互验证——P4 点击「批准并沉淀为 L2 BOM」后，候选条目标记为已入库，`LH-750K` 成熟度标签立即由 `L0` 跃迁为 `L2`，后续同类理赔自动启用结构化 SRT 校核。*

![P4 驳回理赔反哺 BOM 候选后 LH-750K 保持 L0 防止脏数据污染](./assets/77-desktop-p4-bom-inbox-rejected.png)
*图 4-2b：Exception Path 交互验证——P4 点击「驳回」后，候选收件箱徽章切换为红色 `已驳回候选`，同时下方统一产品目录中的 `LH-750K` 严格保持 `L0`（0 条边），杜绝非标改装件或一次性外协件污染官方 `ProductAssoc` 树。*

![P4 售后工程 3D 爆炸孪生全屏检视模态框](./assets/47-desktop-p4-3d-fullscreen-modal.png)
*图 4-3：点击 3D 视口右上角「全屏检视」后弹出的全屏 Three.js 爆炸图检视模态框，支持工程师在无遮挡画布下核验 12 组 `mesh_binding_json` 网格绑定与爆炸分离间距（按 `Esc` 退出）。*
