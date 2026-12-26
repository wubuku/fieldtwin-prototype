---
name: project-docs
description: 为 FieldTwin 原型仓库（fieldtwin-prototype：React 18 + Vite + TypeScript + 原生 Three.js 双端原型 + 独立 Product Twin PoC）创建与维护系统化、AI Agent 友好的文档体系。触发语包括：创建文档、搭建文档系统、文档体系建设、完善文档、补齐索引、set up docs、document this project。适用于新文档计划、AI Agent 上手、既有文档整理、PoC 与 3D 资产索引补齐。
---

# Project Documentation System — AI-Agent Friendly（FieldTwin 项目适配版）

创建和维护系统化的、AI 友好的文档系统。**文档是一等公民**，AI Agent 能够安全地导航、理解并修改代码库。

本技能适配自 `FreshFruitAndVegetableTraceability/.agents/skills/project-docs/SKILL.md`（其上游来自 `RuiChuangQi-AI`），已按本仓库（`fieldtwin-prototype`）的目录结构、双端 Vite/React/Three.js 技术栈、独立 `product-twin-poc` 前后端分离原型、GTL 2026 3D 源资产与跨仓库领域模型设计稿做了本地适配。**方法论主体保留，仓库相关事实、路径、命令与示例已替换。** 详见文末「移植来源与本地适配说明」。

## 核心原则

**三个事实：**

1. **代码库是唯一真相来源** — 界面路由、RBAC 角色边界、3D 渲染管线与 PoC 契约以 `src/`、`mobile-app/`、`docs/drafts/product-twin-poc/` 为准；领域模型与 DDL 真相源位于伴生设计仓库 `../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`。
2. **文档首先是给 AI Agent 的** — 面向需要理解上下文才能安全修改代码的 Agent；人类读者同样受益。
3. **导航 > 内容** — 好的文档系统胜过全面但分散的文档。

**三层深度：** Hub → Guides → Reference（渐进式披露）。

**生命周期意识：** 每篇文档按阶段（live / draft / archive）有明确归属位置。

**本仓库的四个额外事实：**

- **双端主原型 + 独立 PoC 并存**：根目录是桌面端（`src/`，端口 `5179`），子目录 `mobile-app/` 是移动端（端口 `5181`），`docs/drafts/product-twin-poc/` 是零第三方依赖的前后端分离 3D 数字孪生包驱动 PoC（后端 `18701` / 前端 `18702`）。三者各自独立启动与验证，文档不得混淆。
- **跨仓库领域真相源**：PostgreSQL DDL、Apache OFBiz × FFV V4.5 领域模型（42 张表、41/41 `FORCE RLS`）、术语表 `GLOSSARY.md` 与 Archify 全景图位于 `../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`。本仓库通过相对路径或说明引用，不整段复制。
- **原生 Three.js，禁用 `<iframe>`**：桌面端与移动端 3D 展示统一采用原生 React + Three.js（`WebGLRenderer` + `GLTFLoader` + `OrbitControls` + `RoomEnvironment`），禁止以 `<iframe>` 嵌入 3D 页面。
- **术语与建模红线**：`Fleet` 禁止译为「车队」（使用「在管设备」「设备台账」「自持租赁设备池」）；Phase 1 坚持 **PostgreSQL-First（零 AWS S3）**；不引入静态「整机 vs 配件」枚举，组成关系由 `product_assocs` 表达。

## 实施规划先行与收敛检查

本节是涉及代码、路由、3D 渲染、PoC 契约、构建配置或跨应用行为变更时的强制流程。纯文字修订、格式整理和不改变系统行为的索引维护可直接按本技能的普通文档维护规则处理。

### 规划先行

在开始修改代码或架构前，先在 `docs/drafts/`（或伴生设计仓库对应轮次规划文档）完成详尽规划。规划阶段必须充分探索并交叉核对：

- 桌面端 `src/`（14 个角色路由与 `ALLOWED_ROUTES`）、移动端 `mobile-app/src/`、`docs/drafts/product-twin-poc/`（若涉及）；
- 跨仓库领域模型与 DDL（`02-phase1-mvp-domain-model.md`、`04-postgresql-ddl-draft.sql`、`GLOSSARY.md`）；
- 现有 `docs/drafts/gtl-2026/` 3D/BOM 资产与 `public/twins/` 发布资源；
- 既有设计语言（Industrial Swiss Edition：Warm Stone `#F5F4F0` / Graphite Rail `#141416` / Signal Amber `#C25E00`）与术语红线。

规划文档应满足：可实施、尽量自包含、决策不留空洞、与现实一致、可验证、控制范围。

### 严格三轮收敛协议

规划完成后执行固定范围的系统性检查循环，计数器初始值为 `0`：

1. 每轮交叉验证规划的事实准确性、逻辑一致性、可实施性、权限/RLS 边界对齐与验收可验证性。
2. 若发现**实质性问题**，立即修改规划文档并修复问题；计数器重置为 `0`，从第 1 轮重新开始。
3. 若本轮未发现需要修改规划的实质性问题，计数器加 `1`。
4. 只有连续完成 `3` 次完整检查、期间未修改规划文档，才允许结束检查循环。

无问题轮次不得写入规划文档；只在工作沟通中输出可追溯摘要（检查时间、范围、发现的问题、处理措施与结果）。

## 实施、测试与验收门槛

本仓库当前是**纯前端双应用 + 零依赖 Node.js PoC**（无 Maven / Spring Boot 后端工程）。按本次修改实际涉及的端执行对应门槛：

### 基本集成验证是硬门槛

**桌面端（仓库根目录）：**

```bash
npm run typecheck
npm run build
npm run dev          # 端口 5179 (127.0.0.1)
```

**移动端（`mobile-app/`）：**

```bash
cd mobile-app
npm run typecheck
npm run build
npm run dev          # 端口 5181 (127.0.0.1)
```

**独立 Product Twin PoC（`docs/drafts/product-twin-poc/`，无需 `npm install`）：**

```bash
cd docs/drafts/product-twin-poc/backend && node server.mjs    # 端口 18701
cd docs/drafts/product-twin-poc/frontend && node serve.mjs    # 端口 18702
# 健康检查
curl -s 127.0.0.1:18701/api/health
```

**涉及 UI / 3D 交互的改动**：需通过浏览器（或 Playwright）验证受影响路由的 WebGL 画布就绪、3D ↔ BOM 双向联动、`console.error` / `pageerror` / HTTP ≥400 为 0，并确认临时 preview 服务在验收后释放。

**验证后必须如实区分**「已测试验证」「仅代码检查」「未执行」，不得用未经测试的结论报喜。

### 实现代码三轮收敛检查

基本集成验证全部通过后，执行固定范围的三轮实现代码检查（计数器从 `0` 开始）：每轮发现实质性问题并修改后，重跑受影响端的 typecheck/build 与验证，计数器归 `0`；连续 `3` 轮无修改才可结束。

## 本机速查缓存（`MEMORY.md`）的版本控制边界

**当前仓库根目录没有 `MEMORY.md`，`.gitignore` 中也没有它的忽略项。** 本技能不强制创建它。若未来创建 `MEMORY.md`，须显式决定是否纳入 Git；共享规则与架构约束应落在 `AGENTS.md`、`docs/README.md`、`docs/项目概览.md`、`.agents/skills/` 或 `docs/` 相应文档中。

---

## 📌 关键规则：已有文档不移动，新文档链接已有内容

| 规则 | 说明 |
|------|------|
| **不移动文件位置** | 已有文档与资产保持在原目录（如 `docs/drafts/gtl-2026/`、`docs/drafts/product-twin-poc/`），不改变层级 |
| **本轮不重命名、不删除** | 对既有 `README.md` 与 `docs/drafts/` 内容做零破坏，保留历史路径与脚本引用 |
| **链接而非重复** | 新文档使用相对路径链接到已有文档或 PoC README，不整段复制已有内容 |
| **新增优先** | 需要体系化时，优先新增 `AGENTS.md`、导航、总览、索引与缺口清单 |

### 文档名冲突处理

发现新增文档与既有文档职责重叠时：保留旧内容原样 → 在 `docs/README.md` / `docs/文档索引.md` 登记定位并双向可发现 → 若存在过期或重复，记录在 `docs/缺口清单.md` 中交由所有者决定。

---

## 文档系统结构

> 下树反映 `fieldtwin-prototype` 的实际目录结构：

```text
fieldtwin-prototype/
├── README.md                          # 人类落地页（既有，3 大核心桌面视图简介）
├── AGENTS.md                          # P0: AI Agent 导航入口（≤120 行）
├── .agents/
│   └── skills/
│       └── project-docs/              # 本技能
│           ├── SKILL.md
│           └── references/
│               ├── checklist.md
│               └── templates.md
├── docs/                              # P1: 文档中心
│   ├── README.md                      # 文档导航入口（≤100 行）
│   ├── 项目概览.md                     # 双端原型 + PoC 架构、路由、3D 管线、跨仓模型总览
│   ├── 文档索引.md                     # 全量文档、PoC、3D 资产与跨仓设计稿索引
│   ├── 缺口清单.md                     # 文档/工程/测试缺口与改进建议
│   └── drafts/                        # P2: 草稿、独立 PoC 与源资产
│       ├── README.md                  # 草稿区导航与资产索引
│       ├── product-twin-poc/          # 独立前后端分离 3D 数字孪生 PoC（零依赖 Node.js + Three.js）
│       │   ├── README.md              # 含面向开发者的架构设计（c8e2cc5）与 7 步验收清单
│       │   ├── start-poc.command
│       │   ├── backend/               # server.mjs / storage.mjs / zip-parser.mjs（端口 18701）
│       │   ├── frontend/              # serve.mjs / index.html / app.js（端口 18702）
│       │   └── sample-packages/       # blueforce-4lthb7-standard.zip / gtl-solar-skid-demo.zip
│       └── gtl-2026/                  # GTL 2026 源资料 PDF/实拍图与 BlueForce 4LTHB7+ 3D/BOM 导出
├── src/                               # 桌面端 React 18 + Vite + TS + Three.js（端口 5179）
├── public/twins/blueforce-4lthb7/     # 桌面端运行时加载的 3D 模型静态资源
├── mobile-app/                        # 移动端独立 Vite + React 18 + Three.js（端口 5181）
└── package.json
```

### 根目录白名单

仅以下文档/配置文件可位于项目根目录，其他文档 → `docs/`：

| 文件 | 状态 | 说明 |
|------|------|------|
| `README.md` | 既有/必需 | 人类落地页 |
| `AGENTS.md` | 必需 | AI Agent 导航入口 |
| `.agents/skills/` | 可选/已建 | 项目级 AI 技能 |
| `MEMORY.md` | 可选/未创建 | 若创建，须显式决定 Git 跟踪状态 |
| `LICENSE` | 缺失 | 当前无许可证文件 |

---

## 优先级

| 优先级 | 文档 | 行数目标 |
|--------|------|----------|
| **P0** | `AGENTS.md` + `docs/README.md` | `AGENTS.md` ≤120 行；`docs/README.md` ≤100 行 |
| **P1** | `docs/项目概览.md`、`docs/文档索引.md` | 150–400 行（索引按实际条目） |
| **P2** | `docs/缺口清单.md`、`docs/drafts/README.md` | 按实际需要 |
| **P3** | `docs/drafts/gtl-2026/` 原始素材与归档 | 按需 |

---

## 核心文档规范

### AGENTS.md（P0，≤120 行）

AI Agent 统一入口，「地图，不是手册」。必须包含：项目概览、文档索引、快速命令（桌面端 / 移动端 / Product Twin PoC）、应用与模块概览、Agent 约束（禁用 `<iframe>`、`Fleet` 术语红线、跨仓库领域模型对齐、既有文档不动）、维护规则。

### docs/README.md（P0，≤100 行）

文档导航中心，只做导航不复制内容。必须包含：「我想… → 先读…」速查表、分层结构、主题导航（架构与总览、3D 数字孪生与 PoC、领域模型与跨仓设计、索引与维护）、推荐阅读路径、维护规则。

---

## 生命周期管理

| 类型 | 生命周期 | 位置 | 规则 |
|------|----------|------|------|
| **Live** | 定期更新 | `docs/` | 建议带 Purpose Header |
| **Draft / PoC** | 活跃迭代 | `docs/drafts/` | 描述性命名；独立 PoC 自带 `README.md` |
| **Source Assets** | 原始素材 | `docs/drafts/gtl-2026/` | 保持原位，只建索引不搬动 |
| **Historical / Archive** | 归档（需要时建） | `docs/archive/` | 仅适用于未来新写且稳定 2+ 周的文档 |

### 新建文档四步默认动作

1. **入索引** — 在 `docs/文档索引.md`（以及必要时 `docs/README.md` / `docs/drafts/README.md`）补行。
2. **`git add` 该文件** — 避免索引指向未跟踪文件。
3. **相对路径从文件自身算起** — 写完后逐条核对链接目标真实存在。
4. **表格竖线转义** — 命令放代码块，表格内避免未转义 `|`。

> 本仓库目前无 `docs-lint.py` 自动巡检脚本，第 1、3 步须在写作后通过命令行脚本或人工逐条检查。

---

## 工作流：建立文档系统

1. **审计现有文档与资产**：

```bash
find . -not -path "*/node_modules/*" -not -path "*/.git/*" -not -path "*/dist/*" \
  \( -name "*.md" -o -name "*.command" -o -name "*.json" \) | sort
```

2. **按优先级补齐**：P0（`AGENTS.md`、`docs/README.md`）→ P1（`docs/项目概览.md`、`docs/文档索引.md`）→ P2（`docs/缺口清单.md`、`docs/drafts/README.md`）。
3. **索引有价值的新提交**：如 `c8e2cc5` 为 `docs/drafts/product-twin-poc/README.md` 新增的开发者向架构概览，须从总览、文档索引、草稿区索引三处可发现。
4. **验证**：核对 YAML frontmatter、所有相对链接可达、命令与 `package.json` 端口一致、`git status` 仅含预期新增文件。

---

## 质量检查清单与模板

- 检查清单见 [references/checklist.md](references/checklist.md)。
- 常用模板见 [references/templates.md](references/templates.md)。

---

## 移植来源与本地适配说明

- **源技能**：`/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability/.agents/skills/project-docs/SKILL.md`（`references/checklist.md` + `references/templates.md`），源仓库只读未改动。
- **适配日期**：2026-12-26
- **目标位置**：`/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/.agents/skills/project-docs/`

| 维度 | 源仓库（FreshFruitAndVegetableTraceability） | 本仓库（fieldtwin-prototype） |
|------|----------------------------------------------|-------------------------------|
| 技术栈 | 纯后端 Java 17 / Spring Boot 3.1.3 Maven 多模块 + DDDML | 前端双应用（React 18 + Vite + TS + Tailwind + 原生 Three.js）+ 零依赖 Node.js PoC |
| 构建与运行 | `mvn clean package` / `mvn spring-boot:run`（端口 `1023`） | 桌面端 `npm run typecheck && npm run build`（`5179`）；移动端 `mobile-app/`（`5181`）；PoC 后端 `18701` / 前端 `18702` |
| 领域真相源 | 本仓库 `dddml/*.yaml` | 跨仓库 `../dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`（V4.5 OFBiz × FFV 42 表） |
| 规则目录 | `.cursor/rules/`（13 个 `.mdc`） | 暂无 `.cursor/rules/`，约束沉淀在 `AGENTS.md` 与跨仓库文档 |
| 既有文档形态 | `docs/` 根级 65 项 + 6 个主题子目录 | 迁移前无 `docs/README.md` / `AGENTS.md`；既有内容集中在根目录 `README.md` 与 `docs/drafts/`（`gtl-2026/` 与 `product-twin-poc/`） |
| 特殊红线 | DDDML-First、禁止手改生成代码 | 禁用 `<iframe>` 渲染 3D、`Fleet` 不译作「车队」、PostgreSQL-First（零 S3）、不引入静态整机/配件枚举 |
