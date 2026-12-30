# FieldTwin Prototype — Agent 导航

## 1. 项目概览
- **类型**：油田与工地设备经销资产孪生（FieldTwin）双端前端原型 + 独立 3D 包驱动 PoC
- **技术栈**：React 18 / Vite 6 / TypeScript 5.7 / Tailwind CSS 3 / 原生 Three.js `0.185.1`；独立 PoC 为零依赖 Node.js (`>= 18`) + 原生 Three.js `0.170.0`
- **设计系统**：Industrial Swiss Edition（Warm Stone `#F5F4F0` / Graphite Rail `#141416` / Signal Amber `#C25E00`）
- **状态**：V5.4（R41 收口完成：82 表、81/81 `FORCE RLS`、324 策略、12 个守卫触发器、12 表 `row_version` 乐观锁、Schema `v1.1.0`、零 LLM 确定性规则引擎 `src/domain/rule-engine/`、可运行 Stdio JSON-RPC 2.0 MCP Server `src/domain/mcp/server.ts` / `npm run mcp:server` 与 `28/28 npm test` 全绿）；Product Twin PoC 已完成架构概览沉淀（`c8e2cc5`）

## 2. 文档索引
- [文档导航中心](docs/README.md) — 三分钟找到所需文档
- [业务背景与需求原点](docs/业务背景.md) — 自包含业务入门：北美油田设备经销链条、三大协议坑点与业务→仓库映射
- [项目概览](docs/项目概览.md) — 双端架构、14 角色路由、3D 管线与跨仓模型
- [全量文档索引](docs/文档索引.md) — 本仓文档、PoC、GTL 2026 资产与跨仓设计稿
- [Product Twin PoC 架构与验收](docs/drafts/product-twin-poc/README.md) — 独立前后端分离包驱动 3D PoC（`c8e2cc5`）
- [草稿与资产区导航](docs/drafts/README.md) — `product-twin-poc/` 与 `gtl-2026/`
- [未来正式产品工程化落地注意事项](docs/生产落地注意事项.md) — 原型→生产后端/RLS/规则引擎/3D合流/前端拆解与 E2E 交接清单（正式开发必读）
- [缺口清单](docs/缺口清单.md) — 文档、工程与测试缺口
- [文档管理技能](.agents/skills/project-docs/SKILL.md) — 本仓库文档规范与检查清单
- [用户手册离线版构建技能](.agents/skills/build-user-manual/SKILL.md) — 可重复编译 `docs/user-manual/dist/` 单文件 HTML 与 A4 PDF 的脚本、依赖与校验门禁

## 3. 快速命令

```bash
# 桌面端原型与确定性规则引擎测试（端口 5179）
npm run typecheck && npm test && npm run build
npm run mcp:server   # 零依赖 Stdio JSON-RPC 2.0 MCP Server
npm run dev

# 用户手册离线审阅版校验与构建（HTML + A4 PDF → docs/user-manual/dist/）
npm run manual:check && npm run manual:build

# 移动端原型（端口 5181）
cd mobile-app && npm run typecheck && npm run build
npm run dev

# 独立 Product Twin PoC（零 npm 依赖，后端 18701 / 前端 18702）
cd docs/drafts/product-twin-poc && ./start-poc.command
# 或双终端：
node docs/drafts/product-twin-poc/backend/server.mjs
node docs/drafts/product-twin-poc/frontend/serve.mjs
curl -s 127.0.0.1:18701/api/health
```

## 4. 模块与子应用概览

| 模块 / 应用 | 路径 | 端口 | 职责 |
|-------------|------|------|------|
| 桌面端原型 | `src/` | `5179` | 14 角色 RBAC 工作台、Three.js 3D 首页与质保理赔工作台、返利计算器 |
| 桌面端 3D 资产 | `public/twins/blueforce-4lthb7/` | — | 运行时加载的 BlueForce 4LTHB7+ `.glb` 与相关静态资产 |
| 移动端原型 | `mobile-app/` | `5181` | 现场技师离线设备台账、移动端原生 Three.js 故障部件 3D 点选 |
| Product Twin PoC | `docs/drafts/product-twin-poc/` | `18701` / `18702` | 包驱动（`.zip`）前后端分离 3D 数字孪生原型与验收示例包 |
| GTL 2026 源资产 | `docs/drafts/gtl-2026/` | — | 规格书 PDF、实拍图、Blender `.blend`/`.glb`/`.fbx`/`.step` 与 BOM |
| 仓内领域设计目录 | `docs/architecture/` | — | V5.4 Apache OFBiz × FFV × R33–R41 82 表 DDL（81/81 `FORCE RLS` / 12 触发器）、术语表、Archify V5.4 全景页 |

## 5. Agent 约束与核心架构铁律
- **Agent / 规则 / 人审 / GUI 四方边界（第一原则）**：
  - **Agent 负责「审核前代做」**：依靠推理整理非结构化数据、编译规则草稿、打包证据并调用工具，代替人在传统 GUI 上反复点击、录入与拖放（支持 App 内置对话 Agent 与面向 Codex 等外部 Agent 的 MCP Server）。
  - **确定性规则负责「裁决与例外边界」**：包括「什么时候允许例外、前置条件、必需证据、封顶上限与审批层级」全部显式写进确定性规则，绝不允许 Agent 凭推理覆盖或发明例外。
  - **人负责「最终审核签批」**：协议激活、超阈值覆写、财务凭证签发等关键门禁始终由人审核确认。
  - **传统 GUI 负责「人审与兜底」**：与 Agent 共享同一套确定性后端 API 与规则校验，作为人机审校面以及 Agent 失效、低置信度或异常时的兜底操作界面；随着 Agent 成熟，日常手工点选传统 GUI 的频次会越来越低。
- **原生 Three.js，禁用 `<iframe>`**：3D 渲染统一使用 React + Three.js（`WebGLRenderer` + `GLTFLoader` + `OrbitControls` + `RoomEnvironment`），禁止用 `<iframe>` 嵌入。
- **术语红线**：`Fleet` 禁止译为「车队」（使用「在管设备」「设备台账」「自持租赁设备池」）。
- **模型对齐红线**：Phase 1 为 **PostgreSQL-First（零 AWS S3）**；不引入静态「整机 vs 配件」枚举，组成关系由 `product_assocs` 表达。
- **修改后必须验证**：涉及代码或 UI 改动必须执行受影响端的 `typecheck` + `build`，UI/3D 改动须做真实浏览器/Playwright 校验（0 `console.error` / `pageerror` / HTTP ≥400）。
- **既有文档不动**：不覆盖、不移动、不重命名、不删除既有 `README.md` 与 `docs/drafts/` 文件。

## 6. 维护规则
- 新增文档 → 立即更新 `docs/文档索引.md`（及必要时 `docs/README.md` / `docs/drafts/README.md`）并 `git add`。
- 涉及领域模型或字段变更时，以仓内 `docs/architecture/04-postgresql-ddl-draft.sql` 与 `docs/architecture/GLOSSARY.md` 为真相源。
- 发现文档问题或冲突 → 记录到 `docs/缺口清单.md`，不擅自改写既有历史文档。
