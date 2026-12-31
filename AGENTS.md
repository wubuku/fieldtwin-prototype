# FieldTwin Prototype — Agent 导航

## 1. 项目概览
- **类型**：多租户工业与油田设备经销资产孪生及自营双向贸易 SaaS（FieldTwin）双端原型 + 独立 3D 包驱动 PoC
- **技术栈**：React 18 / Vite 6 / TypeScript 5.7 / Tailwind CSS 3 / 原生 Three.js `0.185.1`；独立 PoC 为零依赖 Node.js (`>= 18`) + 原生 Three.js `0.170.0`
- **设计系统**：Industrial Swiss Edition（Warm Stone `#F5F4F0` / Graphite Rail `#141416` / Signal Amber `#C25E00`）
- **状态**：**V6.0 基线**（`BlueForce` = 1 号种子总代租户、`MASTER_DISTRIBUTOR` / `DIRECT_OEM` / `DEALER_OPERATOR` 多租户、模块化 Core-4 + 4 品类预设、GPS 核心底座、平台原生双盲代理隔离、Phase D 自营双向贸易；**100 表 + 1 脱敏视图** = 84 核心 + 2 控制面 + 14 V6.0 `FORCE RLS` 表 + `v_oem_telemetry_sanitized`；**16 角色 / 20 桌面路由 / 4 移动角色**；`34/34 npm test`；`30/30 npm run test:ux-e2e`；10 章 225 图用户手册 HTML/PDF）

## 2. 文档索引（新人 / Agent 必读顺序）
- [业务背景与系统分析（Big Picture）](docs/业务背景.md) — **首读**：需求原点 → V5.4 → V6.0 模块化/GPS/双盲隔离/双向贸易全景
- [领域词汇表 GLOSSARY（SSOT）](docs/architecture/GLOSSARY.md) — **查词必读**：全仓唯一中英标准术语、脱敏代号与 Anti-Drift 禁用词红线
- [文档导航中心](docs/README.md) — 10 分钟新人阅读路径与速查表
- [项目概览](docs/项目概览.md) — 双端架构、16 角色 20 路由、`TenantModuleBar` 与 100 表基线
- [V6.0 架构演进规划](docs/architecture/44-v6-modular-agency-isolation-and-trade-evolution-plan.md) & [V6.0 增量 DDL](docs/architecture/04c-v6-modular-telemetry-agency-trade-ddl.sql)
- [Archify 系统全景交互页](docs/architecture/archify/fieldtwin-big-picture.html) — V6.0 架构可视化全景
- [全量文档索引](docs/文档索引.md) / [用户体验级 E2E 指南（30/30）](docs/UX_ACCEPTANCE_TEST.md) / [生产落地注意事项](docs/生产落地注意事项.md) / [缺口清单](docs/缺口清单.md)
- [用户手册离线版构建技能](.agents/skills/build-user-manual/SKILL.md) / [文档管理技能](.agents/skills/project-docs/SKILL.md)

## 3. 快速命令

```bash
# 桌面端原型、规则引擎单测（34/34）与双端 UX E2E（30/30）
npm run typecheck && npm test && npm run build
npm run test:ux-e2e
npm run mcp:server   # 零依赖 Stdio JSON-RPC 2.0 MCP Server
npm run dev          # 桌面端端口 5179

# 用户手册离线审阅版校验与构建（10 章 / 193 图 → docs/user-manual/dist/）
npm run manual:check && npm run manual:build

# 移动端原型（端口 5181，严格 NO PRICING）
cd mobile-app && npm run typecheck && npm run build && npm run dev

# 独立 Product Twin PoC（零 npm 依赖，后端 18701 / 前端 18702）
cd docs/drafts/product-twin-poc && ./start-poc.command
```

## 4. 模块与子应用概览

| 模块 / 应用 | 路径 | 端口 | 职责 |
|-------------|------|------|------|
| 桌面端原型 | `src/` | `5179` | `TenantModuleBar`、16 角色 20 路由、`/telemetry` GPS 核心、`/trade` 双向贸易、Three.js 3D 与理赔/返利工作台 |
| 移动端原型 | `mobile-app/` | `5181` | 4 角色严格 `NO PRICING` 离线 PWA、原生 Three.js 3D、照片打码去 EXIF 与轮胎无电模式 |
| 规则引擎 & MCP | `src/domain/` | — | 零 LLM 确定性规则引擎（含 `GPS_TELEMETRY` 分支）+ Stdio JSON-RPC 2.0 MCP Server |
| Product Twin PoC | `docs/drafts/product-twin-poc/` | `18701` / `18702` | 包驱动（`.zip`）前后端分离 3D 数字孪生原型与验收示例包 |
| 仓内领域设计目录 | `docs/architecture/` | — | 100 表 + 1 脱敏视图 DDL（`04`+`04b`+`04c`）、V6.0 规划、统一词汇表 `GLOSSARY.md`、Archify V6.0 全景页 |

## 5. Agent 约束与核心架构铁律
- **四方协作铁律**：**Agent** 负责审核前代做；**确定性规则**负责裁决与例外边界（严禁 Agent 越权覆盖）；**人**负责最终审核签批；**传统 GUI** 负责人工审校与兜底。
- **多租户与双盲隔离红线**：`BlueForce` 是 1 号种子总代租户（`MASTER_DISTRIBUTOR`），绝不硬编码为平台名；上游原厂（原厂A/原厂B）严禁见下游真名、GPS 坐标与未打码照片；移动端与非商业桌面角色严格 **`NO PRICING`**。
- **术语与脱敏红线**：全仓统一遵循 `docs/architecture/GLOSSARY.md`；`Fleet` 禁译「车队」（用「在管设备池/设备台账/自持租赁设备池」）；活文档与界面严禁出现真实外部公司商号。
- **技术红线**：原生 Three.js 禁用 `<iframe>`；Phase 1 **PostgreSQL-First（零 AWS S3）**；不设「整机/零件」静态枚举，统一用 `products` + `product_assocs`。
- **修改后验证 & 历史不动**：改代码须跑受影响端 `typecheck` + `build` + 真实浏览器校验；不改写根目录 `README.md`、`docs/drafts/` 与 `01-domain-knowledge-and-product-proposal.md`。

## 6. 维护规则
- 新增文档或术语 → 先核对/更新 `docs/architecture/GLOSSARY.md`，再同步 `docs/文档索引.md` 与 `docs/README.md` 并 `git add`。
- 领域模型与字段以 `04-postgresql-ddl-draft.sql` + `04b` + `04c-v6-modular-telemetry-agency-trade-ddl.sql` 与 `GLOSSARY.md` 为真相源。
