# FieldTwin — 多租户工业与油田设备经销、质保、3D 孪生与双向贸易 SaaS 设计档案

本目录系统化归档了 **FieldTwin**（从北美油田移动设备经销需求原点到 **V6.0 多租户模块化 SaaS + GPS 核心底座 + 双盲代理隔离 + 自营双向贸易平台**）的行业调研、领域模型、规则引擎规范、PostgreSQL DDL、架构反思、44 轮演进规划与 Archify 全景图。

> **新人推荐入口**：先读 [`docs/业务背景.md`](../业务背景.md) 建立全局 Big Picture，再查 [`GLOSSARY.md`](./GLOSSARY.md) 统一全仓中英文术语，最后按需深潜下方 V6.0 与 V5.4 架构档案。

## 核心架构铁律（Agent × 确定性规则 × 人审 × 传统 GUI × 第三人称建模）

- **Agent 负责「审核前代做」**：依靠推理整理非结构化数据、编译规则草稿、打包转报证据并调用工具（支持 App 内置对话 Agent 与面向外部 Agent 的 Stdio MCP Server）。
- **确定性规则负责「裁决与例外边界」**：包括「什么时候允许例外、前置条件、必需证据、封顶上限与审批层级」全部显式写进零 LLM 确定性规则引擎，绝不允许 Agent 凭推理覆盖或发明例外。
- **人负责「最终审核签批」**：协议激活、超阈值覆写、照片打码代理转报放行、财务凭证签发等关键门禁始终由人审核确认。
- **传统 GUI 负责「人审与兜底」**：与 Agent 共享同一套确定性后端 API 与规则校验，作为人机审校面以及 Agent 失效、低置信度或异常时的兜底操作界面。
- **核心数据模型坚持「第三人称旁观者视角」**：放弃“我（原厂/总代）”的第一人称建模，围绕客观业务实体 `Party`、`PartyRole`（业务角色 ≠ RBAC 权限集）、`*Role` 与 `PartyRelationship` 记录业务事实，让 `UserLogin` 退出核心业务主体、仅承担认证授权与操作审计（详见 [`45-third-person-party-modeling-principles-and-reflection.md`](./45-third-person-party-modeling-principles-and-reflection.md)）。

## 核心目录结构（V6.0 最新基线在前）

| 文件 / 目录 | 说明 |
| :--- | :--- |
| [GLOSSARY.md](./GLOSSARY.md) | **V6.0 统一中英领域词汇表（SSOT）**：脱敏实体词典、V6.0 模块化/GPS/双盲隔离/自营双向贸易核心术语、OFBiz 实体映射与 Anti-Drift 禁用词红线 |
| [45-third-person-party-modeling-principles-and-reflection.md](./45-third-person-party-modeling-principles-and-reflection.md) | **第三人称 `Party` 建模原则与数据模型深度反思（P0+P1+P2 已全量落地）**：提炼“不要用‘我’的视角设计核心模型”精华，完成 `app.scoped_party_id`、`TENANT_INTERNAL`、业务执行人 `Party` 化、`trade_orders`+`trade_order_links` 与 `claim_assocs` 全量重构 |
| [44-v6-modular-agency-isolation-and-trade-evolution-plan.md](./44-v6-modular-agency-isolation-and-trade-evolution-plan.md) | **V6.0 战略升级规划（已落地）**：模块化 Core-4 + 4 套品类预设（含轮胎无电降级）、GPS 升格为核心底座、`BlueForce = 1号种子总代租户` 多租户与平台原生双盲代理隔离、全面去真实公司名脱敏及 Phase D 自营双向贸易蓝图 |
| [04c-v6-modular-telemetry-agency-trade-ddl.sql](./04c-v6-modular-telemetry-agency-trade-ddl.sql) | **V6.0 增量 PostgreSQL DDL（第三人称重构版）**：`tenants` 经营模式扩展 + **14 张**全量 `FORCE RLS` 增量表（统一 `app.tenant_id` 与 `UUID` 复合外键：模块化 2 表 / GPS 核心 3 表 / 双盲隔离与照片打码 4 表 / 第三人称贸易 `trade_rfqs`+`trade_orders`+`trade_order_links`+付款/海运 5 表）+ 列级脱敏视图 `v_oem_telemetry_sanitized` |
| [04-postgresql-ddl-draft.sql](./04-postgresql-ddl-draft.sql) | **V5.4+ 核心 PostgreSQL 16+ DDL（第三人称重构版）**：**84 张**核心表（`tenants` + 83 张租户表，含 `user_login_security_groups` 与多级理赔关联 `claim_assocs`）全面对齐 Apache OFBiz Core + `assetmaint` × FFV，83/83 读写分离 `FORCE RLS`（`app.scoped_party_id`，332 策略）、12 个守卫触发器、12 表 `row_version` |
| [04b-platform-control-plane-ddl-phase2.sql](./04b-platform-control-plane-ddl-phase2.sql) | **平台控制面 DDL**：**2 张**跨租户控制面表（`platform_support_elevations` 30 分钟只读运维授权审计表 + `platform_user_tenant_bindings` 跨租户登录路由与 `PLATFORM_OPS` 归属表），与 `04` + `04c` 合计 **100 表 + 1 脱敏视图** |
| [02-phase1-mvp-domain-model.md](./02-phase1-mvp-domain-model.md) | **V5.4+（R41）Phase 1 MVP 领域模型**：**84 表**全齐备 Mermaid ER 图、同一限界上下文六大模块 + AI/集成层、Stdio MCP Server 4 工具 Schema 与 `product-twin-poc` `.zip` 落库映射 |
| [03-rule-engine-agreement-schema.json](./03-rule-engine-agreement-schema.json) | 经销协议可执行规则 JSON Schema `v1.1.0`（Draft 2020-12 兼容）：双轨返利、Spring Breakup 季度权重、双维质保、SRT、`exception_policies[]` 与 `fallback_policy` |
| [03-sample-agreement-rule.json](./03-sample-agreement-rule.json) | 规则 Schema `v1.1.0` 完整可执行脱敏校验样例（100% 通过校验） |
| [05-user-personas-and-domain-model-reflection.md](./05-user-personas-and-domain-model-reflection.md) | **PM × 架构师双视角深度反思**：三层主体/角色矩阵、初版模型 8 大结构性盲区剖析与 MVP 务实改造清单 |
| [01-domain-knowledge-and-product-proposal.md](./01-domain-knowledge-and-product-proposal.md) | **需求原点历史原稿（归档）**：早期北美油田设备经销行业调研、三大协议坑点与三阶段 SaaS 立项提案（最新 V6.0 定位请以 `docs/业务背景.md` 与 `44-v6` 为准） |
| [archify/fieldtwin-big-picture.html](./archify/fieldtwin-big-picture.html) | **Archify 系统全景 Big Picture 交互页（V6.0 Showcase 实编版）**：100 表 + 1 脱敏视图、16 角色 / 20 路由、模块化 Core-4、双盲代理隔离与双向贸易演进全景 |
| [archify/candidate.archify.md](./archify/candidate.archify.md) | Archify Explainer 声明式源码（V6.0 最新同步） |
| [archify/fieldtwin-domain-model.erd.json](./archify/fieldtwin-domain-model.erd.json) | Archify 原生概念层级领域模型 ERD JSON（V6.0 最新同步） |
| [ui-prototype/DESIGN.md](./ui-prototype/DESIGN.md) | `FieldTwin — Industrial Swiss Edition` 设计系统规范（`#F5F4F0` / `#141416` / `#C25E00`） |
| [ui-prototype/fieldtwin-prototype.html](./ui-prototype/fieldtwin-prototype.html) | 早期单文件静态可交互原型归档 |
| [ui-prototype/mobile-stitch/README.md](./ui-prototype/mobile-stitch/README.md) | Stitch 移动端 App 3 屏设计稿归档索引 |

## 历史演进规划档案（R1–R41）

- **R1–R14（`06`–`19`）**：初版审计、三层主体重构、Host OEM vs Component OEM 边界、`FORCE RLS` 读写分离与无价格脱敏加固。
- **R15–R21（`20`–`25`）**：统一 `Product × ProductAssoc` L0→L3 渐进增强、PG-First `BYTEA` 零 S3 存储与 Apache OFBiz V4.0–V4.1 对齐。
- **R22–R32（`26`–`36`）**：OFBiz Core + `assetmaint` × FFV 深度考古演进至 V5.2（78 表）。
- **R33–R41（`37`–`43`）**：空杯架构评审（Agent/MCP × 确定性规则铁律）、V5.3–V5.4 82 表安全加固、零 LLM 确定性规则引擎与 Stdio MCP Server 闭环。

## 独立可运行双端原型与验证基线（V6.0）

- **桌面端 Web（根目录 `src/`，端口 `5179`）**：顶栏 `TenantModuleBar`（3 租户 × 4 品类预设 × 11 模块实时开关）、**16 角色 / 20 路由**（含 `/telemetry` GPS 监控中心、`/trade` 自营双向贸易前半段、`/role/oem-factory` 原厂A 双盲视角与 P9 5 项对方身份屏蔽策略矩阵）。
- **独立移动端 PWA（`mobile-app/`，端口 `5181`）**：4 角色严格物理 **`NO PRICING`** 隔离、零 `iframe` 原生 Three.js 3D 选件、真断网离线队列与 `409`/`412` 冲突裁决、照片打码去 EXIF 与轮胎无电模式。
- **自动化验证**：`npm test`（`34/34` 确定性引擎与 MCP 单测全绿）、`npm run test:ux-e2e`（`22/22` 零后门真实浏览器双端验收全绿）、`npm run manual:check && npm run manual:build`（10 章 / 187 张唯一中文截图 / 离线 HTML & A4 PDF）。
