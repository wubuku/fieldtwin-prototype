# FieldTwin 产品用户手册（v1.0 · V5.4 / R41 全功能版）

> **读者对象**：北美油田与工业设备原厂（OEM）理赔/渠道/财务/工程/RMA/IT 团队、授权经销商（Dealer）服务/财务/管理层与一线技师（自有与外协）、一级配套原厂（Co-OEM）、终端工地操作员（EU），以及面向产品与架构评审的研发团队。
> **文档约定**：正文使用中文撰写，关键业务枚举、数据库字段名、Schema 键与状态机保留英文原名；所有嵌入式截图均采自最新桌面端（`1440×900`）与移动端（`390×844 @2x`）中文交互原型。

## 1. 手册章节导航

| 章节 | 覆盖角色 | 核心业务与异常路径 | 嵌入截图 |
|------|----------|----------------------|----------|
| [00 · 实施规划](00-implementation-plan.md) | 产品 / 架构 | 手册驱动走查规划、10 轮迭代全量交付清单与验收标准 | — |
| [01 · 产品入门、三层主体与 AI 铁律](01-getting-started-and-roles.md) | 全部 15 角色 | 3 层 15 主体权限边界、首页总览、越权拦截、`NO PRICING` 红线、四方协作铁律（**AI 抽屉 5/5 全覆盖**：`DRAFT_PREPARED` / 越权直激 / 极寒超额 `+1.2h` / 二次申诉 `1/1` / `412 STALE_ROW_VERSION`）与桌面/移动双端中英双语 i18n | 图 04, 14, 21, 22, 44, 60, 79, 81, 82, 86 |
| [02 · OEM 渠道协议、配额考核与返利推演](02-oem-channel-and-rebates.md) | P2, P7 | 协议版本 `DRAFT → PROVENANCE_VERIFIED → ACTIVE` 与前版 `SUPERSEDED` 只读历史快照、`CLIFF_RETROACTIVE` 第 3 档跳变、`INCREMENTAL` 与达额缺台 `min_units` 门控、Q4 退货冲销降档 `DEBIT_MEMO`、Spring Breakup 对比、大客户直采 Carve-out、实时 Schema `v1.1.0` 可执行规则 JSON 审计面板与宽限期三态 | 图 05, 06, 29, 30, 39, 64, 65, 73, 76, 84 |
| [03 · 质保理赔核定、异常边界与四眼复核](03-warranty-adjudication-and-exceptions.md) | P1, P10, P11, AGT | 双维时钟、OCR 原图放大灯箱、P11 跨角色只读无价格联查、Three.js 3D 爆炸图拆单、Kubota OEM 穿透、L0 兜底反哺、极寒覆写 `SETTLED`、13 种异常/升级路径（含小时表先到过保 `2,140h`、缺 500h 保养、OCR `<0.92`、`EX_EMERGENCY_NO_PREAUTH` 四眼 + `480km` 差旅封顶、大额超限 `>$1,500` + RMA、Stamford `MANUAL_SPLIT_CLAIM`、申诉超 15d 窗口、超库龄 12m、迟报 `45d`、返修升级）、`APPEALED` 1/1 封顶与四眼双态 | 图 01, 02, 03, 11, 23–28, 42, 45, 46, 54, 55, 61–63, 69–72 |
| [04 · 工程 BOM、L0→L3 演进与 3D 数字孪生](04-engineering-bom-and-3d-twin.md) | P4, P1 | 统一 `Product × ProductAssoc` L0→L3 渐进冷启动、理赔反哺 BOM 候选批准晋级 `L0 → L2` 与驳回防污染（`REJECTED`）双态、PostgreSQL `BYTEA` 零 S3 原生 Three.js 3D 爆炸图与全屏检视模态框 | 图 08, 32, 47, 77 |
| [05 · 经销商门户、离线移动外勤与扫码报修](05-dealer-and-mobile-field-ops.md) | P5, P6, P7, P12, EU | P5 理赔追踪、新建索赔双态与在库设备转入自持租赁池 `IN_RENTAL_FLEET` 锁时钟、P7 补货测算与 `+2 台` 解锁、P12 合规核销与 `<$75K` 违约双态、EU 桌面/移动免登录扫码；桌面端 P6 `/role/field-mobile` 桥接页与移动端 P6 自有/外协隔离、L3/L2/L0 降级矩阵、新建离线草稿 `OF-2026-023` 入队、LTE 仅 Wi-Fi 拦截、Wi-Fi 同步与小时表 `409` 冲突在线/离线双态裁决、移动 P11 验真与扣回 | 图 09, 10, 13, 16–20, 34, 36–38, 43, 48, 49, 51–53, 57–59, 66, 68, 74, 78, 87 |
| [06 · 财务账本、RMA 扣回、追偿与安全治理](06-finance-rma-subrogation-and-governance.md) | P3, P8, P9, P11, AGT, OPS | Append-Only 结算账本修复暂存与 ERP Outbox 失败凭证幂等重试（`FAILED → SENT`）、双向 RMA 四态验真与实验室复检双态闭环、P8 Kubota 脱敏追偿 3 动作全态（导出 ZIP / 核准 / 争议）、P9 连接器探活基线与外协熔断双态、AGT MCP 锁定 / `VERIFIED` / `HUMAN_OVERRIDDEN` 三态、OPS 默认零权限与 30 分钟限时只读提权双态 | 图 07, 12, 14, 15, 31, 33, 35, 40, 41, 50, 56, 67, 75, 80, 83, 85 |
| [07 · UX → 规则引擎 → 数据模型双向校验矩阵](07-ux-to-data-model-traceability.md) | 架构 / 全栈 | 从手册与双端 UI（114 张真实交互截图 · 17/17 桌面路由全覆盖）反推校验全量 82/82 张 PostgreSQL 核心表 + Phase-2 控制面 DDL（41/41 项追踪矩阵全数可执行落库） | — |

## 2. 按身份快速上手路径

- **我是设备原厂（OEM）业务人员**：先读 [第 01 章](01-getting-started-and-roles.md) 了解权限与 AI 铁律 → 理赔团队读 [第 03 章](03-warranty-adjudication-and-exceptions.md)，渠道团队读 [第 02 章](02-oem-channel-and-rebates.md)，工程团队读 [第 04 章](04-engineering-bom-and-3d-twin.md)，财务与 RMA 团队读 [第 06 章](06-finance-rma-subrogation-and-governance.md)。
- **我是授权经销商（Dealer）或一线技师**：读 [第 05 章](05-dealer-and-mobile-field-ops.md)（含桌面端 P5/P7/P12 与移动端 P6/EU 全套操作与离线异常处理）。
- **我是租户 IT、系统架构师或 AI Agent 开发者**：先读 [第 01 章](01-getting-started-and-roles.md) 与 [第 06 章](06-finance-rma-subrogation-and-governance.md) 的 P9 / AGT / OPS 安全边界，再查阅 [第 07 章](07-ux-to-data-model-traceability.md) 的 UX→DDL 全链路追踪表。

## 2.1 离线单文件审阅版（HTML & PDF）与可重复构建

面向管理层、业务评审与离线传阅，全册 9 篇文档与 114 张实机交互截图可通过仓库内置脚本一键编译为独立单文件审阅版（输出至 `.gitignore` 忽略的本地 `dist/` 目录，不入 Git 仓库）：
- **交互式离线单文件 HTML（文首双栏可点击目录 + 侧边两级导航 + 返回目录锚点）**：[`dist/FieldTwin-用户手册-审阅版.html`](dist/FieldTwin-用户手册-审阅版.html)
- **A4 高清分页审阅版 PDF（文首可点击跳转目录 + 原生 PDF 书签大纲 + 章节返回目录链接）**：[`dist/FieldTwin-用户手册-审阅版.pdf`](dist/FieldTwin-用户手册-审阅版.pdf)

**可重复构建方式**（详细规范与避坑要点见 [`.agents/skills/build-user-manual/SKILL.md`](../../.agents/skills/build-user-manual/SKILL.md)）：
- 构建脚本与样式源：[`scripts/build-user-manual.py`](../../scripts/build-user-manual.py)、[`scripts/manual-review.css`](../../scripts/manual-review.css)
- 环境依赖：`python3 -m pip install markdown pillow playwright pypdf && python3 -m playwright install chromium`（仅校验断链无需额外包；`--html-only` 仅需 `markdown` 与 `pillow`）
- 仓库根目录执行：
  ```bash
  npm run manual:check                         # 校验 0 断链 / 0 孤儿截图
  npm run manual:build                         # 编译离线单文件 HTML + A4 PDF 并自动校验
  python3 scripts/build-user-manual.py --html-only  # 仅编译离线 HTML（无 Chromium 时兜底）
  ```

## 3. 核心术语红线速查

- **`在管设备池` / `设备资产池`（对应英文 `Fleet`）**：在油田工业设备语境中，严禁将 `Fleet` 译为「车队」，统一指代拖车式发电机、移动照明灯塔、工业无焰加热器等在管固定资产（`FixedAsset`）集合。
- **`NO PRICING` 隔离**：移动端全角色（P6 自有/外协、EU、移动 P11）及桌面端工程（P4）、追偿（P8）、IT（P9）、RMA（P11）视图严禁显示原厂结算单价、经销商进货折扣或返利金额。
- **四方协作铁律**：Agent（内置对话 + MCP Server）只负责「审核前代做」；确定性规则引擎负责「裁决与例外边界」；人类角色负责「最终审核签批」；传统 GUI 作为「人审与兜底面」。
