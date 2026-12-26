# FieldTwin 原型项目 — 文档导航

> `docs/` 的统一入口。三层结构：入口与总览 → 架构与 PoC 指南 → 资产与跨仓设计参考。
> 维护方法见 [.agents/skills/project-docs/SKILL.md](../.agents/skills/project-docs/SKILL.md)。

## 我想…… → 先读……

| 我想…… | 先读 |
|--------|------|
| 快速了解项目全貌与 14 角色路由 | [项目概览](项目概览.md) |
| 查找本仓全部文档、PoC 与 3D 资产 | [文档索引](文档索引.md) |
| 理解前后端分离 3D 包驱动 PoC 架构（`c8e2cc5`） | [Product Twin PoC README](drafts/product-twin-poc/README.md) |
| 查找 BlueForce 4LTHB7+ 原始 PDF / 3D / BOM | [草稿与资产区导航](drafts/README.md) |
| 查阅 PostgreSQL DDL / OFBiz 模型 / Archify | [跨仓设计文档入口](../../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/README.md) |
| 查看当前文档与工程缺口 | [缺口清单](缺口清单.md) |

## 分层结构

| 层级 | 位置 | 作用 |
|------|------|------|
| 入口 | `README.md`、`AGENTS.md`、`docs/README.md` | 人类与 AI Agent 导航入口 |
| 总览与索引 | `docs/项目概览.md`、`docs/文档索引.md`、`docs/缺口清单.md` | 全局架构地图与缺口追踪 |
| 草稿与 PoC | `docs/drafts/product-twin-poc/`、`docs/drafts/gtl-2026/` | 独立可运行 PoC 与源资产 |
| 跨仓真相源 | `../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/` | 领域模型、DDL、术语表与 Archify |

## 主题导航

### 架构与原型
- [项目概览](项目概览.md) — 双端技术栈、路由与 RBAC 矩阵、3D 渲染管线
- [根目录 README](../README.md) — 桌面端 3 大核心视图快速说明

### 3D 数字孪生与独立 PoC
- [Product Twin PoC 架构与验收](drafts/product-twin-poc/README.md) — 包契约驱动架构、REST API 契约、`.zip` 规范、7 步验收清单与生产演进表（`c8e2cc5`）
- [BlueForce 4LTHB7+ BOM](drafts/gtl-2026/blueforce-4lthb7-exploded/BlueForce_4LTHB7+_BOM.md) — 12 组爆炸图 BOM 清单

### 领域模型与跨仓设计
- [伴生设计仓 README](../../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/README.md) — R1–R21 架构演进索引
- [V4.5 PostgreSQL DDL](../../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/04-postgresql-ddl-draft.sql) — 42 张表、41/41 `FORCE RLS`
- [领域术语表 GLOSSARY](../../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/GLOSSARY.md) — `Fleet` 等术语红线

### 索引与维护
- [全量文档索引](文档索引.md)
- [草稿与资产区导航](drafts/README.md)
- [缺口清单](缺口清单.md)

## 推荐阅读路径
- **AI Agent**：`AGENTS.md` → `docs/README.md` → `docs/项目概览.md` → 按任务跳转 `product-twin-poc/README.md` 或跨仓 `GLOSSARY.md`。
- **前端/全栈开发者**：`docs/项目概览.md` → `docs/drafts/product-twin-poc/README.md`（重点看「架构设计（面向开发者）」）。

## 维护规则
- 新增文档 → 立即更新 `文档索引.md` 与本文件，并 `git add`。
- 既有文档不改写、不移动、不重命名、不删除；问题记入 `缺口清单.md`。
