# Document Templates（FieldTwin 项目适配版）

> 适配自 `FreshFruitAndVegetableTraceability/.agents/skills/project-docs/references/templates.md`。
> 复制到 `docs/` 后请按当前文件所在目录重新核对相对链接。

## docs/README.md Template

```markdown
# FieldTwin 原型项目 — 文档导航

> `docs/` 的统一入口。三层结构：入口与总览 → 架构与 PoC 指南 → 资产与跨仓设计参考。
> 维护方法见 [.agents/skills/project-docs/SKILL.md](../.agents/skills/project-docs/SKILL.md)。

## 我想…… → 先读……

| 我想…… | 先读 |
|---------|------|
| 了解双端原型与 PoC 架构 | [项目概览](项目概览.md) |
| 查找仓库全部文档与 3D 资产 | [文档索引](文档索引.md) |
| 了解独立 3D 包驱动 PoC 架构 | [Product Twin PoC 架构与验收](drafts/product-twin-poc/README.md) |
| 查看文档与工程缺口 | [缺口清单](缺口清单.md) |
```

## AGENTS.md Template

```markdown
# FieldTwin — Agent 导航

## 1. 项目概览
- 类型：双端前端原型（桌面 + 移动）+ 独立 Node.js 3D PoC
- 技术栈：React 18 / Vite 6 / TypeScript / Tailwind CSS / 原生 Three.js

## 2. 文档索引
- [文档导航](docs/README.md)
- [项目概览](docs/项目概览.md)
- [全量文档索引](docs/文档索引.md)
- [缺口清单](docs/缺口清单.md)

## 3. 快速命令

    desktop: npm run typecheck && npm run build && npm run dev   # 5179
    mobile:  cd mobile-app && npm run typecheck && npm run build && npm run dev  # 5181
    poc:     cd docs/drafts/product-twin-poc && ./start-poc.command              # 18701/18702
```

## Purpose Header（Live 文档推荐）

```markdown
# 文档标题

> **Purpose**: 本文档跟踪的内容。
> **Updated by**: 变更提交者。
> **Update rule**: 覆盖更新 / 追加记录。
```

## Draft / PoC 文档命名

| 类型 | 模式 | 示例 |
|------|------|------|
| 设计/分析草稿 | `<topic>-<type>.md` | `3d-bom-binding-design.md` |
| 独立 PoC 目录 | `<name>/README.md` | `product-twin-poc/README.md` |
| 源资产归档 | `<vendor>-<year>/` | `gtl-2026/` |
