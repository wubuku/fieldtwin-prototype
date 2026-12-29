# FieldTwin — 北美油田与工地设备经销、质保与 3D 资产孪生 SaaS 设计档案

本目录系统化归档了面向北美油田及基建工地移动设备（柴油发电机、LED 照明灯塔、无焰加热器、拖车式空压机等）经销与租赁场景的 SaaS 产品调研、领域模型、规则引擎规范、数据库 DDL、架构反思、全面审计规划与 UI 原型。

## 核心架构铁律（Agent × 确定性规则 × 人审 × 传统 GUI）

- **Agent 负责「审核前代做」**：依靠推理整理非结构化数据、编译规则草稿、打包证据并调用工具，代替人在传统 GUI 上反复点击、录入与拖放（支持 App 内置对话 Agent 与面向 Codex 等外部 Agent 的 MCP Server）。
- **确定性规则负责「裁决与例外边界」**：包括「什么时候允许例外、前置条件、必需证据、封顶上限与审批层级」全部显式写进确定性规则，绝不允许 Agent 凭推理覆盖或发明例外。
- **人负责「最终审核签批」**：协议激活、超阈值覆写、财务凭证签发等关键门禁始终由人审核确认。
- **传统 GUI 负责「人审与兜底」**：与 Agent 共享同一套确定性后端 API 与规则校验，作为人机审校面以及 Agent 失效、低置信度或异常时的兜底操作界面；随着 Agent 成熟，日常手工点选传统 GUI 的频次会越来越低。

## 目录结构

| 文件 / 目录 | 说明 |
| :--- | :--- |
| [01-domain-knowledge-and-product-proposal.md](./01-domain-knowledge-and-product-proposal.md) | 北美油田设备经销行业知识、三大核心协议模块坑点、数字孪生赛道研判与三阶段 SaaS 立项提案 |
| [02-phase1-mvp-domain-model.md](./02-phase1-mvp-domain-model.md) | **V5.4（R38）Phase 1 MVP 领域模型**：Apache OFBiz Core + `ofbiz-plugins/assetmaint` × FFV × R33–R38 第一性原理加固（82 表 / 81/81 `FORCE RLS` / 324 策略 / 12 守卫触发器 / 12 表 `row_version`）、同一限界上下文六大模块 + AI/集成层、Stdio JSON-RPC 2.0 MCP Server 4 工具与 `row_version` 乐观锁写契约（`412 vs 409`）、两段式动态 3D API 与 `product-twin-poc` `.zip` 落库映射 |
| [03-rule-engine-agreement-schema.json](./03-rule-engine-agreement-schema.json) | 经销协议可执行规则 JSON Schema `v1.1.0`（Draft 2020-12 兼容）：覆盖双轨 `tier_programs[]`、Spring Breakup `quarterly_weight_pct`、双维度在保、SRT 人工费、`exception_policies[]`、`fallback_policy` 与结算凭证 |
| [03-sample-agreement-rule.json](./03-sample-agreement-rule.json) | 规则 Schema `v1.1.0` 校验实例（PowerHaus FY26 `AGR-CA-2026-PH01` 完整可执行样例，100% 通过 Schema 校验） |
| [04-postgresql-ddl-draft.sql](./04-postgresql-ddl-draft.sql) | **V5.4（R35）PostgreSQL 16+ 建表 DDL**：82 张表（`tenants` + 81 张租户表）全面对齐 Apache OFBiz Core + `assetmaint` × FFV × R33 规范，全库 81/81 状态机级读写分离 `FORCE RLS`（324 条离散策略，0 `FOR ALL`，含 `OEM_INTERNAL` 与 `APPEALED` 拆分）、12 个触发器（11 只追加账本 + `guard_warranty_claim_dealer_mutation()`）、12 表 `row_version`、复合外键与全量 `tenant_id` 前导索引 |
| [05-user-personas-and-domain-model-reflection.md](./05-user-personas-and-domain-model-reflection.md) | **PM × 架构师双视角深度反思**：三层主体/角色矩阵（11 登录角色 + 3 外部/系统主体 + 平台运维）、初版模型 8 大结构性盲区剖析与 MVP 务实改造清单 |
| [06-audit-and-improvement-plan.md](./06-audit-and-improvement-plan.md) | **第一轮全面审计与一次性改进规划**：三轮交叉检查收口后的架构、数据口径、算术、UI 设计语言与运行时问题清单及解决方案 |
| [07-audit-and-improvement-plan-r2.md](./07-audit-and-improvement-plan-r2.md) | **第二轮深度审计与改进规划（R2）**：数据库层强约束与 `FORCE RLS` 扩展、跨端 `ST-4420-12V`/`KB-V3800-FR09` 责任边界统一、`OCR 99.4%` 与 P3/P6/P7 UI 精修 |
| [08-first-principles-gap-audit-r3.md](./08-first-principles-gap-audit-r3.md) | **第三轮「初心对照」深度审计规划（R3）**：补齐出车/里程规则、`Ship→PDI` 库存宽限期、500h 保养记录校验、`House Accounts`/最低备件库存与可执行规则 JSON 预览 |
| [09-persona-and-architecture-audit-r4.md](./09-persona-and-architecture-audit-r4.md) | **第四轮审计与改进规划（R4）**：三层主体/角色模型重构（二线复核、RMA 质检、经销商财务/配件、终端用户扫码、SYSTEM_AGENT、PLATFORM_OPS）与全栈对齐 |
| [10-oem-vs-component-and-polish-r5.md](./10-oem-vs-component-and-polish-r5.md) | **第五轮审计与改进规划（R5）**：显性化「设备原厂（Host OEM）vs. 核心外购件原厂（Tier-1 Component OEM）」功能边界差异并同步 Archify 与 `P8` 视图 |
| [11-architecture-and-ui-polish-r6.md](./11-architecture-and-ui-polish-r6.md) | **第六轮深度审计与改进规划（R6）**：补全规则 Schema、DDL 双快照外键与 13 表 `FORCE RLS`、对齐 Archify ERD、闭合 Web 理赔工作台权限红线与全双语精修 |
| [12-architecture-and-ui-polish-r7.md](./12-architecture-and-ui-polish-r7.md) | **第七轮深度审计与改进规划（R7）**：升级全库 21 张租户表三层 `FORCE RLS`、补齐 RMA 三态验真与 Agent 协议人机留痕、修正 Archify 双轨表述、修复角色持久化并落地 Web 路由权限守卫与 P4 价格脱敏 |
| [13-architecture-and-ui-polish-r8.md](./13-architecture-and-ui-polish-r8.md) | **第八轮深度审计与改进规划（R8）**：收紧 4 张商密/审计表至经销商级 RLS（8+9+4 分布）、追加 `claim_adjudication_overrides` 不可变触发器与 RMA/RLS 索引、锁定结案后人工覆写开关并修复兜底路由回落 |
| [14-architecture-and-ui-polish-r9.md](./14-architecture-and-ui-polish-r9.md) | **第九轮初心对照与深度审计规划（R9）**：扩展规则 Schema（自持租赁设备池启保 + 外购件质保时钟）并统一 `03-sample-agreement-rule.json` 至 PowerHaus FY26、封堵首页 `SemanticBindingRail` 对 P4 的商密泄露与越权跳转、统一双端 `-25°C` 极寒阈值并同步词汇表与 ERD |
| [15-architecture-and-ui-polish-r10.md](./15-architecture-and-ui-polish-r10.md) | **第十轮架构与 UI 深度审计规划（R10）**：封堵 `P11` 在理赔工作台的金额泄露、修正 `P12` `canSeeRebates` 能力位、消除理赔进度条与下一档返利门槛硬编码并同步 `05` 反思文档与 DDL 头注释 |
| [16-architecture-and-ui-polish-r11.md](./16-architecture-and-ui-polish-r11.md) | **第十一轮深度审计与改进规划（R11）**：补全 `settlement_documents` 14 列不可变守卫与 `PENDING_SECOND_APPROVAL` 四眼状态机、清理 `01` 文档最后旧称、封堵全部 14 条 `/role/*` 路由越权与 `P11` 备注/覆写脱敏，并统一桌面端与移动端单数据源动态绑定 |
| [17-architecture-and-ui-polish-r12.md](./17-architecture-and-ui-polish-r12.md) | **第十二轮深度审计与改进规划（R12）**：补齐大客户直采区域服务分佣全链路（Schema/样例/DDL `HOUSE_ACCOUNT_COMMISSION`/词汇表/Archify/UI）、补全 DDL 时间序与财务符号 `CHECK` 约束、消除 `P2` 硬编码并补齐 `P10`/`P11`/`P12` 跨页主操作 |
| [18-architecture-and-ui-polish-r13.md](./18-architecture-and-ui-polish-r13.md) | **第十三轮深度审计与改进规划（R13）**：补齐 Archify ERD 缺失外键/四眼属性、补全 DDL OCR 置信度区间/维修时间序/同币种汇率恒等约束，并统一 `redactMonetaryText` 封堵 `P4`/`P11` 在首页与核赔页残余的文本级商业价格泄露 |
| [19-architecture-and-ui-polish-r14.md](./19-architecture-and-ui-polish-r14.md) | **第十四轮深度审计与改进规划（R14）**：升级全库 21 表为读写分离三层 `FORCE RLS`（17 OEM 独占写 + 3 维修商可写 + 1 现场追加，无环 DAG）、修复理赔工作台切场重置已结案覆写金额 Bug、落地移动端 `仅 Wi-Fi 上传` 拦截与双端无障碍精修 |
| [20-product-bom-decoupling-plan-r15.md](./20-product-bom-decoupling-plan-r15.md) | **第十五轮架构演进（R15，已落地）**：借鉴 FFVT `Product` + `ProductAssoc` 解除 3D/BOM 强耦合（合并为 `products` + `product_assocs`，保持 21/21 租户表 RLS 零退化）、补全 `fallback_policy` 与桌面/移动端 L3/L2/L0 三级降级交互及 BOM 沉淀飞轮 |
| [21-architecture-and-ui-polish-r16.md](./21-architecture-and-ui-polish-r16.md) | **第十六轮全栈深度审计与精修（R16，已落地）**：连续 3 轮零修改收敛后一次性补齐 DDL 自引用与 L0 编目一致性约束、同步 `02`/`05`/`GLOSSARY`/Archify 至 V3、修复桌面端 L0 场景资产时钟/证据/手记/Lightbox 联动与 P4 BOM 沉淀收件箱，并修复移动端 L2 照明灯塔独立 BOM |
| [22-3d-twin-pg-storage-and-ui-polish-r17.md](./22-3d-twin-pg-storage-and-ui-polish-r17.md) | **第十七轮真实 3D 爆炸图与 PG 原生存储演进（R17，已落地）**：基于 `BlueForce 4LTHB7+` 1.37 MiB `.glb` 与 12 总成/50+ 底层 SKU BOM，升级 V3.1 DDL（`product_media_assets` + `media_asset_blobs` `STORAGE EXTERNAL` + `mesh_binding_json` + 23/23 `FORCE RLS`）、固化两段式动态 Twin API，并重构 `viewer_threejs.html` 与 P4 交互式 3D 工作台 |
| [23-architecture-and-ui-polish-r19.md](./23-architecture-and-ui-polish-r19.md) | **第十九轮全栈架构反思与桌面/移动端 3D 交互精修（R19，已落地）**：V3.2 DDL（`claim_evidence_blobs` 全量 PG-First 零 S3、跨商联保无环 DAG RLS、`client_submission_id` 离线幂等键、24/24 `FORCE RLS`），修复桌面首页 12 组 3D 选件同步 Bug，对齐 `BlueForceThreeViewer` 无损材质/射线拾取与 P4 12/12 BOM 行 |
| [24-ofbiz-domain-alignment-and-ui-polish-r20.md](./24-ofbiz-domain-alignment-and-ui-polish-r20.md) | **第二十轮 Apache OFBiz 规范模型对齐与全栈精修（R20，已落地）**：基于 `ofbiz-framework` + `ofbiz-plugins` 源码考古，升级 V4.0 DDL（30/30 `FORCE RLS`：`Party`/`Agreement`/`FixedAsset`/`DataResource` 统一二进制/`ReturnHeader`×`ReturnItem`/`UomConversionDated`），同步 Archify 与桌面/移动端 UI 细节 |
| [25-architecture-and-ui-polish-r21.md](./25-architecture-and-ui-polish-r21.md) | **第二十一轮架构安全加固、文档/Archify 全量对齐与 UI 细节打磨（R21，已落地）**：升级 V4.1 DDL（修复 `VENDOR_RETURN` RLS 泄露、加固理赔/退货/证据状态机级写 RLS、修复时态登录 RLS、补齐 4 条域约束与 9 个热路径索引），清理活文档与前端残留 V3 术语，重编译 Archify 并精修移动端台账空搜索态 |
| [26-ffv-ofbiz-archaeology-and-polish-r22.md](./26-ffv-ofbiz-archaeology-and-polish-r22.md) | **第二十二轮 FFV × OFBiz 深度考古与全栈演进（R22，已落地）**：基于 `FreshFruitAndVegetableTraceability` 考古升级 V4.2 DDL（34 表 / 33/33 `FORCE RLS`：`GoodIdentification`、`Facility` 含折叠坐标、`DocumentNumberGenerator`），修正移动端端口 `5180→5181` 漂移，同步 P4/P9/P10/P11/OPS 视图、Archify 全景图与双仓活文档 |
| [27-ffv-deep-archaeology-and-polish-r23.md](./27-ffv-deep-archaeology-and-polish-r23.md) | **第二十三轮 FFV 深度考古、V4.3 闭环与全栈 UI 精修（R23，已落地）**：升级 V4.3 DDL（37 表 / 36/36 `FORCE RLS`：新增 `Geo`/`GeoAssoc`、`InventoryItem` 备件库存底座，修复 `COMPONENT_OEM_RETURN_DOCK` 缺口与新增 `INSPECTION_ON_HOLD`），固化 Agent-Friendly API 门面，并落地 P12 备件库龄明细表（精准求和 `$84,200`）、P2 区域编码、P11 挂起态与 AGT 工具门面 |
| [28-ffv-archaeology-v44-and-ui-polish-r24.md](./28-ffv-archaeology-v44-and-ui-polish-r24.md) | **第二十四轮 OFBiz × FFV 深度考古（V4.4）与全站货币格式根治（R24，已落地）**：升级 V4.4 DDL（39 表 / 38/38 `FORCE RLS`：新增 OFBiz `FixedAssetMaint`、8 表 `row_version` 乐观并发锁与 `OperationalNotification`），固化 `If-Match / expectedVersion` 与 `412 vs 409` 写契约，新增 `formatCadWhole` 根治全站 12+ 处 `CAD CAD` 重复，并落地 EU 500h 维保时间线、AGT 乐观锁端点与 P9/P10/OPS V4.4 同步 |
| [29-ofbiz-ffv-archaeology-v45-and-ui-polish-r25.md](./29-ofbiz-ffv-archaeology-v45-and-ui-polish-r25.md) | **第二十五轮 OFBiz × FFV 深度考古闭环（V4.5，已落地）**：新增 `GeoPoint`/`ProductMaint`/`FixedAssetGeoPoint`、规范化 `CommunicationEvent`、8 索引硬化与双端 P12 口径/双语/移动端三态网络收口 |
| [30-ofbiz-ffv-archaeology-v46-and-ui-polish-r26.md](./30-ofbiz-ffv-archaeology-v46-and-ui-polish-r26.md) | **第二十六轮 OFBiz × FFV 深度考古（V4.6，已落地）**：新增 `InventoryItemDetail`、`PartyIdentification`、`FixedAssetRegistration`（45 表 / 44/44 `FORCE RLS`） |
| [31-ofbiz-ffv-archaeology-v47-and-ui-polish-r27.md](./31-ofbiz-ffv-archaeology-v47-and-ui-polish-r27.md) | **第二十七轮 OFBiz × FFV 深度考古（V4.7，已落地）**：新增 `ContactMech`/`PartyContactMech`/`FacilityLocation`/`ProductFacility`/`ReturnStatus`（50 表 / 49/49 `FORCE RLS`）与 Grande Prairie 真实坐标校准 |
| [32-ofbiz-ffv-archaeology-v48-and-ui-polish-r28.md](./32-ofbiz-ffv-archaeology-v48-and-ui-polish-r28.md) | **第二十八轮 OFBiz × FFV 规范收口与桌面端 Swiss 精修（V4.8，已落地）**：修复 V4.7 RLS GUC 契约偏差与 `CONTROLLER_ECU` Schema 枚举，新增 `ProductPrice`/`SupplierProduct`/`FacilityContactMech`/`ItemIssuance`/`CustRequestStatus`（55 表 / 54/54 `FORCE RLS` / 7 只追加触发器），完成桌面端 Swiss 色板/排版/双语与 RBAC 脱敏精修 |
| [33-ofbiz-plugins-ffv-deep-archaeology-v49-and-ui-polish-r29.md](./33-ofbiz-plugins-ffv-deep-archaeology-v49-and-ui-polish-r29.md) | **第二十九轮 OFBiz Plugins × FFV 深度考古（V4.9）与双端 UI/Archify 全量收口（R29，已落地）**：新增 `Lot`/`FacilityParty`/`InventoryTransfer`/`CustRequestParty`/`ShipmentReceipt`（60 表 / 59/59 `FORCE RLS` / 236 条离散策略 / 8 只追加触发器 / 9 表 `row_version`），重编译 Archify V4.9 Showcase 全景页并完成桌面端 + 移动端 Swiss 令牌/无障碍/领域细节精修 |
| [34-ofbiz-ffv-archaeology-v50-and-ui-polish-r30.md](./34-ofbiz-ffv-archaeology-v50-and-ui-polish-r30.md) | **第三十轮 OFBiz Framework/Plugins × FFV 深度考古（V5.0）与双端 UI/枚举/Archify 全量收口（R30，已落地）**：新增 `AgreementProductAppl`/`ProductCategory`/`ProductCategoryMember`/`FacilityAssoc`/`PhysicalInventory`/`InventoryItemVariance`（66 表 / 65/65 `FORCE RLS` / 260 条离散策略 / 9 只追加触发器 / 9 表 `row_version`），修复 DDL↔UI 角色枚举漂移与键盘无障碍，并重编译 Archify V5.0 Showcase 全景页 |
| [35-ofbiz-ffv-archaeology-v51-and-ui-polish-r31.md](./35-ofbiz-ffv-archaeology-v51-and-ui-polish-r31.md) | **第三十一轮 OFBiz Framework/Plugins × FFV 深度考古（V5.1）与双端 UI/Archify 全量收口（R31，已落地）**：新增 `ProductFeature`/`ProductFeatureAppl`/`WorkEffort`/`TimeEntry`/`Shipment`/`ShipmentItem`/`ShipmentRouteSegment`/`ShipmentStatus`（74 表 / 73/73 `FORCE RLS` / 292 条离散策略 / 10 只追加触发器 / 11 表 `row_version`），同步双端 UI 与 Archify V5.1 Showcase 全景页 |
| [36-ofbiz-ffv-archaeology-v52-and-ui-polish-r32.md](./36-ofbiz-ffv-archaeology-v52-and-ui-polish-r32.md) | **R32**：OFBiz Core + `assetmaint` × FFV 深度考古（V5.2 `PartyFixedAssetAssignment`、`WorkEffortPartyAssignment`、`WorkEffortStatus`、`WorkEffortGoodStandard` 78 表）与 UI 细节打磨 |
| [37-first-principles-gap-analysis-and-remediation.md](./37-first-principles-gap-analysis-and-remediation.md) | **R33 空杯架构评审：真实缺口分析与补全方案**：完整保留 V5.2 78 表基线，明确「Agent 是交互/认知入口（App 内置对话 + MCP Server）且不能替代或推理覆盖确定性规则（含例外策略）」，聚焦补全三大真实缺口（Agent 运行态与条款溯源、Excel/ERP 接入对账与 Outbox、规则 Schema 与状态机 5 处业务口径缝隙） |
| [38-r33-remediation-v53-and-ui-polish-r34.md](./38-r33-remediation-v53-and-ui-polish-r34.md) | **R34（已落地）**：R33 第一性原理缺口补齐至 **V5.3（82 表 / 81/81 `FORCE RLS` / 324 策略 / 11 触发器 / 12 `row_version` / Schema `v1.1.0`）**，新增 `agent_runs`、`integration_import_batches`、`integration_staging_rows`、`erp_sync_outbox`、`clause_provenance_json` 与 `APPEALED` 申诉状态机 |
| [39-r35-empty-cup-deep-audit-and-remediation.md](./39-r35-empty-cup-deep-audit-and-remediation.md) | **R35（已落地）**：空杯深度审计与 **V5.4** 安全/外键加固（`OEM_INTERNAL`、`guard_warranty_claim_dealer_mutation()` 第 12 个触发器、`APPEALED` RLS 拆分、复合外键、`agent_runs` HITL 复核列）与前端全链路交互升级（双轨返利、Spring Breakup、4/4 例外边界、15d 申诉、条款溯源签批、ERP 导入暂存与 Outbox 对账） |
| `src/domain/rule-engine/` & `src/domain/mcp/` | **R36–R37（已落地 · V5.4 确定性引擎精修与 Stdio MCP Server）**：补齐 `claim_contents.evidence_type`、加固 `guard_warranty_claim_dealer_mutation()` 与 `agreement_versions` 约束；落地零 LLM 纯 TypeScript 确定性规则引擎（Fail-Closed 例外/`>500h` PM 门禁、`stock_grace_limit_months` 库龄惩罚、`min_units` 封顶阶梯返利）、零依赖 Stdio JSON-RPC 2.0 MCP Server（`src/domain/mcp/server.ts` / `npm run mcp:server`）与 `npm test` 回归测试 |
| [40-r38-architecture-archify-and-ui-polish.md](./40-r38-architecture-archify-and-ui-polish.md) | **R38（已落地 · 架构收口、Archify V5.4 实编与双端 UI/SSOT 精修）**：修复 `server.ts` 主入口守卫、`RebatesQuotaPage` `CAD CAD` 重复与 Rule JSON SSOT 漂移、`SystemAgentPipelineView` / P9 / P10 / 移动端 `V5.4` 同步、修正 `02` 领域模型模块四表数（40 表）与状态机矩阵、补齐 L3/L0 `fallback_policy` 单测（18/18 全绿）并重编 Archify V5.4 全景页 |
| [GLOSSARY.md](./GLOSSARY.md) | **领域词汇表（Ubiquitous Language）**：统一中英术语、OFBiz 规范模型映射、核心不变量与已废弃术语对照 |
| [ui-prototype/DESIGN.md](./ui-prototype/DESIGN.md) | `FieldTwin — Industrial Swiss Edition` 设计系统规范（暖石纸底 `#F5F4F0`、石墨导轨 `#141416`、信号琥珀 `#C25E00`、`Outfit` + `Geist` + `JetBrains Mono`） |
| [ui-prototype/fieldtwin-prototype.html](./ui-prototype/fieldtwin-prototype.html) | 单文件静态可交互原型（3D 质保理赔工作台 + 阶梯返利与年度考核中枢） |
| [ui-prototype/mobile-stitch/README.md](./ui-prototype/mobile-stitch/README.md) | **Stitch 移动端 App 3 屏设计稿归档索引与实机验证截图** |
| [archify/fieldtwin-big-picture.html](./archify/fieldtwin-big-picture.html) | **Archify 系统全景 Big Picture HTML**（V5.4 Showcase 实编版：82 表、81/81 `FORCE RLS`、324 策略、12 守卫触发器、12 `row_version` 与双端 3D 原型拓扑） |
| [archify/candidate.archify.md](./archify/candidate.archify.md) | Archify Explainer 声明式源码（V5.4 最新同步） |
| [archify/fieldtwin-domain-model.erd.json](./archify/fieldtwin-domain-model.erd.json) | Archify 原生概念层级领域模型 ERD JSON（V5.4 最新同步） |

## 独立可运行 React + Vite 原型仓库

- **GitHub 仓库**：`wubuku/fieldtwin-prototype`（React 18 + Vite + TypeScript + Tailwind CSS，支持 EN/中文双语切换）
- **桌面端 Web（端口 `5179`）**：总览首页（原生 Three.js WebGL 12 组 3D 爆炸模型 + 阿尔伯塔现场调度队列 + 四层业务闭环）、质保理赔工作台（含灯塔 3D 场景、极寒人工覆写与 OCR 放大核验）、FY26 阶梯返利与年度独家配额推演，以及 **三层主体 / 15 个角色视角切换**（11 登录角色 + 3 外部/系统主体 + 平台运维）。
- **独立移动端 App（`mobile-app/`，端口 `5181`）**：物理隔离构建（`NO PRICING`），零 `iframe` 原生 Three.js 12 组 3D 选件交互、离线队列 `localStorage` 持久化、LTE 在线/断网模拟与小时表冲突裁决。
