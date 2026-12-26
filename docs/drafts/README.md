# 草稿、独立 PoC 与源资产区

> 本目录存放活跃迭代中的独立原型（PoC）与原始产品/3D 源资产。遵循「已有文档不移动、不重命名、不删除」原则，所有新增导航在此索引。

## 命名规范

| 类型 | 模式 | 示例 |
|------|------|------|
| 设计/分析草稿 | `<topic>-<type>.md` | `3d-bom-binding-design.md` |
| 独立 PoC 子项目 | `<name>/README.md` | `product-twin-poc/README.md` |
| 源资产归档 | `<vendor>-<year>/` | `gtl-2026/` |

## 当前内容

### 1. Product Twin PoC（`product-twin-poc/`）
- **入口文档**：[product-twin-poc/README.md](product-twin-poc/README.md)
  - 重点内容（提交 `c8e2cc5` 补充）：**面向开发者的架构设计** — 包含系统拓扑 Mermaid 图、物理进程隔离（后端 `18701` / 前端 `18702`）、5 阶段数据流（Ingest → Persist → Hydrate → Interact → Dispose）、单状态源响应式 UI 与生产化演进清单，以及原有的 REST API 契约、`.zip` 规范与 7 步端到端验收清单。
- **一键启动**：[product-twin-poc/start-poc.command](product-twin-poc/start-poc.command)
- **示例产品包**：`product-twin-poc/sample-packages/`
  - `blueforce-4lthb7-standard.zip`（BlueForce 4LTHB7+，12 组 BOM + 爆炸动画）
  - `gtl-solar-skid-demo.zip`（GTL Solar Skid S4 光储一体橇块，5 组 BOM + 爆炸动画）

### 2. GTL 2026 源资料与 3D 导出（`gtl-2026/`）
- **BOM 明细**：[BlueForce_4LTHB7+_BOM.md](gtl-2026/blueforce-4lthb7-exploded/BlueForce_4LTHB7+_BOM.md)
- **网格与 BOM 绑定清单**：[blueforce-4lthb7-twin-manifest.json](gtl-2026/blueforce-4lthb7-exploded/blueforce-4lthb7-twin-manifest.json)
- **视觉设计说明**：[stitch-design/DESIGN.md](gtl-2026/blueforce-4lthb7-exploded/stitch-design/DESIGN.md)
- **3D 导出与离线预览**：`gtl-2026/blueforce-4lthb7-exploded/`（`.blend`、`.glb`、`.fbx`、`.step`、预览 PNG、离线预览 HTML 与 `打开3D网页预览.command`）
- **原始规格书与实拍图**：`gtl-2026/source-materials/pdfs/`（3 份 PDF）、`gtl-2026/source-materials/images/`（7 张实拍图）
