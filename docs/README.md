# FieldTwin 原型项目 — 文档导航

> `docs/` 的统一入口。三层结构：入口与总览 → 架构与 PoC 指南 → 资产与跨仓设计参考。
> 维护方法见 [.agents/skills/project-docs/SKILL.md](../.agents/skills/project-docs/SKILL.md)。

## 我想…… → 先读……

| 我想…… | 先读 |
|--------|------|
| 零门槛搞懂「业务背景与需求原点」（自包含，新人必读） | [业务背景](业务背景.md) |
| 快速了解项目全貌与 14 角色路由 | [项目概览](项目概览.md) |
| 查找本仓全部文档、PoC 与 3D 资产 | [文档索引](文档索引.md) |
| 理解前后端分离 3D 包驱动 PoC 架构（`c8e2cc5`） | [Product Twin PoC README](drafts/product-twin-poc/README.md) |
| 查找 BlueForce 4LTHB7+ 原始 PDF / 3D / BOM | [草稿与资产区导航](drafts/README.md) |
| 查阅全角色中文用户手册（含 157 张双端真实截图、17/17 路由覆盖、76 项 UX→DDL 校验、82/82 全表映射及带可点击目录的 HTML/PDF 审阅版） | [用户手册总入口](user-manual/README.md) |
| 从源码可重复重编译用户手册离线 HTML 与 A4 PDF 审阅版 | [手册构建技能](../.agents/skills/build-user-manual/SKILL.md) |
| 运行双端全覆盖「用户体验级」端到端验收测试（零后门真实浏览器 + 肉眼确认） | [用户体验级 E2E 验收指南](UX_ACCEPTANCE_TEST.md) |
| 查阅 PostgreSQL DDL / OFBiz 模型 / Archify | [架构与领域模型总入口](./architecture/README.md) |
| 查看原型转正式产品开发的工程化注意事项（研发/Agent 交接必读） | [生产落地注意事项](生产落地注意事项.md) |
| 查看当前文档与工程缺口 | [缺口清单](缺口清单.md) |

## 分层结构

| 层级 | 位置 | 作用 |
|------|------|------|
| 入口 | `README.md`、`AGENTS.md`、`docs/README.md` | 人类与 AI Agent 导航入口 |
| 总览与索引 | `docs/业务背景.md`、`docs/项目概览.md`、`docs/文档索引.md`、`docs/缺口清单.md` | 业务需求原点、全局架构地图与缺口追踪 |
| 草稿与 PoC | `docs/drafts/product-twin-poc/`、`docs/drafts/gtl-2026/` | 独立可运行 PoC 与源资产 |
| 仓内领域真相源 | `docs/architecture/` | 领域模型、DDL、术语表与 Archify |

## 主题导航

### 业务与架构总览
- [业务背景与需求原点](业务背景.md) — **自包含入门**：北美油田设备经销链条、阶梯返利/年度考核/质保审批坑点、为什么需要 3D 与业务→仓库映射
- [项目概览](项目概览.md) — 双端技术栈、路由与 RBAC 矩阵、3D 渲染管线
- [根目录 README](../README.md) — 桌面端 3 大核心视图快速说明

### 3D 数字孪生与独立 PoC
- [Product Twin PoC 架构与验收](drafts/product-twin-poc/README.md) — 包契约驱动架构、REST API 契约、`.zip` 规范、7 步验收清单与生产演进表（`c8e2cc5`）
- [BlueForce 4LTHB7+ BOM](drafts/gtl-2026/blueforce-4lthb7-exploded/BlueForce_4LTHB7+_BOM.md) — 12 组爆炸图 BOM 清单

### 领域模型与跨仓设计
- [架构与领域模型总索引（README）](./architecture/README.md) — R1–R41 架构演进索引
- [V5.4 PostgreSQL DDL](./architecture/04-postgresql-ddl-draft.sql) — 82 张表、81/81 `FORCE RLS`、324 策略、12 守卫触发器、12 `row_version`
- [领域术语表 GLOSSARY](./architecture/GLOSSARY.md) — `Fleet` 等术语红线

### 索引与维护
- [全量文档索引](文档索引.md)
- [草稿与资产区导航](drafts/README.md)
- [缺口清单](缺口清单.md)

## 推荐阅读路径
- **首次接触仓库的开发者 / 产品**：`docs/业务背景.md` → `docs/项目概览.md` → `docs/drafts/product-twin-poc/README.md`。
- **AI Agent**：`AGENTS.md` → `docs/README.md` → `docs/业务背景.md` / `docs/项目概览.md` → 按任务跳转 `product-twin-poc/README.md` 或 `docs/architecture/GLOSSARY.md`。

## 维护规则
- 新增文档 → 立即更新 `文档索引.md` 与本文件，并 `git add`。
- 既有文档不改写、不移动、不重命名、不删除；问题记入 `缺口清单.md`。
