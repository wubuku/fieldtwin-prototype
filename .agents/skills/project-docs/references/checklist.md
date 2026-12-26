# Documentation Quality Checklist（FieldTwin 项目适配版）

> 适配自 `FreshFruitAndVegetableTraceability/.agents/skills/project-docs/references/checklist.md`。
> 本仓库为双端前端原型（React 18 + Vite + TypeScript + 原生 Three.js）+ 零依赖 Node.js Product Twin PoC。

## Pre-Creation Checklist

- [ ] 审计现有文档与资产（`README.md`、`docs/drafts/product-twin-poc/`、`docs/drafts/gtl-2026/`、`public/twins/`）
- [ ] 核对最近有价值的提交（例如 `c8e2cc5` 对 PoC 架构概览的补充）
- [ ] 确认不覆盖、不移动、不重命名、不删除既有文件

## AGENTS.md Checklist

- [ ] 项目概览（类型、技术栈、双端 + PoC 形态）
- [ ] 文档索引（相对路径）
- [ ] 快速命令（桌面端 `5179`、移动端 `5181`、Product Twin PoC `18701`/`18702`）
- [ ] 模块与路由概览（桌面 `src/`、移动 `mobile-app/`、PoC、跨仓领域模型）
- [ ] Agent 约束（禁用 `<iframe>`、`Fleet` 术语红线、PG-First 零 S3、既有文档不动）
- [ ] ≤120 行

## docs/README.md Checklist

- [ ] 3 分钟内能找到主要文档（「我想… → 先读…」表）
- [ ] 分层结构说明
- [ ] 覆盖 `项目概览.md`、`文档索引.md`、`缺口清单.md`、`drafts/README.md`、`drafts/product-twin-poc/README.md`
- [ ] 包含跨仓库领域设计入口（`../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`）
- [ ] ≤100 行

## 项目概览 Checklist

- [ ] 项目定位与 Industrial Swiss Edition 设计系统
- [ ] 双端原型 + 独立 Product Twin PoC 架构边界
- [ ] 14 个角色路由与 RBAC 映射（以 `src/App.tsx` 为准）
- [ ] 原生 Three.js 管线与 `product-twin-poc` 包驱动数据流索引
- [ ] 跨仓 V4.5 Apache OFBiz × FFV 领域模型引用（不整段复制）

## 文档索引与链接检查

- [ ] 覆盖根目录 `README.md`、`AGENTS.md`、`.agents/skills/`、`docs/` 下主要文档、PoC 与 GTL 2026 资产
- [ ] 标注最近重点提交（如 `c8e2cc5`）带来的架构文档内容
- [ ] 所有相对路径从当前文件自身算起，逐条验证可解析
- [ ] 表格内无未转义竖线 `|`
- [ ] 新增文件已 `git add`

## 变更验证门槛

修改代码 / UI / 3D / PoC 后：

- [ ] 桌面端：`npm run typecheck && npm run build`
- [ ] 移动端：`cd mobile-app && npm run typecheck && npm run build`
- [ ] Product Twin PoC（如修改）：验证 `18701 /api/health` 与上传/切换/删除流程
- [ ] 涉及 UI / 3D：浏览器/Playwright 校验 WebGL 就绪、双向联动、0 `console.error` / `pageerror` / HTTP ≥400
- [ ] 汇报区分「已测试验证 / 仅代码检查 / 未执行」
