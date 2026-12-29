# FieldTwin 用户手册驱动设计、双端原型走查与数据模型反推实施规划

> **视角**：资深产品经理 × 全栈架构师
> **基准版本**：V5.4（R41，`b2abed2`，82 表 / 81/81 `FORCE RLS` / 324 策略 / 12 守卫触发器 / 12 `row_version` / Schema `v1.1.0` / 零 LLM 确定性规则引擎 + Stdio MCP Server）
> **语言与截图规范**：中文撰写，关键专业术语、状态枚举与字段名保留英文（如 `CLIFF_RETROACTIVE`、`APPEALED`、`NO PRICING`、`is_subcontractor`）；截图采用中文界面，桌面端 `1440×900`，移动端 `390×844`。

---

## 1. 目标与四位一体闭环方法

按「正式版产品功能完备」的预期编写用户手册，并在逐场景走查中同步完成：
1. **用户手册编写**：覆盖全部 15 类角色（Layer 1 11 个登录角色 + Layer 2 3 个外部/系统主体 + Layer 3 1 个平台运维），每章同时给出 **Happy Path（标准业务闭环）** 与 **Exception Path（异常/越界/风控拦截路径）**。
2. **双端 UI 原型补全**：桌面端（`5179`）补齐静态角色工作台的交互状态机与全局「AI 审核前代做抽屉」；移动端（`5181`）补齐多角色切换器（`P6 自有技师` / `P6 第三方外协技师` / `EU 工地免登录扫码 H5` / `P11 仓库移动 RMA 收货`）。
3. **实机交互截图嵌入**：基于真实构建产物运行 Chromium 捕获真实交互态截图并嵌入 `docs/user-manual/assets/`，确保图文完全对应。
4. **UX 反推数据模型核验**：将每个页面的操作按钮、筛选条件、异常原因码与状态跃迁反向映射至 `04-postgresql-ddl-draft.sql`、`03-rule-engine-agreement-schema.json` 与 `src/domain/rule-engine/`，发现缺口立即登记并修补。

---

## 2. 走查发现的 UI 原型缺口清单（启动前盘点）

| 序号 | 范围 | 现状缺口 | 计划补齐方案 |
|---|---|---|---|
| G1 | 桌面端全局（`AppLayout.tsx`） | 缺少「AI 审核前代做抽屉」，无法在业务页面直观体验「四方铁律」 | 新增可折叠 `AgentAssistDrawer`：支持模拟 Agent 编译草稿/预审证据 → 确定性规则引擎拦截越界 → 人工签批确认 / 一键切回传统 GUI 兜底 |
| G2 | 移动端（`mobile-app/src/App.tsx`） | 仅写死 `P6` 自有技师，无角色切换 | 新增移动端角色切换条：`P6 自有技师` / `P6 外协技师 (is_subcontractor=true)` / `EU 终端扫码 H5 (查保+PDI签收+报修)` / `P11 移动 RMA 扫码收货`，全线维持 `NO PRICING` |
| G3 | `P2 ChannelManagerView` | 纯静态展示（`useState=0`） | 增加协议修订草稿条款确认→激活（含未溯源激活拦截异常态）与年度独家配额 Cure Period 宽限期发起/审批状态切换 |
| G4 | `P5 DealerServiceView` | 纯静态展示（`useState=0`） | 增加「新建索赔草稿 / 触发 RMA 旧件寄回 / 跳转 SRT 申诉」交互状态 |
| G5 | `P10 WarrantyDirectorView` | 仅单按钮 | 增加「四眼批准 / 驳回并要求补证（带原因码）」双态交互与审计记录刷新 |
| G6 | `P11 RmaInspectorView` | 仅单态确认 | 增加三态质检单选（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`），实时展示是否自动触发 `Debit Memo` 扣回 |
| G7 | `P9 ItAdminConsoleView` | 纯静态展示 | 增加「Staging 导入报错行修正重跑」与「经销商账号停用/启用（RLS 即时阻断）」交互 |
| G8 | `P12 DealerFinancePartsView` & `P7 DealerExecView` | 纯静态展示 | P12 增加 Credit/Debit Memo 对账确认与 `$75K` 备件库存警戒模拟；P7 增加一键跳转返利沙盘与达标差距高亮 |
| G9 | `EU EndUserQrView` & `OPS PlatformOpsView` | 纯静态展示 | EU 增加 PDI 签收确认与停机报修提交；OPS 增加「授权排障工单开启/到期撤销」时间窗切换（默认零业务访问态） |
| G10 | `WarrantyWorkbenchPage` / `AdjudicationVerdictPanel` | 缺少交互式异常分支触发（如缺 `WEATHER_LOG` 被拒、超 6m 压库过期） | 增加轻量「异常仿真开关」（正常 / 缺 `WEATHER_LOG` 被拒 / 压库 8m 超期拒赔 / 二次申诉拦截），实时由确定性规则引擎计算并呈现 |

---

## 3. 实施批次与验收清单

- [x] **Batch 0**：确认工作区干净（`b2abed2`）、验证 Node v24.6.0 (`npm run typecheck && npm test` 28/28 PASS) 与 Chromium 截图能力、落盘本实施规划。
- [x] **Batch 1**：补齐桌面端全局 `AgentAssistDrawer` + `P2/P5/P7/P9/P10/P11/P12/EU/OPS` 交互状态机 + 质保异常仿真开关；通过 `npm run typecheck && npm test && npm run build`。
- [x] **Batch 2**：补齐移动端 `mobile-app/` 4 角色切换器（`P6 自有` / `P6 外协` / `EU 扫码 H5` / `P11 移动 RMA`）及交互状态；通过移动端 `typecheck && build`。
- [x] **Batch 3**：UX 反推数据模型走查与必要补齐（核验 82 表 DDL、Schema v1.1.0、规则引擎字段与约束：20/21 已落地 + 登记 Phase-2 `platform_support_elevations` 平台控制面建议）。
- [x] **Batch 4**：构建双端静态产物并在 Chromium 中运行真实交互截图脚本，捕获全部 20 张 Happy Path & Exception Path 中文截图至 `docs/user-manual/assets/` 并目视验收。
- [x] **Batch 5**：编写完整用户手册（`README.md` + `01`–`07` 共 8 篇文档），逐节嵌入实机截图并更新 `docs/README.md`、`docs/文档索引.md`。
- [x] **Batch 6**：全量验收（`typecheck / test` 28/28 PASS + 20/20 图片路径零断链检查）并提交干净的 Git Commit。
