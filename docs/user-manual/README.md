# FieldTwin 产品用户手册（v2.0 · V6.0 多租户模块化与双盲隔离全功能版）

> **读者对象**：北美油田与工业设备原厂（OEM）理赔/渠道/财务/工程/RMA/IT 团队、授权经销商（Dealer）服务/财务/管理层与一线技师（自有与外协）、一级配套原厂（Co-OEM）、终端工地操作员（EU），以及面向产品与架构评审的研发团队。
> **文档约定**：正文使用中文撰写，关键业务枚举、数据库字段名、Schema 键与状态机保留英文原名；所有嵌入式截图均采自最新桌面端（`1440×900`）与移动端（`390×844 @2x`）中文交互原型。

## 1. 手册章节导航

| 章节 | 覆盖角色 | 核心业务与异常路径 | 嵌入截图 |
|------|----------|----------------------|----------|
| [00 · 实施规划](00-implementation-plan.md) | 产品 / 架构 | 手册驱动走查规划、41 轮迭代全量交付清单与验收标准 | — |
| [01 · 产品入门、三层主体与 AI 铁律](01-getting-started-and-roles.md) | 全部 15 角色 | 3 层 15 主体切换与权限边界、首页 3D 热点语义绑定与 `架构透视` X-Ray、越权拦截、`NO PRICING` 红线、四方协作铁律（**AI 抽屉 5/5 全覆盖**）与桌面/移动双端中英双语 i18n | 共 13 图（04, 14, 21, 22, 44, 60, 79, 81, 82, 86, 115, 136, 142） |
| [02 · OEM 渠道协议、配额考核与返利推演](02-oem-channel-and-rebates.md) | P2, P7, P3 | 协议版本三态与 `SUPERSEDED` 快照、GiST 独家排他冲突、WCB/COR 合规冻结、经销商终止与 14 台孤儿在管设备池交接、区域不可抗力极寒野火批量豁免、质保模板与 FY27 配额绑定、`product_prices` 时态价目表、`CLIFF_RETROACTIVE` / `INCREMENTAL` + `min_units` 门控、Q4 退货扣回、大客户直采、P3 返利审计、Schema `v1.1.0` JSON 与宽限期三态 | 共 19 图（05, 06, 29, 30, 39, 64, 65, 73, 76, 84, 94, 98, 109, 127, 143, 144, 153, 158, 163） |
| [03 · 质保理赔核定、异常边界与四眼复核](03-warranty-adjudication-and-exceptions.md) | P1, P10, P11, P5, AGT | 多理赔 SLA 队列与低风险批量核准、双维时钟、OCR 灯箱、P1/P5/P10/P11 四角色视图、3D 拆单、原厂B 穿透、L0 兜底、`PARTIALLY_APPROVED` 混合行项、14 大异常拦截（含 `missing_srt`）、`APPEALED` 1/1、P10 四眼自批拦截/仲裁/过保 50/50 商业善意特批、`P10→P4` 召回升级与 `AUDIT-2026-0419` 舞弊稽查合规冻结 | 共 32 图（01–03, 11, 23–28, 42, 45, 46, 54, 55, 61–63, 69–72, 90, 93, 95, 103, 130, 135, 140, 148, 164, 169） |
| [04 · 工程 BOM、L0→L3 演进与 3D 数字孪生](04-engineering-bom-and-3d-twin.md) | P4, P1 | 统一 `Product × ProductAssoc` L0→L3 渐进冷启动、ECN 时态切版、批次召回 `FSB-2026-014`、供应商交叉料号与 `PREVENTIVE_500H` 保养模板、油田选装特征矩阵、`product_contents` 三级可见范围治理、理赔反哺 BOM 双态与 PG `BYTEA` 3D 爆炸图全屏检视 | 共 10 图（08, 32, 47, 77, 99, 112, 125, 139, 149, 154） |
| [05 · 经销商门户、离线移动外勤与扫码报修](05-dealer-and-mobile-field-ops.md) | P5, P6, P7, P12, EU, P11 | P5 理赔/整机拦截/自持租赁/外协单机派工授权/二手过户/申诉/防篡改/50 MiB `BYTEA` 拦截/重复索赔 409 幂等防重、P7 补货/风控/FY27 续签双边会签/OEM 召回通告 `FSB-2026-014` 签收排期、P12 合规/调拨/盘点/Min-Max 补货/`inventory_item_details` 审计账/借项单争议仲裁/旧件押金退款与 AOG 跨仓急调、桌面 P6 离线同步监控与 4 角色交接矩阵、EU 双端三场景与井场托管双签/PDI 调试档案归档/移动 PDI 签收/工单进度时间线及无信号离线兜底；移动 P6 自有/外协（含到场签到与完工移交闭环）、语音多图、GPS 围栏、`time_entries`、`PREVENTIVE_500H` 保养打卡、换表校准 `METER_REPLACED`、随车 ATP=0 缺货邻车调拨、`409` 与 `412 STALE_ROW_VERSION` 双冲突裁决、队列清零与 P11 5 态含 `SN_MISMATCH` / 收货码头危废隔离同构及英文专属页头零中文残留 | 共 70 图（09, 10, 13, 16–20, 34, 36–38, 43, 48, 49, 51–53, 57–59, 66, 68, 74, 78, 87, 89, 91, 92, 96, 97, 100, 101, 104–106, 113, 114, 116–119, 124, 126, 129, 132–134, 137, 141, 147, 150–152, 155, 157, 160, 162, 165–168, 171, 172, 174, 176, 177, 217, 220, 221） |
| [06 · 财务账本、RMA 扣回、追偿与安全治理](06-finance-rma-subrogation-and-governance.md) | P3, P8, P9, P11, AGT, OPS | Append-Only 账本防篡改/红冲/月末轧差/Outbox 死信重推/多币种 `USD→CAD` 汇兑/60 天逾期 AR 信用冻结与返利抵应收、双向 RMA 四态/超期破损追缴/三段物理物流路由/收货码头序列号不符拦截与危废隔离仓 `BIN-HAZ-04`、P8 追偿 4 态（含 70%/30% 折让、50%/50% 反报价协商与 `ARB-2026-0419` 绑定仲裁多理赔锁定）、P9 RLS 探针/IoT CAN-Bus 防倒拨/组织仓网拓扑/通讯值守目录、AGT 只读 MCP 403、OPS 双护栏与 30m TTL 一次性撤销 `HTTP 409` 守卫 | 共 38 图（07, 12, 15, 31, 33, 35, 40, 41, 50, 56, 67, 75, 80, 83, 85, 88, 102, 107, 108, 110, 111, 120–123, 128, 131, 138, 145, 146, 156, 159, 161, 170, 173, 175, 218, 219） |
| [07 · UX → 规则引擎 → 数据模型双向校验矩阵](07-ux-to-data-model-traceability.md) | 架构 / 全栈 | 从手册与双端 UI（225 张真实交互截图 · 20/20 桌面路由与 14/14 桌面角色全覆盖）反推校验全量 84 张核心表 + 2 张控制面表 + 14 张 V6.0 增量表与 1 安全视图（100 表 + 1 视图 · 143/147 项追踪矩阵全数可执行落库） | — |
| [08 · 多租户模块化、GPS 监控、双盲隔离与双向贸易](08-v6-multitenant-telemetry-agency-and-trade.md) | 全部租户 / 14 角色 / 原厂A / 原厂B / 移动端 | 4 租户/3 种商业模式切换（含 `DEALER_OPERATOR` 自用与 P2 守卫）、4 套品类装配预设（含轮胎无电纯日历降级与移动端 3D 降级）、`/telemetry` GPS 监控与跨经销商 RLS 及 `v_oem_telemetry_sanitized` 原厂脱敏、`/warranty` 代报原厂强制打码 `422` 闸门、`/role/oem-factory` 原厂A `403` 越权探针与补件、P9 5 项策略台、`/rebates` 直采锁定、`/trade` Phase D 毛利红线/海关扣留/下游双盲、UTV PDI 422 与激活、全路由模块运行期守卫、14/14 角色+全局 AI 抽屉+移动端全链路双盲脱敏与 OPS 四租户矩阵 | 共 39 图（178–216） |

## 2. 按身份快速上手路径

- **我是设备原厂（OEM）业务人员**：先读 [第 01 章](01-getting-started-and-roles.md) 了解权限与 AI 铁律 → 理赔团队读 [第 03 章](03-warranty-adjudication-and-exceptions.md)，渠道团队读 [第 02 章](02-oem-channel-and-rebates.md)，工程团队读 [第 04 章](04-engineering-bom-and-3d-twin.md)，财务与 RMA 团队读 [第 06 章](06-finance-rma-subrogation-and-governance.md)。
- **我是授权经销商（Dealer）或一线技师**：读 [第 05 章](05-dealer-and-mobile-field-ops.md)（含桌面端 P5/P7/P12 与移动端 P6/EU 全套操作与离线异常处理）。
- **我是租户 IT、系统架构师或 AI Agent 开发者**：先读 [第 01 章](01-getting-started-and-roles.md) 与 [第 06 章](06-finance-rma-subrogation-and-governance.md) 的 P9 / AGT / OPS 安全边界，再查阅 [第 07 章](07-ux-to-data-model-traceability.md) 的 UX→DDL 全链路追踪表。

## 2.1 离线单文件审阅版（HTML & PDF）与可重复构建

面向管理层、业务评审与离线传阅，全册 10 篇文档与 225 张实机交互截图可通过仓库内置脚本一键编译为独立单文件审阅版（输出至 `.gitignore` 忽略的本地 `dist/` 目录，不入 Git 仓库）：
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
