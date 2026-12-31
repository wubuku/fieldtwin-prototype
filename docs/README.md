# FieldTwin 原型项目 — 文档导航

> `docs/` 的统一入口（**V6.0 基线**）。三层结构：Big Picture 与总览 → 架构与用户手册 → PoC 与源资产。
> 维护方法见 [.agents/skills/project-docs/SKILL.md](../.agents/skills/project-docs/SKILL.md)。

## 我想…… → 先读……

| 我想…… | 先读 |
|--------|------|
| **10 分钟建立全局 Big Picture**（需求原点 → V5.4 → V6.0 模块化/GPS/双盲隔离/双向贸易，新人必读） | [业务背景与系统分析](业务背景.md) |
| 快速了解双端技术栈、16 角色 20 路由、100 表基线与启动命令 | [项目概览](项目概览.md) |
| 深入查阅 V6.0 模块化、双盲代理隔离与自营双向贸易架构规划及增量 DDL | [V6.0 架构演进规划](architecture/44-v6-modular-agency-isolation-and-trade-evolution-plan.md) / [V6.0 增量 DDL](architecture/04c-v6-modular-telemetry-agency-trade-ddl.sql) |
| 查阅全角色中文用户手册（v2.0 · 10 章 / 223 张双端实机截图 / 20 路由全覆盖 / 145 项 UX→DDL / HTML & A4 PDF） | [用户手册总入口](user-manual/README.md) |
| 从源码可重复重编译用户手册离线 HTML 与 A4 PDF 审阅版 | [手册构建技能](../.agents/skills/build-user-manual/SKILL.md) |
| 运行双端全覆盖「用户体验级」端到端验收测试（22/22 零后门真实浏览器 + 肉眼确认） | [用户体验级 E2E 验收指南](UX_ACCEPTANCE_TEST.md) |
| 查阅 PostgreSQL 100 表 DDL / OFBiz 领域模型 / 术语红线 / Archify | [架构与领域模型总入口](./architecture/README.md) |
| 理解前后端分离 3D 包驱动 PoC 架构（`c8e2cc5`） | [Product Twin PoC README](drafts/product-twin-poc/README.md) |
| 查找本仓全部文档、PoC 与 3D 源资产 | [文档索引](文档索引.md) |
| 查看原型转正式产品开发的工程化注意事项（研发/Agent 交接必读） | [生产落地注意事项](生产落地注意事项.md) |
| 查看当前文档与工程缺口 | [缺口清单](缺口清单.md) |

## 新人 10 分钟 Big Picture 推荐阅读路径

- **首次接触仓库的开发者 / 架构师 / 产品经理**：
  1. [业务背景与系统分析](业务背景.md) — 吃透行业底座、需求原点与 V6.0 三大战略升级（5 分钟）；
  2. [项目概览](项目概览.md) — 掌握 16 角色 20 路由、双端技术栈与 100 表 + 1 安全视图拓扑（3 分钟）；
  3. [V6.0 架构演进规划](architecture/44-v6-modular-agency-isolation-and-trade-evolution-plan.md) 或 [用户手册总入口](user-manual/README.md) — 按需查看完整功能截图或数据库细节（2 分钟）。
- **AI Agent**：`AGENTS.md` → `docs/README.md` → `docs/业务背景.md` / `docs/项目概览.md` → 按任务跳转 `docs/architecture/GLOSSARY.md`、`04c-v6-...sql` 或 `UX_ACCEPTANCE_TEST.md`。

## 分层结构

| 层级 | 位置 | 作用 |
|------|------|------|
| 入口 | `README.md`、`AGENTS.md`、`docs/README.md` | 人类与 AI Agent 导航入口 |
| Big Picture 与总览 | `docs/业务背景.md`、`docs/项目概览.md`、`docs/文档索引.md`、`docs/缺口清单.md` | 需求原点、V6.0 系统分析、全局架构地图与缺口追踪 |
| 用户手册与 E2E | `docs/user-manual/`、`docs/UX_ACCEPTANCE_TEST.md`、`docs/生产落地注意事项.md` | 10 章 187 图仿真手册、22/22 验收基线与转生产清单 |
| 仓内领域真相源 | `docs/architecture/` | 领域模型、100 表 DDL（`04` + `04b` + `04c`）、术语表与 Archify |
| 草稿与 PoC | `docs/drafts/product-twin-poc/`、`docs/drafts/gtl-2026/` | 独立可运行 3D PoC 与源资产 |

## 维护规则
- 新增文档 → 立即更新 `文档索引.md` 与本文件，并 `git add`。
- 既有历史归档（根目录 `README.md`、`docs/drafts/`、`docs/architecture/01-domain-knowledge-and-product-proposal.md`）保持原位不动；问题记入 `缺口清单.md`。
