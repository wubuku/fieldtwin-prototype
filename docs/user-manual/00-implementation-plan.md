# FieldTwin 用户手册驱动设计、双端原型走查与数据模型反推实施规划

> **视角**：资深产品经理 × 全栈架构师
> **基准版本**：V6.0 第三人称 `Party` 规范基线（**100 表 + 1 脱敏视图**：`04` 核心 84 表含 83/83 `FORCE RLS` 与 332 条离散策略 + `04b` 控制面 2 表 + `04c` V6 14 表 14/14 `FORCE RLS` + 1 视图 / 12 守卫触发器 / 12 `row_version` / Schema `v1.1.0` / 零 LLM 确定性规则引擎 + Stdio MCP Server）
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
- [x] **Batch 6**：全量验收（`typecheck / test` 28/28 PASS + 20/20 图片路径零断链检查）并提交干净的 Git Commit（`6e0536e`）。

---

## 4. Round 2 深度场景扩容（`cd18223` · 20 → 38 张实机截图）

针对 Round 1 20 张截图覆盖广度仍不足的复盘，Round 2 完成了全量状态机深度补齐：
- [x] **R2-1**：补齐第 6 种质保仿真模式 `late_submission`（R41 `30 天` 提交窗口超期 `45d > 30d` 拦截）、Q4 退货返利扣回仿真（`-$450K CREDIT_RETURN → DEBIT_MEMO CLAWBACK`）、P8 原厂B 三态代位追偿交互（`AWAITING_RECOVERY` / `RECOVERY_APPROVED` / `DISPUTED_REQUEST_CORE`）。
- [x] **R2-2**：新增 18 张实机中文截图（`21`–`38`，总计 **38 张**），覆盖 3D 全屏爆炸图与 BOM 联动、P1/P2/P3/P5/P7/P8/P9/P10/P11/P12/EU/AGT/OPS 全部异常态与移动端 4 角色全流程。
- [x] **R2-3**：全量文档同步嵌入并完成 `38/38` 零断链校验，提交 `cd18223` 推送至 `origin/main`。

---

## 5. Round 3 空杯深挖与审阅版打包（已完成 · 38 → 42 张实机截图 + 单文件 HTML/PDF）

以空杯心态继续深挖协议切片只读归档、实验室复检扣回闭环与离线审阅分发体验：
- [x] **R3-1（P2 激活 `ACTIVE` 后的历史快照只读态）**：当 P2 完成 `AGR-CA-2026-PH01 v2.2` 条款溯源核验并签批激活为 `ACTIVE` 后，看板中 经销商A 生效版本自动切换至 `v2.2 (ACTIVE)`，同时在界面内冻结展示 `v2.1` 的 `SUPERSEDED` 只读历史快照卡片（严格对应 V5.4 DDL `agreement_versions.status_id IN ('DRAFT','ACTIVE','SUPERSEDED')`、`EXCLUDE USING gist` 防时间窗重叠、`activated_by_user_login_id` 与 `row_version` 乐观锁）。
- [x] **R3-2（P11 `NO_FAULT_FOUND` 实验室复检流转）**：在 `RmaInspectorView` 中为挂起复检的 `RMA-2026-4392`（原厂B 燃油导轨 `VENDOR_RETURN`）补齐交互式**实验室台架复检面板**（160 MPa 保压测试数据 + 一键流转 `INSPECTION_ON_HOLD → NO_FAULT_FOUND` 或 `VERIFIED_DEFECTIVE`），实时写入 `inspected_by_user_login_id`、`row_version`、`return_statuses` 只追加流水并驱动 P3 `DEBIT_MEMO` 扣回队列计数（`1 → 2 件`）。
- [x] **R3-3（新增 4 张深度场景实机截图 `39`–`42`，总计 42 张）**：
  - `39-desktop-p2-active-snapshot-readonly.png`：P2 激活 `v2.2 ACTIVE` 后的 `v2.1 SUPERSEDED` 只读归档快照态；
  - `40-desktop-p11-lab-nofault-clawback.png`：P11 实验室复检流转 `NO_FAULT_FOUND` 并触发 2 件 `DEBIT_MEMO` 扣回；
  - `41-desktop-p8-kubota-approved.png`：P8 原厂B 确认代位追偿赔付（`RECOVERY_APPROVED` 绿色闭环态，与图 33 争议态构成完整双态闭环）；
  - `42-desktop-warranty-comeback-escalated.png`：P1 60 天 / 200 小时内重复返修命中（`FLAG_FOR_HUMAN_REVIEW` / `PENDING_HUMAN_REVIEW`）升级复核态。
- [x] **R3-4（单文件带图 HTML & PDF 审阅版编译）**：将 `docs/user-manual/` 全部章节（`README.md` + `00`–`07`）与 42 张实机截图编译为：
  - `docs/user-manual/dist/FieldTwin-用户手册-审阅版.html`（离线单文件带侧边目录、打印样式与内联图，7.58 MB）；
  - `docs/user-manual/dist/FieldTwin-用户手册-审阅版.pdf`（A4 分页高清审阅版 PDF，54 页，7.92 MB）。
- [x] **R3-5（UX→DDL 全量核验、42/42 断链检查、Commit & Push）**：同步更新 `02/03/06/07/README.md/docs/README.md/docs/文档索引.md`，运行 `typecheck + test (28/28)`，校验 `42/42` 零断链，提交 `e13dd15` 并推送至 `origin/main`。

---

## 6. Round 4 空杯全角色/路径分支补盲（已完成 · 42 → 52 张实机截图）

逐角色（15 主体 × Desktop & Mobile）复盘后，发现仍有 10 个真实 UI 功能/状态分支尚未完成交互补齐或实机截图覆盖，本轮逐一收口：
- [x] **R4-1（P5 新建索赔草稿 + R41 整机报修硬拦截）**：在 `DealerServiceView` 补齐「+ 新建质保索赔草稿（确定性预审）」交互面板，直连零 LLM 确定性规则引擎支持 **标准部件索赔** 实时核定预览与 **整机报修（`catalog_match_status = 'WHOLE_UNIT'`）** 触发 `allow_whole_unit_claim = false` 硬拦截（`WHOLE_UNIT_CLAIM_FORBIDDEN`）——截图 `43`。
- [x] **R4-2（全局 `AgentAssistDrawer` 第 5 项铁律：`412 STALE_ROW_VERSION` 乐观锁并发冲突）**：新增陈旧版本 `expectedVersion=2 ≠ DB row_version=3` 拦截演示，直观验证 12 张可变核心聚合表 `row_version` 乐观锁契约（与 `409 CONFLICT` 严格区分）——截图 `44`。
- [x] **R4-3（补齐剩余 8 个已实现但未留图的 Happy/Exception 状态分支）**：
  - `45-desktop-warranty-stock-wait-12m-rejected.png`：P1 质保第 6 种仿真分支 `超库龄 12m（双时钟过保）`；
  - `46-desktop-p10-director-approved.png`：P10 售后总监四眼复核 Happy Path（`APPROVED · P10 ≠ P1 PASS`）；
  - `47-desktop-p4-3d-fullscreen-modal.png`：P4 售后工程 3D 全屏爆炸图检视模态框；
  - `48-desktop-p7-dealer-exec-tier3-unlocked.png`：P7 经销商老板 Q4 快速补单 `+2 台` 解锁第 3 档 `6.0%`（绿色 100%）；
  - `49-desktop-p12-finance-compliant-reconciled.png`：P12 经销商财务达标基线（`$84.2K / $75K`）+ 贷/借项单 `RECONCILED`；
  - `50-desktop-agt-clause-human-overridden.png`：AGT 系统主体 HITL `HUMAN_OVERRIDDEN` 人工修订解锁态；
  - `51-mobile-p6-l0-direct-capture.png`：移动端 P6 切换 L0 无 BOM 设备（`LH-750K`）自由录入直报（`UNCATALOGED`）；
  - `52-mobile-p11-rma-non-oem-clawback.png`：移动端 P11 仓库扫码验真判定 `NON_OEM_PART` 触发 `DEBIT_MEMO` 扣回告警（严守 `NO PRICING`）。
- [x] **R4-4（全量 52/52 零断链校验 + 重编单文件 HTML / A4 PDF 审阅版 + Commit & Push）**：同步更新手册各章与 `07-ux-to-data-model-traceability.md`，重新编译 52 图版 HTML/PDF 审阅包，`npm run typecheck && npm test`（28/28 PASS），提交 `8dfe00f` 并推送至 `origin/main`。

---

## 7. Round 5 终极空杯收口（已完成 · 52 → 60 张实机截图 · 全角色/跨角色/移动端弱网/双语 i18n 100% 闭环）

在 52 张截图基础上再次以空杯心态逐文件扫查桌面端与移动端全部剩余交互分支，补齐最后 8 个真实已实现但未留图的细粒度场景（总计 **60 张实机截图**）：
- [x] **R5-1（桌面端 5 处精细闭环 `53`–`56`、`60`）**：
  - `53-desktop-p5-new-claim-component-submitted.png`：P5 经销商服务经理新建标准部件索赔（`BOM_MATCHED`）预审通过（`PRE-SCREEN PASS · $607.50 CAD`）并提交草稿 `#WC-2026-0935`（Happy Path，与图 43 整机阻断形成完整双态）；
  - `54-desktop-warranty-ocr-lightbox.png`：P1 质保工作台「大图核验 OCR」`EvidenceLightbox` 模态框（石英模拟小时表 `01842.4 HRS · OCR 99.4%` 原图放大核验）；
  - `55-desktop-p11-warranty-readonly-nopricing.png`：跨角色权限隔离——P11 仓库/RMA 质检员只读联查 `/warranty`（琥珀色只读横幅 + `canSeePricing=false` 全面屏蔽配件净价与核定金额，锁死覆写与签发）；
  - `56-desktop-p11-lab-verified-defective.png`：P11 实验室复检 Happy Path（`INSPECTION_ON_HOLD → VERIFIED_DEFECTIVE`，`return_statuses` 闭环 `RETURN_COMPLETED`，放行 原厂B `SUB-KB-9921` 追偿结案，异常旧件计数回落至 1 件）；
  - `60-desktop-en-i18n-warranty.png`：北美油田原厂/经销商双语 i18n 实机验证（桌面端切换至英文 `EN` 界面，侧边栏、规则校验与角色切换器全链路无缝切换）。
- [x] **R5-2（移动端 3 处降级与弱网/在线同步态 `57`–`59`）**：
  - `57-mobile-p6-l2-bom-fallback.png`：移动端 P6 切换至 L2 无 3D 设备（`LT20-LED` 20kW LED 照明灯塔）自动降级为「2D BOM 清单选件」（与 L3 3D 图 36、L0 直报图 51 构成完整的 L0/L2/L3 移动端渐进成熟度矩阵）；
  - `58-mobile-p6-lte-wifi-only-paused.png`：移动端 P6 在 LTE 蜂窝网络下开启「仅 Wi-Fi 上传」并点击「立即重试全部」，触发流控拦截提示暂停上传，保护井场高价流量；
  - `59-mobile-p6-wifi-synced-submitted.png`：移动端 P6 切换至 Wi-Fi 并执行同步，非冲突草稿（`OF-2026-019`、`OF-2026-017`）状态从 `DRAFT` 跃迁为绿色 `SUBMITTED / 已同步`，仅保留读数冲突项（`OF-2026-018`）待人工裁决。
- [x] **R5-3（全量 60/60 零断链校验 + 重编 60 图单文件 HTML / A4 PDF 审阅版 + Commit & Push）**：同步更新手册全部章节与索引，`npm run typecheck && npm test`（28/28 PASS），提交并推送至 `origin/main`。

---

## 8. Round 6 空杯深水区全覆盖（已完成 · 60 → 68 张实机截图 · 补齐 7 项规则/业务深水区路径）

以空杯心态对照 `03-sample-agreement-rule.json`（Schema `v1.1.0`）与 `docs/业务背景.md` 逐项审计后，识别出 7 项已在规则引擎或业务规范中明确定义、但尚未在双端 UI 交互闭环或用户手册实机截图中落位的深水区路径，本轮一次性收口：

- [x] **R6-0（正式产品开发注意事项落档与全仓索引）**：新增 `docs/生产落地注意事项.md`，并链接至 `AGENTS.md`、`docs/README.md`、`docs/文档索引.md`。
- [x] **R6-1（P1 质保理赔工作台 · 补齐 3 个规则引擎已实现但 UI 未暴露的异常/升级分支，`AdjudicationVerdictPanel.tsx`）**：
  - `no_maintenance_log`：运行 `1,842h > 500h` 却缺失定期保养记录（`has_maintenance_log = false`），触发确定性规则拦截并要求补交 500h 保养日志（截图 `61`）；
  - `low_ocr_confidence`：小时表/铭牌受泥浆冰霜遮挡导致 OCR 置信度 `0.78 < 0.92` 阈值（`min_ocr_confidence = 0.92`），触发自动免审阻断并强制转 `PENDING_HUMAN_REVIEW`（截图 `62`）；
  - `emergency_four_eyes`：触发第 2 条显式例外策略 `EX_EMERGENCY_NO_PREAUTH`（应急停井无预授权抢修超 `$250` 一线授权上限，命中 `FOUR_EYES_P10` 进入 `PENDING_SECOND_APPROVAL`）并叠加往返 `480 km > 400 km` 差旅里程封顶截断（截图 `63`）。
- [x] **R6-2（P2/P7 返利与排他配额 · 大客户直采 Carve-out 与年终未达标宽限期双态，`RebatesQuotaPage.tsx` & `ChannelManagerView`）**：
  - `/rebates` 新增可交互「大客户直采折算演练（House Account Carve-out）」开关：实时展示 50% 折算计入经销商年度配额（`+$200K`）、严格排除返利档位基数（`exclude_house_accounts_from_rebate = true`）、并计提 `3.0%` 区域售后支持分佣（`$12,000 CAD`）（截图 `64`）；
  - `P2 ChannelManagerView` 宽限期（Cure Period）面板补齐 `Buy-up` 差额保底（维持 `EXCLUSIVE`）vs. 逾期降级（`REVOKE_EXCLUSIVITY` 降级 `NON_EXCLUSIVE` + `FORFEIT_ANNUAL_REBATE`）双态交互（截图 `65`）。
- [x] **R6-3（P5 经销商服务台 · 单台设备转入自持租赁池 `IN_RENTAL_FLEET` 锁死质保时钟，`DealerServiceView`）**：
  - 新增在库设备（`SN-2026-BF-0921`）一键「转入自持租赁设备池（`IN_DEALER_STOCK → IN_RENTAL_FLEET`）」交互卡片，触发 `rental_fleet_auto_start = true` 立即锁定起保日、冻结库存宽限期并写入 `party_fixed_asset_assignments` 审计条目（截图 `66`）。
- [x] **R6-4（P3 财务结算 · `erp_sync_outbox` NetSuite 同步失败 `FAILED → SENT` 幂等重试，`FinanceLedgerView`）**：
  - 新增 NetSuite 发件箱失败凭证（`CM-2026-8839 · HTTP 503`）的一键幂等重试交互，展示 `idempotency_key` 防重单与 `FAILED → SENT (NS-CM-491820)` 状态闭环（截图 `67`）。
- [x] **R6-5（移动端 P6 · `OF-2026-018` 小时表 `409 Conflict` 裁决清零终态，`mobile-app/src/App.tsx`）**：
  - 完善移动端小时表读数冲突（`409 Conflict`）人工裁决闭环（选择「采纳新读数并附小时表照片」或「保留系统历史读数」），裁决后冲突队列清零并转为 `SUBMITTED`（截图 `68`）。
- [x] **R6-6（UX → DDL 26 项全量反推核验 + 8 张新实机截图目视验收 + 重编 68 图单文件 HTML/PDF 审阅版 + Commit & Push）**：更新用户手册 `02/03/05/06/07/README.md` 与全仓索引，确保 `npm run typecheck && npm test`（全绿）、双端 `build` 通过、`68/68` 零断链，最终干净提交并推送至 `origin/main`。

---

## 9. Round 7 缺陷彻底清零与空杯再走查（已完成 · 68 → 71 张实机截图 · 29 项 UX→DDL 闭环）

在复盘 Round 6 提交（`c7cd2a2`）并遵循 `490e210` 可复现构建规范（`docs/user-manual/dist/` 保持 `.gitignore` 本地生成、通过 `npm run manual:check` / `npm run manual:build` 一键验证与编译）的基础上，分两阶段彻底修补与补盲：

- [x] **R7-A（彻底修补 Round 6 遗留的 3 项真实 UI 与状态机缺陷，并重拍目视验收图 `61`/`62`/`67`/`68`）**：
  1. **`AdjudicationVerdictPanel.tsx` 顶部 `CHK-01/02/04` 假绿勾修复**：移除硬编码绿勾，改为依据当前确定性引擎 `simMode` 实时联动标红（`stock_expired → CHK-01`、`low_ocr_confidence → CHK-02`、`no_maintenance_log → CHK-04`），重拍并目视验收图 `61`、`62`；
  2. **`AppLayout.tsx` 悬浮 `AI 代做助手 · MCP` 遮挡修复**：为桌面主滚动容器增加 `pb-24` 底部留白，消除右下角悬浮按钮遮挡 `erp_sync_outbox` 最末行及操作按钮的问题，重拍并目视验收图 `67`；
  3. **`mobile-app/src/App.tsx` 离线冲突裁决状态机一致性修复**：`handleResolveConflict` 改为校验 `canSyncNow`（`Wi-Fi` 或未开 `仅 Wi-Fi` 的 `LTE`），断网或 `LTE + 仅 Wi-Fi` 下裁决后写入 `status: 'ready'` / `custRequestStatus: 'DRAFT'` 等待联网同步，在线态下即时同步为 `SUBMITTED`；重拍并目视验收 `Wi-Fi` 在线态图 `68`。
- [x] **R7-B（空杯再审计 Schema `v1.1.0` & 确定性引擎，补齐 3 个已实现但 UI 未暴露的规则路径，总计 71 张实机截图）**：
  1. **`high_value_cap`（图 `69`）**：演示 `approval_thresholds.auto_approve_max_amount = $1,500.00 CAD` 阻断自动核准（`$1,867.50 → PENDING_HUMAN_REVIEW / FIRST_LINE_P1`）并同步触发 `rma_required_above_part_cost = $250.00` 强制旧件返厂（`rma_required = true`）；
  2. **`manual_split_alternator`（图 `70`）**：演示 R41 `pass_through_oems[ALTERNATOR · 原厂C]` 的 `MANUAL_SPLIT_CLAIM` 人工拆单路由——外购发电机配件行标为 `PASS_THROUGH`（原厂赔付 `$0`），同时独立核定保留人工费 `$187.50 CAD`；
  3. **`appeal_window_expired`（图 `71`）**：演示 `coverage_clock.appeal_window_days = 15` 逾期拦截——即使首次申诉额度未消耗（`appeal_count = 0`），超过 15 天（`21d > 15d`）仍返回 `eligible = false · APPEAL_WINDOW_EXPIRED`。
- [x] **R7-C（全量验证、71/71 零断链检查、重编本地审阅版 HTML/PDF 与推送）**：`npm run typecheck`、移动端 `typecheck`、`npm test`（28/28 PASS）、`npm run manual:check`（71/71 零断链零孤儿）全部通过，本地重编 71 图离线 HTML 与 A4 PDF 至 `docs/user-manual/dist/`，提交 `7686f3b`。

---

## 10. Round 8 双态闭环终极收口（已完成 · 71 → 75 张实机截图 · 31 项 UX→DDL 闭环）

再次以空杯心态对照全部 15 类角色、双维质保时钟、返利算法与离线/治理双态进行交叉走查，精准补齐 4 处真实功能与双态缺口（总计 **75 张实机截图**、**31 项 UX→DDL 核验**）：

- [x] **R8-1（P1 双维质保时钟「小时表先到过保」分支 · 图 `72`）**：在 `AdjudicationVerdictPanel.tsx` 新增 `hours_expired` 仿真模式（运行小时 `2,140.0h > 2,000h` 而日历 `18.3m ≤ 24.0m` 仍在保），直观演示 `whichever_comes_first = true` 下 `CHK-01` 绿勾 / `CHK-02` 标红并裁决 `AUTO_REJECTED ($0.00)`，与图 `45` 日历超库龄过保构成双维时钟完整双态。
- [x] **R8-2（`/rebates` `INCREMENTAL` 超额累进算法与「达额缺台」`min_units` 门控 · 图 `73`）**：在 `useRebateSimulator.ts` 与 `RebatesQuotaPage.tsx` 新增 `toggle-unit-shortfall-btn`（`INV-2026-1599 (SIM)` 高单价置换 `+$120K / -5 台` → 净额 `$1,540,000 ≥ $1,500,000` 但仅 `18 < 20 台`），配合 `INCREMENTAL` 切换唤醒 `nextTierUnitsDelta = 2`（`金额已达标，仍需补齐 2 台整机解锁下一档`），锁定第 2 档 `4.0%`（应计 `$46,600.00 CAD`）。
- [x] **R8-3（移动端 P6 离线态下 `409 Conflict` 裁决暂存 `DRAFT` · 图 `74`）**：实机验证断网（`离线`）状态下裁决 `OF-2026-018` 小时表冲突后，冲突计数归零（`冲突 0`）且单据保持 `DRAFT / 就绪待传`（`已裁决·待联网上传`），与图 `68`（`Wi-Fi · SUBMITTED`）构成严格一致的离线/在线双态闭环。
- [x] **R8-4（OPS 平台运维默认零业务数据权限基线态 · 图 `75`）**：实机留档 `/role/platform-ops` 未开启 `TICKET-2026-0412` 时的默认零权限基线（`默认零业务数据权限`、`临时工单提权会话 = 0`），与图 `35`（30 分钟限时只读提权态）构成完整治理双态。
- [x] **R8-5（全量验收与 75 图审阅版重编）**：`npm run typecheck`、移动端 `typecheck`、`npm test`（28/28 PASS）、`npm run manual:check`（75/75 零断链零孤儿）全部通过，本地重编 75 图单文件离线 HTML 与 A4 PDF 至 `docs/user-manual/dist/`，提交 `c4650fc`。

---

## 11. Round 9 全路由 17/17 与三态/双态交互闭环收口（已完成 · 75 → 80 张实机截图 · 33 项 UX→DDL 闭环）

以空杯心态对 `src/App.tsx` 全部 17 条桌面路由、`RoleWorkspaces.tsx` 与 `AgentAssistDrawer.tsx` 的每一处交互分支逐一核对，精准补齐最后 5 处已实现但尚未留图的关键路径（总计 **80 张实机截图**、**桌面端 17/17 路由 100% 覆盖**、**33 项 UX→DDL 核验**）：

- [x] **R9-1（P2 宽限期 `Buy-up` 差额保底维持 `EXCLUSIVE` Happy Path · 图 `76`）**：在 `/role/channel` 触发 30 天宽限期后点击 `Buy-up 差额保底`，展示绿色 `BUY-UP COMMITTED · 协议维持 EXCLUSIVE`（`$560,000.00 CAD` 差额补足、`allow_buy_up=true`、`buy_up_penalty_pct=100%`、保留年度返利资格），与图 `05`（`CURE_NOTICE_SENT`）和图 `65`（`NON_EXCLUSIVE` 降级）构成完整 3 态闭环。
- [x] **R9-2（P4 BOM 候选收件箱驳回 `REJECTED` Exception Path · 图 `77`）**：在 `/role/engineering` 点击「驳回」`LH-750K → IGN-MOD-750` 候选条目，徽章切换为红色 `已驳回候选` 且 `LH-750K` 严格维持 `L0`（0 条边），与图 `32`（批准晋级 `L2`）构成完整双态闭环。
- [x] **R9-3（桌面端 P6 `/role/field-mobile` 移动离线仿真桥接页 · 图 `78`）**：补齐桌面端 17 条路由中最后 1 条无截图路由，展示极寒 `-28°C` 离线采证仿真框、`商业价格已屏蔽 · 离线优先` 与独立移动端 `mobile-app/` 能力映射，达成 **17/17（100%）桌面路由覆盖**。
- [x] **R9-4（全局 `AgentAssistDrawer` 正向路径 `DRAFT_PREPARED` · 图 `79`）**：点击「1. 正常代做：生成协议修订 DRAFT（带 PDF 溯源）」展示 `fieldtwin_prepare_agreement_draft_diff` 生成 `v2`（§6.2 第 14 页逐字引文、98.5% 置信度、锁定 `DRAFT` 需人工签批），与图 `04`（越权直激拦截）和图 `44`（`412 STALE_ROW_VERSION`）构成完整 3 态闭环。
- [x] **R9-5（AGT 条款溯源核验通过 `VERIFIED` Happy Path · 图 `80`）**：在 `/role/system-agent` 点击「核验通过 (`VERIFIED`)」，徽章跃迁为绿色 `VERIFIED · READY → ACTIVE` 并写入 `reviewed_by_user_login_id` 与 `reviewed_at`，与图 `15`（`PENDING_REVIEW`）和图 `50`（`HUMAN_OVERRIDDEN`）构成完整 3 态 HITL 闭环。
- [x] **R9-6（全量验收、80 图审阅版重编与远程推送）**：`npm run typecheck`、移动端 `typecheck`、`npm test`（28/28 PASS）、`npm run manual:check`（80/80 零断链零孤儿）全绿，本地重编 80 图单文件离线 HTML 与 A4 PDF 至 `docs/user-manual/dist/`，提交 `cf18641` 并推送至 `origin/main`。

---

## 12. Round 10 全交互控件 100% 穷尽收口（已完成 · 80 → 85 张实机截图 · 35 项 UX→DDL 闭环）

以空杯心态对 `src/components/layout/AgentAssistDrawer.tsx`、`src/pages/RoleWorkspaces.tsx`、`src/pages/RebatesQuotaPage.tsx` 及 `mobile-app/src/App.tsx` 的全部 `data-testid` 与 `useState` 逐一交叉审计，收口最后 5 处已实现但尚未留图的交互动作（总计 **85 张实机截图**、**35 项 UX→DDL 核验**）：

- [x] **R10-1（全局 `AgentAssistDrawer` 第 3 项铁律：`EXCEPTION_POLICY_DENIED` · 图 `81`）**：点击「3. 例外边界：极寒工时申请 `+1.2h > +0.8h` 上限」，`fieldtwin_adjudicate_warranty_claim` 拒绝覆写（`override_delta=$0`）并强制降级至 `PENDING_HUMAN_REVIEW`。
- [x] **R10-2（全局 `AgentAssistDrawer` 第 4 项铁律：`APPEAL_POLICY_REJECTED` · 图 `82`）**：点击「4. 申诉拦截：对已申诉单据发起二次申诉 (1/1)」，`fieldtwin_prepare_claim_appeal_packet` 拦截 `MAX_APPEAL_COUNT_EXCEEDED`，至此 **AI 代做抽屉 5/5 项铁律动作 100% 全覆盖**。
- [x] **R10-3（P9 租户 IT 治理连接器健康探活 Happy Path · 图 `83`）**：在 `/role/it-admin` 点击「探活连接器」返回 `已探活 · 142ms`，展示 `NetSuite ERP` / `Azure Entra SSO` 健康连通与 `81/81 FORCE RLS` 基线，与图 `14` 外协熔断态形成完整双态。
- [x] **R10-4（`/rebates` 实时 Schema `v1.1.0` 可执行规则 JSON 审计面板 · 图 `84`）**：点击「可执行规则 JSON」展开带 `source_document_sha256` 指纹的 Schema `v1.1.0` 完整规则 JSON 与 `AgreementProductAppl`（`G100-T4F` / `BF-4LTHB7P` / `DEMO_UNIT`）SKU 净价资格卡片。
- [x] **R10-5（P8 脱敏证据 ZIP 一键导出 · 图 `85`）**：在 `/role/oem-subrogation` 点击「导出脱敏证据 ZIP」切换为绿色 `已导出证据 ZIP`，补齐 P8 `EXPORT_ZIP` / `RECOVERY_APPROVED` / `DISPUTED_REQUEST_CORE` 3 动作全态闭环。
- [x] **R10-6（全量验收、85 图审阅版重编与远程推送）**：`npm run typecheck`、移动端 `typecheck`、`npm test`（28/28 PASS）、`npm run manual:check`（85/85 零断链零孤儿）全绿，本地重编 85 图单文件离线 HTML 与 A4 PDF 至 `docs/user-manual/dist/`，提交 `c0b51a2`。
- [x] **R10-7（HTML & PDF 文首两级可点击目录与 PDF 书签大纲升级）**：升级 `scripts/build-user-manual.py` 与 `scripts/manual-review.css`，为全册 9 章与全部 `h2` 二级小节生成确定性 ASCII 锚点 ID，在封面后插入 **HTML 与 PDF 双端可见的两级可点击目录（`#doc-toc`，徽章对齐 `总览 / 00–07`）**，各章顶部增加「`↑ 返回目录`」跳转徽章，侧边栏升级为两级章节/小节导航，并开启 Chromium `outline=True / generateDocumentOutline=true` 原生 PDF 书签大纲与可点击内链自动校验（提交 `8b08d4a`、`69349f6`）。
- [x] **R10-8（移动端双语 `EN` 与新建离线草稿 `OF-2026-023` 入队终极补齐 · `85 → 87` 张实机截图）**：补齐移动端 `EN` 双语实机验证（图 `86`，与桌面端图 `60` 构成双端完整双语验证）及移动端「采集 → 随车领料 `ItemIssuance` + 极寒覆写 → 保存至离线队列（`OF-2026-023`，待同步 `3 → 4`）」端到端入队闭环（图 `87`），`npm run manual:check` 87/87 零断链零孤儿。

### 第 11 轮空杯终极全分支闭环与可重复构建技能升级（R11：`87 → 92` 图 + SKILL 同步）
- [x] **R11-1 · 全状态去重与 5 个高价值缺失分支补录（`88`–`92`）**：逐视图反查全部 `React.useState` 分支并肉眼比对历史截图，剔除重复态、将第 `14` 张 P9 熔断图升级为无裁切全页视图，同时补录 5 张零重复实机状态图——P8 原厂B 真实争议退回旧件态（`88`，`DISPUTED_REQUEST_CORE`，修正原图 33 实为 `AWAITING_RECOVERY` 基线的图注偏差）、P5 点击登记 RMA 发运后进入 `RETURN_IN_TRANSIT · UPS 1Z999AA101` 态（`89`）、P5 经销商协作视角联查 `/warranty`（`90`，与 P1/P11 构成同一工作台三重权限对比）、移动端 P11 实验室挂起复检 `INSPECTION_ON_HOLD`（`91`）及移动端 P6 外协技师「设备台账」单机隔离视图（`92`，仅 1 台已派工设备 `PH-G100-2024-88412`）；同步修正第 5 章 `/role/end-user` → `/role/end-user-qr` 路由拼写偏差。
- [x] **R11-2 · 可重复手册构建技能升级（`.agents/skills/build-user-manual/SKILL.md`）**：同步更新仓库内置 `build-user-manual` SKILL，完整固化文首两栏可点击目录（`#doc-toc`）、章节 `↑ 返回目录`、原生 PDF 书签大纲（`outline=True`）、6 项自动门禁校验以及 Playwright 无头浏览器双端截图采集标准。

### 第 12 轮跨角色视图补齐、四态枚举闭环与 35/35 可执行 DDL（R12：`92 → 97` 图）
- [x] **R12-1 · 补齐 `/warranty`（P10）与 `/rebates`（P7/P12/P3）跨角色权限横幅**：在 `WarrantyWorkbenchPage.tsx` 为 P10 质保总监新增二线四眼复核绿色横幅（`second_approved_by_user_login_id ≠ P1`），在 `RebatesQuotaPage.tsx` 为 P7/P12 经销商与 P3 财务新增 `DEALER RLS · READ-ONLY` / `FINANCE AUDIT` 角色隔离横幅，并补录 `93`（P10 `/warranty`）与 `94`（P7 `/rebates`）实机截图。
- [x] **R12-2 · 补齐最后 3 个状态枚举分支（`95`–`97`）**：补录 P10 四眼队列初始待审态（`95`，完成 `PENDING / APPROVED / REJECTED_NEEDS_EVIDENCE` 3/3 闭环）、桌面端 EU 交付前待签收 PDI 启保态（`96`）与移动端 P11 `NO_FAULT_FOUND` 无故障扣回态（`97`，完成移动端 RMA 4/4 枚举全闭环）。
- [x] **R12-3 · 35/35 可执行 DDL 全闭环**：新增独立平台控制面脚本 `docs/architecture/04b-platform-control-plane-ddl-phase2.sql`（`platform_support_elevations` + 30 分钟硬约束 + `guard_platform_support_elevation_mutation()` 不可变守卫），在不污染 81 张租户 `FORCE RLS` 表的前提下实现 UX→DDL 35/35 项全数可执行落地。

### 第 13 轮最终交互分支收口与移动端搜索 UX 修复（R13：`97 → 100` 图满分里程碑）
- [x] **R13-1 · 移动端设备池搜索内联清除按钮修复（`mobile-app/src/App.tsx`）**：走查发现移动端搜索框在有匹配结果时缺少内联一键清除按钮（原仅在 0 结果时显示），已补充输入非空即显的「清除」按钮并通过移动端 `tsc --noEmit` 与生产构建。
- [x] **R13-2 · 补齐最后 3 个未截屏交互分支达成 100 张零重复实机图（`98`–`100`）**：补录 P2 协议 `PROVENANCE_VERIFIED` 溯源已核验解锁激活中间闸门态（`98`，达成 `DRAFT / PROVENANCE_VERIFIED / ACTIVE` 3/3 闭环）、P4 切换 `G100-T4F` 柴油发电机 3D BOM 与 4 条时态 `ProductAssoc` 边（`99`）以及移动端 P6 设备池 `LH-750K` 实时搜索过滤与内联清除按钮态（`100`）。

### 第 14 轮薄弱角色深度补强与 Phase-2 双护栏实机闭环（R14：`100 → 108` 图 · `38/38` UX→DDL 闭环）
- [x] **R14-1 · 六大薄弱角色工作台交互深度补强（`src/pages/RoleWorkspaces.tsx`）**：逐一审计全部 14 个角色工作台的 `useState` 交互密度，针对偏薄弱的 6 个角色页面补齐真实业务与异常路径模拟：
  - **P7 (`DealerExecView`)**：新增「独家代理保级与 30 天整改风险 / P12 `$75K` 备件库存联动 / 未核销贷项与借项单净额」三栏高管风控联动条（动态绑定 `$1.80M` 年度配额与 `+12.3% BUFFER`）；
  - **P9 (`ItAdminConsoleView`)**：新增「运行跨租户 RLS 隔离探针」交互自检面板，实时演示 `SET LOCAL app.current_tenant_id` 跨租户与跨经销商返回 `0 rows leaked` 及 `HTTP 412 Precondition Failed` 乐观锁拦截；
  - **P10 (`WarrantyDirectorView`)**：新增 `chk_override_four_eyes` 自批硬拦截测试（`P1 == P1 → SQLSTATE 23514 / HTTP 409`）及 `APPEAL-2026-0042 (#WC-2026-0874)` 重大争议申诉仲裁卡片（改判特批 / 维持原驳回）；
  - **P12 (`DealerFinancePartsView`)**：将静态标签升级为可交互的仓车调拨单（`XFER-2026-0912 · inventory_transfers · row_version v1→v2`）与周期盘点差异登记（`PI-2026-Q4-PH01 → inventory_item_variances` 盘亏 `-1` 触发 `CMP-CTRL-IG200 BELOW MIN (5 < 6)`）；
  - **EU (`EndUserQrView`)**：新增三场景切换器（`在保常规设备` / `超保 + 逾期保养 → 付费报价 #SQ-2026-4108` / `大客户直采 HOUSE_ACCOUNT_CARVEOUT → 直派 OEM 总部 #WO-OEM-2026-308`），全场景严守 `NO PRICING`；
  - **OPS (`PlatformOpsView`)**：新增 Phase-2 控制面双重数据库硬护栏演练——超 30m 提权拦截（`chk_elevation_max_30m · SQLSTATE 23514`）与只读会话越权写入拦截（`guard_platform_support_elevation_mutation() · HTTP 403`），并同步渲染底部 `platform_support_elevations` 只追加审计流水表。
- [x] **R14-2 · 8 张零重复新状态实机截图（`101`–`108`）与 `38/38` UX→DDL 闭环**：全量嵌入第 03/05/06/07 章并通过逐图视觉验收、0 断链/0 孤立校验及离线单文件 HTML/PDF 重新编译。

### 第 15 轮全量 82 表映射、数据库核心触发器/排他约束实机演练与移动端 EU 齐平（R15：`108 → 114` 图 · `41/41` 追踪 · `82/82` 全表映射）
- [x] **R15-1 · 四大核心数据库约束/触发器实机演练（`src/pages/RoleWorkspaces.tsx`）**：
  - **P2 (`ChannelManagerView`)**：新增 `EXCLUDE USING gist` 独家区域/有效期重叠冲突拦截（`SQLSTATE 23P01 · agreements × agreement_geographical_appls`，保护 经销商A `CA-AB` 独家权益）；
  - **P3 (`FinanceLedgerView`)**：新增已过账历史账本防篡改拦截（`prevent_ledger_mutation() · SQLSTATE P0001`）及按 Append-Only 会计规范实时追加红冲调账凭证（`REV-2026-4418` + `CM-2026-4418-R1`）；
  - **P4 (`EngineeringBomView`)**：新增工程变更通知 ECN 时态 BOM 切版（`ECN-2026-1231 · product_assocs.from_date / thru_date` 归档旧边 `ST-4420-12V` 并启用 `ST-4420-12V-REV2`、`SRT 2.0h → 1.5h`，历史理赔零破坏）；
  - **P5 (`DealerServiceView`)**：新增门户内发起 15 天首次申诉（`#WC-2026-0874 · REJECTED → APPEALED`）与越权修改核定金额触发器拦截（`guard_warranty_claim_dealer_mutation() · HTTP 403`）。
- [x] **R15-2 · 移动端 EU 三场景与桌面端 100% 齐平（`mobile-app/src/App.tsx`）**：为移动端 `EU 扫码` H5 补齐「在保常规 / 超保付费 / 大客户直服」三场景切换器，严守 `NO PRICING` 隔离。
- [x] **R15-3 · 全量 82/82 张核心表 + Phase-2 表级可追溯总览（第 07 章 §7.2）与 6 张新实机截图（`109`–`114`）**：补齐全部 82 张 DDL 表的领域映射矩阵，6 张新图经逐图视觉验收后嵌入手册并重新编译单文件 HTML/PDF 审阅版。

### 第 16 轮双端最终交互入口与高频现场态收口（R16：`114 → 119` 图 · 零重复全穷尽）
- [x] **R16-1 · 5 张双端高频交互态最终收口（`115`–`119`，主动剔除与 `47` 重复的全屏 3D 截图）**：补齐桌面端三层 15 类主体切换器展开态（`115`，第 01 章）、P5 门户内合法发起 15 天首次申诉 `APPEALED (1/1)` 正向路径（`116`，第 05 章）、移动端 P6 极寒 `-26°C` 语音听写 + 追加多图 + 服务车备件领用 `ItemIssuance` 采证态（`117`，第 05 章）、移动端 P6 3D 爆炸图 `100%` 展开与 原厂D 控制柜热点选件态（`118`，第 05 章），以及移动端 EU 免登录 H5 超保设备自动生成付费维保报价 `#SQ-2026-4108` 态（`119`，第 05 章）。
- [x] **R16-2 · 全册 119/119 零重复验收与单文件 HTML/PDF 重新编译**：确认 `npm run manual:check` 0 断链 / 0 孤立、119/119 SHA256 唯一、双端端口释放并推送 `origin/main`。

### 第 17 轮空杯深度异常路径、防舞弊与 ERP 死信闭环（R17：`119 → 124` 图 · `46/46` UX→DDL 闭环）
- [x] **R17-1 · 5 处双端深度异常路径代码增强与逐图视觉验收（`120`–`124`）**：补齐桌面端 P8 原厂B 70%/30% 部分追偿折让分摊与 `communication_events` 协商拆分（`120`，第 06 章）、AGT 只读 MCP 沙箱 403 越权写库硬拦截与 `agent_runs` 实时审计行（`121`，第 06 章）、P3 `erp_sync_outbox` 死信队列复用原幂等键重推至 `RECONCILED (0 DUPLICATE POSTINGS)`（`122`，第 06 章）、P11 30 天超期未寄回与 `shipment_receipts` 收货破损差异自动追缴且严格 `NO PRICING`（`123`，第 06 章），以及移动端 P11 仓库扫码验真第 5 态 `SN_MISMATCH` 序列号调包反舞弊拦截（`124`，第 05 章）。
- [x] **R17-2 · 双端回归验证与全册 124/124 重编推送**：桌面端与移动端 `tsc --noEmit` 0 错误、`npm test` 28/28 PASS、第 07 章 UX→DDL 追踪矩阵升级至 **46/46 项**，`npm run manual:check` 124/124 零断链零孤立、124/124 SHA256 零重复，重编单文件 HTML/PDF 审阅版并推送 `origin/main`。

### 第 18 轮空杯核心 DDL 业务表全交互化闭环（R18：`124 → 129` 图 · `51/51` UX→DDL 闭环）
- [x] **R18-1 · 补齐 5 张尚无交互 UI 的核心 DDL 业务表并逐图视觉验收（`125`–`129`）**：P4 批次质量召回通告 `FSB-2026-014`（`lots × fixed_assets`，14 台受影响含 3 台超保豁免，`125`，第 04 章）、P5 二手转售过户终止质保 `WARRANTY_VOID_RESALE`（`fixed_asset_registrations × party_fixed_asset_assignments`，`126`，第 05 章）、P2 经销商 WCB/COR 资质过期合规冻结 `COMPLIANCE_HOLD`（`party_identifications`，`127`，第 02 章）、P3 月末多单轧差批量结算与无跳号序列锁 `BAT-2026-12-0041`（`document_number_generators`，`128`，第 06 章），以及移动端 P6 跨区井场 GPS 电子围栏偏离 `518 km` 拦截（`fixed_asset_geo_points × agreement_geographical_appls`，`129`，第 05 章）。
- [x] **R18-2 · 全册 129/129 零重复验收与单文件 HTML/PDF 重新编译**：双端 `tsc --noEmit` 0 错误、`npm test` 28/28 PASS、第 07 章升级至 **51/51 项**，`npm run manual:check` 129/129 零断链零孤立、129/129 SHA256 零重复，重编审阅版并推送 `origin/main`。

### 第 19 轮空杯部分核准、IoT 遥测防倒拨、自动补货与实干工时闭环（R19：`129 → 133` 图 · `55/55` UX→DDL 闭环）
- [x] **R19-1 · 4 处双端最终业务闭环代码增强与逐图视觉验收（`130`–`133`）**：P1 `/warranty` 混合行项部分核准 `PARTIALLY_APPROVED`（`ST-4420-12V` 核准 + `FLT-G100-PM500` 易损件拒赔，`130`，第 03 章）、P9 Phase-2 IoT CAN-Bus 遥测小时表拦截人工低读数倒拨 `METER_ROLLBACK_BLOCKED`（`131`，第 06 章）、P12 安全库存 Min-Max 自动补货采购单 `PO-REPL-2026-0412`（`132`，第 05 章），以及移动端 P6 `time_entries` 实干工时打卡与 SRT 超时拆解（`133`，第 05 章）。
- [x] **R19-2 · 全册 133/133 零重复验收与单文件 HTML/PDF 重新编译**：双端 `tsc --noEmit` 0 错误、`npm test` 28/28 PASS、第 07 章升级至 **55/55 项**，`npm run manual:check` 133/133 零断链零孤立、133/133 SHA256 零重复，重编审阅版并推送 `origin/main`。

### 第 20 轮空杯收官闭环：PG BYTEA 50 MiB 上限、P10→P4 召回联动、首页 3D 语义绑定与 32/32 单测（R20：`133 → 137` 图 · `58/58` UX→DDL · `32/32` 单测）
- [x] **R20-1 · 4 处收官闭环与逐图视觉验收（`134`–`137`）**：P5 上传 `68.4 MiB` 4K 视频触发 PostgreSQL `data_resource_blobs` `50 MiB` 单对象硬上限拦截（`HTTP 413 PAYLOAD_TOO_LARGE` + `KEYFRAME_EXTRACT + SHA256_DEDUP`，`134`，第 05 章）、P10 监控 `LOT-KB-2026-Q3-088` 90 天故障率突增（`14.2% > 5.0%`）一键升级推送 P4 发起批次召回 `FSB-2026-014`（`135`，第 03 章）、首页 `/` Three.js 3D 热点 `#04` 与底部 `SemanticBindingRail` 层切换交互实拍（`136`，第 01 章），以及移动端 P6 Wi-Fi 同步与冲突裁决后的 `0 待同步 · 全部已同步` 清零终态（`137`，第 05 章）。
- [x] **R20-2 · 确定性规则引擎单元测试扩充（`28 → 32 PASS`）与全册 137/137 重编推送**：双端 `tsc --noEmit` 0 错误、`npm test` **32/32 PASS**、第 07 章升级至 **58/58 项**，`npm run manual:check` 137/137 零断链零孤立、137/137 SHA256 零重复，重编离线单文件 HTML 与 A4 PDF 审阅版并推送 `origin/main`（`7a17c74`）。

### 第 21 轮空杯深水区 5 项真实缺口收口与目录索引校准（R21：`137 → 142` 图 · `62/62` UX→DDL · `32/32` 单测）
- [x] **R21-1 · 4 处高价值业务/DDL 交互补齐 + 1 处架构 X-Ray 实拍（`138`–`142`）**：P3 跨境 `USD → CAD` 汇兑结算与 `FX_REALIZED_VARIANCE`（`uom_conversions_dated`，`138`，第 06 章）、P4 供应商交叉料号与 `PREVENTIVE_500H` 强制保养模板（`supplier_products × good_identifications × product_maints`，严守 `NO PRICING`，`139`，第 04 章）、P10 过保 50/50 商业善意分摊特批（`POLICY_GOODWILL_50_50` 对比阻断 `EX_AGENT_INVENTED_GOODWILL`，`140`，第 03 章）、移动端 P6 离线 500h 定期保养打卡（`fixed_asset_maints · PM_500H_COMPLIANT`，严守 `NO PRICING`，`141`，第 05 章），以及首页 `/` `</> 架构透视` X-Ray 底层 Schema 映射模式（`142`，第 01 章）。
- [x] **R21-2 · 修复 `docs/user-manual/README.md` 章节截图导航表漂移并完成 142/142 重编推送**：将 01–06 章全部 142 张截图编号精确对齐至 `README.md` 章节导航表，双端 `tsc` 与 Vite 生产构建 0 错误、`npm test` **32/32 PASS**、`npm run manual:check` 142/142 零断链零孤立与 SHA256 142/142 唯一，重新编译离线 HTML & A4 PDF 审阅版并推送 `origin/main`（`26f66a2`）。

### 第 22 轮空杯 DDL 深度补齐与移动/财务交接闭环（R22：`142 → 147` 图 · `66/66` UX→DDL · `32/32` 单测）
- [x] **R22-1 · 4 处高价值 DDL 交互补齐 + 1 处跨角色财务返利审计实拍（`143`–`147`）**：P3 财务经理 `/rebates` `FINANCE AUDIT` 返利预提审计视图（`143`，第 02 章）、P2 复用标准质保政策模板 `TPL-OILFIELD-ARCTIC-24M-2000H` 并原子绑定 `FY27 annual_quotas`（`144`，第 02 章）、P11 双向 RMA 三段物理物流路由追踪 `return_headers × shipment_items × shipment_route_segments × shipment_statuses`（严守 `NO PRICING`，`145`，第 06 章）、P9 单租户组织仓网与外协最小权限映射拓扑 `party_relationships × facility_assocs × facility_locations × user_logins × work_effort_party_assignments`（严守 `NO PRICING`，`146`，第 06 章），以及移动端 EU 现场扫码签署 PDI 交付启保回执 `PDI_INSPECTION → work_effort_statuses: WE_COMPLETED`（严守 `NO PRICING`，`147`，第 05 章）。
- [x] **R22-2 · 全册 147/147 零重复验收与单文件 HTML/PDF 重新编译推送**：双端 `tsc` 与 Vite 生产构建 0 错误、`npm test` **32/32 PASS**、第 07 章升级至 **66/66 项**、`npm run manual:check` 147/147 零断链零孤立与 SHA256 147/147 唯一，重新编译离线单文件 HTML 与 A4 PDF 审阅版并推送 `origin/main`（`816015f` / `a73062d`）。

### 第 23 轮空杯规则引擎 14/14 终极补盲与核心 DDL/布局打磨（R23：`147 → 152` 图 · `71/71` UX→DDL · `32/32` 单测）
- [x] **R23-1 · 5 处规则引擎/DDL 深度交互补齐 + `PageHeader` 宽按钮栏横向溢出修复（`148`–`152`）**：P1 `/warranty` 补齐最后一个未暴露的确定性规则分支 `missing_srt`（`FALLBACK_MISSING_SRT_REVIEW` / `APPLY_DEFAULT_CAP_THEN_REVIEW` 2.0h 兜底 `$550.00 CAD`，实现规则引擎 **14/14** 全覆盖，`148`，第 03 章）、P4 油田选装特征矩阵 `product_features × product_feature_appls × product_category_members`（严守 `NO PRICING`，`149`，第 04 章）、P12 `inventory_item_details` 只追加库存变动审计明细账（`prevent_ledger_mutation()`，`150`，第 05 章）、P5 重复索赔幂等防重 `HTTP 409 IDEMPOTENT_DUPLICATE_BLOCKED` 与 `cust_request_parties` 五方干系人链路（同步修复 `PageHeader` `shrink-0 → min-w-0 max-w-full` 消除宽操作条在 `1440px` 下的横向溢出裁切，`151`，第 05 章），以及移动端 P6 更换损坏小时表累计延续校准 `fixed_asset_meters · METER_REPLACED`（`1,420.0 + 380.0 = 1,800.0 HRS`、`NO_ROLLBACK_FALSE_POSITIVE`，严守 `NO PRICING`，`152`，第 05 章）。
- [x] **R23-2 · 全册 152/152 零重复验收与单文件 HTML/PDF 重新编译推送**：双端 `tsc` 与 Vite 生产构建 0 错误、`npm test` **32/32 PASS**、第 07 章升级至 **71/71 项**、`npm run manual:check` 152/152 零断链零孤立与 SHA256 152/152 唯一，重新编译离线单文件 HTML 与 A4 PDF 审阅版并推送 `origin/main`（`9b3cb05`）。

### 第 24 轮空杯最终 7 张核心 DDL 交互补盲与 P7 双边续签闭环（R24：`152 → 157` 图 · `76/76` UX→DDL · `32/32` 单测）
- [x] **R24-1 · 5 处覆盖 7 张非交互 DDL 表的深度业务闭环与逐图视觉验收（`153`–`157`）**：P2 时态价目表与多层级价格隔离 `product_prices`（`LIST_PRICE` / `DEALER_NET` / `WARRANTY_REIMB_RATE +15%` / `OEM_INTERNAL_COST [RLS_OEM_ONLY]`，`153`，第 02 章）、P4 产品技术资料三级可见范围治理 `product_contents × data_resources.visibility_scope`（`PUBLIC_QR` / `DEALER_PORTAL` / `OEM_INTERNAL`，严守 `NO PRICING`，`154`，第 04 章）、P7 经销商总经理 FY27 续签协议审阅与双边会签 `AGR-CA-2027-PH01 DRAFT → DEALER_COUNTERSIGNED / AMENDMENT_REQUESTED`（强化原最薄弱的高管工作台，`155`，第 05 章）、P9 单租户仓库通讯地址与场站值守干系人目录 `contact_mechs × party_contact_mechs × facility_contact_mechs × facility_parties`（严守 `NO PRICING`，`156`，第 06 章），以及移动端 P6 随车备件领用 `item_issuances ATP=0 (INSUFFICIENT_TRUCK_STOCK_BLOCKED)` 硬拦截与邻近服务车应急调拨 `XFER-EMG-2026-0915 (inventory_transfers · QUEUED_OFFLINE)`（严守 `NO PRICING`，`157`，第 05 章）。
- [x] **R24-2 · 全册 157/157 零重复验收与单文件 HTML/PDF 重新编译推送**：双端 `tsc` 与 Vite 生产构建 0 错误、`npm test` **32/32 PASS**、第 07 章升级至 **76/76 项**、`npm run manual:check` 157/157 零断链零孤立与 SHA256 157/157 唯一，重新编译离线单文件 HTML 与 A4 PDF 审阅版并推送 `origin/main`。

### 第 25 轮空杯深挖：双端 i18n 零残留、4 大经销异常闭环与零后门 UX E2E 全覆盖（R25：`157 → 162` 图 · `81/81` UX→DDL · `16/16` UX E2E · `32/32` 单测）
- [x] **R25-1 · 双端 i18n 与移动端角色专属页头彻底修复**：修复 `mobile-app/src/App.tsx` 页头 `<h1>` 忽略 `mobileRole` 的缺陷（`eu_qr` → `EU 免登录扫码` / `End-User QR Portal`，`p11_rma` → `移动 RMA 验真` / `Mobile RMA Inspection`），并清除移动端 6 处、桌面端 `RoleWorkspaces.tsx` / `RebatesQuotaPage.tsx` / `SidebarRail.tsx` 共 12+ 处英文模式硬编码中文残留，经 22 组双端英文运行时扫描确认 `0 中文字符残留`。
- [x] **R25-2 · 4 项高价值油田经销异常路径闭环（`158`–`162`）**：
  - **P2 经销商解约与孤儿在管设备池无中断交接（`158`）**：`agreements.status = TERMINATED` → 选择继任托管方（`经销商C Fleet Services` / `OEM Direct Warranty Desk`）无缝转交 14 台在保设备与未结理赔/RMA，`0 warranty blackout`；
  - **P3 60 天+ 逾期 AR 信用冻结与只追加返利抵应收（`159`）**：`AR_CREDIT_HOLD` 冻结整机发货但保留安全质保，追加 `OFFSET-2026-1201 (REBATE_OFFSET_AGAINST_AR -$18,500)` 将逾期 AR `$48,200 → $29,700`，历史行不可变；
  - **P12 借项单对账争议申诉（`160`）**：`DM-2026-0087 → DISP-2026-0087 · DISPUTED (Routed to P3/P10 Arbitration)`，原过账借项单行保持不可变；
  - **P8 追偿 50%/50% 反报价与实验室复检协商（`161`）**：追加 `communication_events (COMM-2026-0920)` 并明确 `PRICING REDACTED · SUBROGATION_SPLIT_BASIS_ONLY` 脱敏边界；
  - **移动端 P11 英文专属页头与零中文残留实拍（`162`）**。
- [x] **R25-3 · 卫生清理与 UX E2E 深度扩容（`npm run test:ux-e2e` 16/16 PASS）**：移除废弃未跟踪脚本 `scripts/ux-e2e-acceptance.py`，关闭 `docs/缺口清单.md` P1 浏览器自动化条目，并扩展 `scripts/ux-e2e-acceptance.mjs` 覆盖 Round 25 全部 4 条桌面异常流、双端 EN 零中文断言，以及移动端 L0 直报入队、L2 2D BOM 降级、3D 爆炸滑块/热点、外协单机台账隔离与 EU 三场景，全量 **16/16 PASS**、`0 console.error`、`0 pageerror`、`0px` 溢出，重编 162 图离线 HTML & A4 PDF 审阅版并推送 `origin/main`（`079c3f0`）。

### 第 26 轮空杯收官：外协派工/移交全链路、不可抗力豁免、多理赔 SLA 批核与 P6 桌面同步监控（R26：`162 → 167` 图 · `86/86` UX→DDL · `16/16` UX E2E · `32/32` 单测）
- [x] **R26-1 · 5 项高价值业务闭环与薄弱页升级（`163`–`167`）**：
  - **P2 区域不可抗力与极寒野火批量豁免（`163`）**：`FM-2026-AB-COLD` 对 `CA-AB` 全区将索赔与 RMA 窗口 `30d → 60d`、暂停宽限期罚则（`cure_period_penalty: PAUSED`），Append-Only 写入 `agreement_terms`；
  - **P1 `/warranty` 多理赔 SLA 工作队列与低风险批量核准（`164`）**：支持 3 笔工单实时切换（含 `SLA_48H_BREACH_WARNING`）与低风险单据 `#WC-2026-0920` 一键批量自动核准（`BATCH_SETTLED`）；
  - **P5 外协技师单机派工与 48h TTL 作用域授权/一键撤销（`165`）**：补齐外协生命周期上游派工授权（`sub_tech_09 · PH-G100-2024-88412 · warehouse_draw=FORBIDDEN · ASSIGNED_SCOPED / REVOKED`）；
  - **桌面端 P6 `/role/field-mobile` 升级为交互式「现场外勤离线同步监控 + 4 角色交接矩阵」（`166`）**：彻底消除原 2-toggle 静态薄弱页，支持 `409` 冲突裁决预览与 `0 待同步` 队列清零，全程严守 `NO PRICING`；
  - **移动端 P6 外协单机工单生命周期闭环（`167`）**：补齐 `PRTYASGN_ACCEPTED → ON_SITE → SUBCONTRACTOR_HANDOVER_READY` 到场签到与完工移交签收，标示 `禁止中心仓领料 · 无价格权限`。
- [x] **R26-2 · 全量零后门 UX E2E 扩展验证、167/167 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs`（D03/D05/D08/D09/M04）并实跑 **16/16 PASS**（`0 console.error`、`0 pageerror`、`0px` 溢出），双端 `tsc --noEmit && npm run build` 0 错误、`npm test` **32/32 PASS**、`npm run manual:check` 167/167 零断链零孤立与 SHA256 唯一，重编离线 HTML & A4 PDF 审阅版并推送 `origin/main`。

### 第 27 轮空杯深度补盲：召回签收、舞弊合规冻结、码头危废隔离、旧件押金与移动 EU 离线兜底 + 全角色 E2E 加深（R27：`167 → 172` 图 · `91/91` UX→DDL · `16/16` UX E2E · `32/32` 单测）
- [x] **R27-1 · 5 项高价值业务闭环与双端薄弱分支补齐（`168`–`172`）**：
  - **P7 经销商总经理签收 OEM 批次召回通告 `FSB-2026-014` 与在管设备池整改排期（`168`）**：闭环 `P10 → P4 → P7` 跨组织召回链路，核对 14 台受影响机组（含 3 台超保豁免 `recall_bypass_warranty_expiry=true`）并签收落盘 `ACKNOWLEDGED_SCHEDULED`；
  - **P10 质保总监经销商异常理赔舞弊稽查与合规冻结（`169`）**：开启 `AUDIT-2026-0419` 稽查专案并一键触发/解除 `COMPLIANCE_HOLD`（暂停自动贷项放款、强制四眼稽查）；
  - **P11 桌面端收货码头序列号不符拦截与危废/油污隔离仓 `BIN-HAZ-04`（`170`）**：对齐移动端 P11 防调包能力，支持 `SN_MISMATCH_BLOCKED` 与 `HAZMAT_QUARANTINE (QR-2026-0118)`，全程严守 `NO PRICING`；
  - **P12 经销商财务再制造旧件押金退款与 AOG 停工缺货跨仓紧急调拨（`171`）**：`$1,200 CAD` 押金绑定 `RMA-2026-0318 (CORE_REFUND_PENDING_RMA)` + `WH-CALGARY → WH-FT-MCMURRAY (TRF-2026-0814 · DISPATCHED_AOG)`；
  - **移动端 EU QR 报修工单 `#WO-2026-9914` 三段进度时间线与无信号井场离线暂存兜底（`172`）**：支持弱网切换、`QUEUED_OFFLINE` 暂存与联网一键同步 `SYNCED_DISPATCHED`，严守 `NO PRICING`。
- [x] **R27-2 · 全角色零后门 UX E2E 深度加严、172/172 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs` 不仅全覆盖上述 5 项新交互，还同步加深 P9（RLS 探针/外协熔断/IoT）、P10（自批拦截/申诉仲裁/善意特批）、P11（实验室复检/超期/多段路由）、Desktop EU（三场景切换）与 OPS（超 30m / 只读写入拦截）的真实点击断言，实跑 **16/16 PASS**（`0 console.error`、`0 pageerror`、`0px` 溢出），双端 `tsc --noEmit && npm run build` 0 错误、`npm test` **32/32 PASS**、`npm run manual:check` 172/172 零断链零孤立与 SHA256 唯一，重编离线 HTML & A4 PDF 审阅版并推送 `origin/main`。

### 第 28 轮空杯深水区 DDL 闭环：OPS TTL 一次撤销、EU 保管与 PDI 档案、P8 约束性仲裁、移动 412 变基与码头危废齐平（R28：`172 → 177` 图 · `96/96` UX→DDL · `16/16` UX E2E · `32/32` 单测）
- [x] **R28-1 · 5 项锚定 V5.4 / Phase-2 DDL 的深度交互闭环（`173`–`177`）**：
  - **桌面端 OPS (`/role/platform-ops`) 临时提权 TTL 倒计时过期与一次性撤销守卫（`173`）**：演练 `platform_support_elevations` 从 `ACTIVE (29m) → EXPIRING (02m) → EXPIRED (00m)` 到期及一次性撤销（记录 `revoked_at` 与 `revoked_by_user_login_id = OPS_JMORGAN`），二次重复撤销触发 `guard_platform_support_elevation_mutation() → HTTP 409` 硬拦截；
  - **桌面端 EU (`/role/end-user-qr`) 跨井场保管交接与 PDI 调试档案归档（`174`）**：支持 `Pad-14B 工地-14B Operating → Pad-22N 经销商C Operating`（`party_fixed_asset_assignments`）保管交接（`CUSTODY_TRANSFERRED`）及含扭矩/冷启动/铭牌 `PG BYTEA` SHA256 校验的 `PDI_COMMISSIONING` 调试档案归档（`DOSSIER_ARCHIVED`），严格执行 `NO PRICING`（`0 $`）；
  - **桌面端 P8 (`/role/oem-subrogation`) 约束性仲裁升级与多单联合追偿结算（`175`）**：针对 `ARB-2026-0419` 汇总 3 笔关联 原厂B 理赔（`$3,840.00 CAD` 分摊基数），支持 `IN_ARBITRATION → ARBITRATION_FINAL_LOCKED` 按 `60% Co-OEM ($2,304.00) / 40% OEM ($1,536.00)` 生成只追加 `settlement_documents` 批次 `SUB-ARB-2026-0419-A/B`，坚持 `Dealer Wholesale & Retail Pricing Redacted` 边界；
  - **移动端 P6 自有技师 (`p6_inhouse`) 离线同步 `HTTP 412 STALE_ROW_VERSION` 乐观锁变基裁决（`176`）**：演示 `WE-2026-0891 (work_efforts · expectedVersion: v3 ≠ server row_version: v4)` 拦截与无损变基重传（`REBASED_SYNCED (v5)`），与 `409` 读数冲突严格区分，严守 `NO PRICING`；
  - **移动端 P11 RMA (`p11_rma`) 收货码头序列号不符拦截与危废隔离仓 `BIN-HAZ-04` 齐平（`177`）**：实拍 `DOCK-SCAN-2026-0419`（`quantity_accepted=0 / quantity_rejected=1`、`TRANSIT_DAMAGED`、`BIN-HAZ-04 / QR-2026-0118`），达成双端码头防调包与危废处置 100% 齐平，严守 `NO PRICING`。
- [x] **R28-2 · 全量零后门 UX E2E 扩充、177/177 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs` 覆盖上述 5 项新交互并实跑 **16/16 PASS**（`0 console.error`、`0 pageerror`、`0px` 溢出），双端 `tsc --noEmit && npm run build` 0 错误、`npm test` **32/32 PASS**、第 07 章升级至 **96/96 项**，`npm run manual:check` 177/177 零断链零孤立与 177/177 SHA256 唯一，重编离线 HTML & A4 PDF 审阅版并推送 `origin/main`。

### 第 29 轮空杯战略升级（V6.0）：多租户 SaaS、核心模块化、GPS 远程监控、双盲代理隔离、Phase D 自营双向贸易与全量脱敏（R29：`177 → 187` 图 · `110/110` UX→DDL · `22/22` UX E2E · `34/34` 单测）
- [x] **R29-1 · V6.0 多租户架构与增量 DDL（`04c` 脚本）**：确立 `BlueForce = 1号总代租户 (MASTER_DISTRIBUTOR)` 多租户 SaaS 架构，新增 13 张 `FORCE RLS` 增量表及原厂脱敏视图 `v_oem_telemetry_sanitized`，实现全量 `82 + 1 + 13` 表 + 脱敏视图 100% UX→DDL 闭环（110/110）。
- [x] **R29-2 · 桌面与移动端 V6.0 全场景原型实现与全量公司名脱敏（`178`–`187`）**：
  - 顶栏多租户切换（`BlueForce` / `示范总代B` / `示范原厂（直营）`）、4 套品类预设（含「轮胎 · 极简质保」无电关闭 GPS/小时表降级）与单项模块热开关；
  - `/telemetry` GPS 定位与远程监控核心模块（实时位置、运行小时数、DTC 报警一键转质保工单、`GPS_TELEMETRY` 直喂规则引擎，以及 `v_oem_telemetry_sanitized` 原厂脱敏硬屏蔽视图）；
  - `/role/oem-factory` 原厂A（整机工厂）只读视角、`/role/oem-subrogation` 原厂B 双盲隔离横幅、`/role/it-admin` P9 5 项对方身份屏蔽策略矩阵配置台（`identity_masking_policies`）、`/rebates` 总代模式锁定大客户直采通道；
  - `/trade` Phase D 轻量可开关的自营双向贸易前半段（目录 → 双边询报价 → 背靠背 PO/SO 与付款节点 → 海运清关 → 一键铸造序列号台账）；
  - 移动端 P6 采集页 V6.0 对齐（轮胎无电纯日历模式 + 代报原厂照片自动打码去 EXIF 开关，严守 `NO PRICING`）；
  - 桌面端、移动端与用户手册全量真实公司名脱敏（0 残留）。
- [x] **R29-3 · 零后门真实浏览器 UX E2E 扩充（22/22）、第 08 章编写、187/187 手册重编与推送**：扩充 `scripts/ux-e2e-acceptance.mjs` 新增 D13–D17 与 M05（同步实拍 `178`–`187` 10 张手册截图），执行 `npm run test:ux-e2e`、`npm test`（34/34）、双端 `npm run build`、`npm run manual:check` 与 `npm run manual:build`（离线 HTML + A4 PDF 带可点击目录），验证通过后提交并推送 `origin/main`。

### 第 30 轮空杯补盲收官（V6.0 全商业模式与 6 大异常路径闭环 · `187 → 193` 图 · `116/116` UX→DDL · `23/23` UX E2E · `34/34` 单测）
- [x] **R30-1 · 6 项真实 V6.0 架构/UI/DDL 缺口收口（`188`–`193`）**：
  - 补齐第 3 种租户商业模式 `DEALER_OPERATOR`（`独立租赁商C（自用）`, `TENANT-DLR-04`），切入后自动关闭上游贸易、返利配额与原厂追偿，收敛为自用精简模块组合（图 `188`）；
  - `/warranty` 代报原厂强制打码闸门：切至未打码原图预览时弹出 `HTTP 422 REDACTION_REQUIRED` 硬阻断并禁用代报按钮（图 `189`）；切回 `EXIF_STRIPPED` 通过后生成代报单 `#UP-WC-2026-0891`（图 `190`）；
  - `/telemetry` 遥测异常风控演练栏：支持模拟 GPS 离线 `>72h` 自动降级 `meter_source = 'OCR_PHOTO'`（`heartbeat_stale_after_hours = 72`），以及模拟小时表倒拨篡改写入 `METER_ROLLBACK_SUSPECTED` 并硬锁禁止一键理赔（图 `191`）；
  - `/role/oem-factory` 原厂A 越权安全探针：尝试下载未打码原图/经销商联系方式触发 `HTTP 403 AGENCY_ISOLATION_DENIED` 硬拦截与审计落盘（图 `192`）；
  - `/trade` Phase D 双异常门禁：RFQ 模拟汇率飙升（`1.36 → 1.49`）跌破 `15%` 毛利红线触发 `MARGIN_BELOW_FLOOR` 阻断生成 PO/SO；物流清关模拟 `CUSTOMS_HOLD` 硬锁禁止铸造 `fixed_assets` 序列号台账（图 `193`）；
  - 同步补充 `04c-v6-modular-telemetry-agency-trade-ddl.sql` 对应列/约束，并彻底修正第 07/08 章中 4 处旧表名漂移，实现 `116/116` 与真实 DDL 100% 一致。
- [x] **R30-2 · 零后门真实浏览器 UX E2E（23/23 PASS）、193/193 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs` 全量验证 6 大新状态并同步实拍 `188`–`193`，验证双端 `tsc` / `npm test` (34/34) / `npm run test:ux-e2e` (23/23) / `npm run manual:check` & `manual:build`（193/193 SHA256 唯一，HTML + A4 PDF），提交并推送 `origin/main`。

### 第 31 轮空杯深度防漏走查（双盲全路由隔离、模块运行期守卫、全栈零品牌残留与无电轮胎深改 · `193 → 197` 图 · `120/120` UX→DDL · `23/23` UX E2E · `34/34` 单测）
- [x] **R31-1 · 4 项真实高危架构/安全/脱敏缺口收口（`194`–`197`）**：
  - **下游双盲隔离收口（`/trade` + P5）**：P7/P12 直访 `/trade` 时按 `mask_upstream_to_downstream` 自动渲染下游隔离采购视图（零 `原厂A/F/G`、零 `FOB`、零 `USD`，图 `195`）；P5 经销商服务台同步置顶总代唯一供货与结算方横幅；
  - **模块运行期守卫（`MODULE_NOT_ENTITLED`）**：`/trade` 与 `/rebates` 接入 `tenant_module_entitlements` 运行期守卫，关闭对应模块时阻断访问并支持管理员一键启用恢复（图 `196`）；
  - **原厂A 补件分支闭环**：覆盖 `/role/oem-factory` 的 `REQUEST_MORE_EVIDENCE` 退回补件流转与断言（图 `194`）；
  - **移动端无电轮胎模式深度闭环**：切至轮胎模式时自动隐藏 GPS 围栏与换表控件，替换为 DOT 序列号 + 装车日历时钟 + 18/12/6 mm 花纹深度实测卡片，严格 `NO PRICING`（图 `197`）；
  - **全栈零真实品牌名残留清洗 + E2E 自动化守卫**：清洗桌面端、3D 清单（保留 `.glb` 网格绑定 `patterns` 中的 `"ComAp_"`）、双语词典、角色工作台与移动端全部历史真实品牌名（`Kohler`/`Leroy-Somer`/`Nidec`/`ComAp`/`Kubota`/`久保田`/`斯坦福`/`Denso`/`PowerHaus`），并在 `scripts/ux-e2e-acceptance.mjs` 内置 `assertNoRealBrandLeaks` 自动门禁。
- [x] **R31-2 · 全量零后门 UX E2E（23/23 PASS）、197/197 手册重编与推送**：验证双端 `tsc --noEmit`、`npm test`（34/34）、双端 Vite 生产构建、`npm run test:ux-e2e`（23/23）、`npm run manual:check`（197/197 唯一 SHA256 截图、0 断链/0 孤儿）、`npm run manual:build`（离线 HTML + A4 PDF）并推送 `origin/main`。

### 第 32 轮空杯深度防漏走查（UTV 交车验收 PDI 闭环、跨经销商遥测行级 RLS 与全模块运行期守卫 · `197 → 201` 图 · `124/124` UX→DDL · `23/23` UX E2E · `34/34` 单测）
- [x] **R32-1 · 4 项真实业务/安全/模块守卫缺口收口（`198`–`201`）**：
  - **UTV / 叉车交车验收（PDI Commissioning）全闭环（`modules.pdiCommissioning`）**：在 P5 服务台落地交互式 UTV-800 三项强制 PDI 验收卡片，覆盖漏选安全项触发 `HTTP 422 PDI_CHECKLIST_INCOMPLETE` 硬阻断（图 `198`）与全项通过激活 `PDI_HANDOVER` 质保时钟（图 `199`）；关闭 `pdiCommissioning` 时自动呈现模块未开通守卫；
  - **跨经销商遥测行级 RLS 隔离（`/telemetry`）**：P5/P7/P12 访问 `/telemetry` 时按 `dealerCode === 'DLR-001'` 严格行级过滤并置顶 `FORCE RLS` 横幅，彻底屏蔽跨经销商 `DLR-002` 与 `BF-UTV800-2026-0318` 设备及坐标（图 `200`）；
  - **全量可开关模块运行期守卫补齐（P8 / P11 / P3）**：为 `/role/oem-subrogation`（`oemSubrogation`，图 `201`）与 `/role/rma-inspector`（`rmaInspection`）补齐 `MODULE_NOT_ENTITLED` 运行期守卫及一键启用恢复；为 `/role/finance`（`erpIntegration`）补齐未开通时自动降级为手工 CSV 对账模式提示横幅。
- [x] **R32-2 · 全量零后门 UX E2E（23/23 PASS）、201/201 手册重编与推送**：验证双端 `tsc --noEmit`、`npm test`（34/34）、双端 Vite 生产构建、`npm run test:ux-e2e`（23/23 PASS + 零品牌泄漏）、`npm run manual:check`（201/201 唯一 SHA256 截图、0 断链/0 孤儿）、`npm run manual:build`（离线 HTML + A4 PDF）并推送 `origin/main`。

### 第 33 轮空杯深度防漏走查（首页/P4/P6 模块运行期降级守卫、EU 扫码双盲防绕行护栏与 OPS 四租户开通矩阵 · `201 → 206` 图 · `128/128` UX→DDL · `24/24` UX E2E · `34/34` 单测）
- [x] **R33-1 · 5 项全路由模块化与双盲隔离收口（`202`–`206`）**：
  - **首页（`/`）与 P4 工程 BOM 的 `parts3dTwin=false` 2D 降级守卫**：关闭 3D 备件数字孪生（如「轮胎极简」「灯塔 MVP」预设）时自动隐藏 WebGL 3D 视口，切换至 2D 序列号台账 / 2D L0→L3 工程 BOM 模式并提供一键启用恢复，严守 `NO PRICING`（图 `202`、`203`）；
  - **P6 技师离线 App 模块守卫（`mobileOffline=false`）**：未开通离线 App 模块时阻断离线手机框并提示改由经销商 Web 门户提报，支持一键恢复，严守 `NO PRICING`（图 `204`）；
  - **EU 终端扫码页双盲防绕行拦截**：总代隔离模式（`houseAccountsEnabled=false`）下顶部明确宣告总代唯一供货服务身份并隐藏上游原厂，触发大客户直采分支时弹出 `AGENCY_ISOLATION_GUARD` 红色硬拦截并禁用原厂直连派单（图 `205`）；
  - **OPS 平台治理平面 V6.0 四租户开通矩阵**：以纯控制面元数据（零业务明细、零价格）呈现 4 租户 × 3 商业模式 × 双盲策略 × 默认模块数并支持一键切换巡检（图 `206`）。
- [x] **R33-2 · 全量零后门 UX E2E（24/24 PASS）、206/206 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs` 新增 D19，验证双端 `tsc --noEmit`、`npm test`（34/34）、双端 Vite 构建、`npm run test:ux-e2e`（24/24 PASS + 零品牌泄漏）、`npm run manual:check`（206/206 唯一 SHA256 截图）、`npm run manual:build`（离线 HTML + A4 PDF）并推送 `origin/main`。

### 第 34 轮空杯深度防漏走查（P2 自用守卫、P7/P12 下游双盲收口、全仓库真实发动机品牌清零与移动端轮胎 3D 回退 · `206 → 210` 图 · `132/132` UX→DDL · `25/25` UX E2E · `34/34` 单测）
- [x] **R34-1 · 4 项跨角色/移动端深层防漏收口（`207`–`210`）**：
  - **P2 渠道治理 `DEALER_OPERATOR` 自用守卫与 `rebateQuota` 守卫**：切换至独立租赁商自用租户时展示自用守卫卡片与一键切回 BlueForce 按钮，并在 `rebateQuota=false` 时收敛 `/rebates` 入口（图 `207`）；
  - **P7 与 P12 下游双盲脱敏与 `rebateQuota` 守卫**：在 `maskUpstreamToDownstream=true` 下置顶唯一供货方宣告横幅，将 P7 召回通告中的原厂B 与 P12 备件目录中的原厂B/原厂C 自动脱敏为总代授权配套总成，并在 `rebateQuota=false` 下收敛 `/rebates` 入口（图 `208`、`209`）；
  - **全仓库真实发动机品牌清零与 E2E 正则加固**：替换 P4 工程 BOM 与移动端样例数据中的 `Perkins` 为 `原厂E` / `OEM E`，并将 `Perkins` 纳入 `FORBIDDEN_BRAND_REGEX` 自动化拦截门禁；
  - **移动端轮胎无电模式 3D 标签 2D 回退**：当 `mobileProductLine === 'tire'` 时点击底部 3D 标签页不再挂载 WebGL 画布，改为呈现 2D 轮胎结构与 DOT/花纹核验视图及一键切回灯塔 3D+GPS 按钮（图 `210`）。
- [x] **R34-2 · 全量零后门 UX E2E（25/25 PASS）、210/210 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs` 新增 D20 与扩展 M05，验证双端 `tsc --noEmit`、`npm test`（34/34）、双端 Vite 构建、`npm run test:ux-e2e`（25/25 PASS + 零品牌泄漏）、`npm run manual:check`（210/210 唯一 SHA256 截图）、`npm run manual:build`（离线 HTML + A4 PDF）并推送 `origin/main`。

### 第 35 轮空杯深度防漏走查（14/14 桌面角色 100% 租户双盲收口 + 移动端上游工厂全链路脱敏 · `210 → 213` 图 · `135/135` UX→DDL · `26/26` UX E2E · `34/34` 单测）
- [x] **R35-1 · 3 项最终全链路双盲一致性收口（`211`–`213`）**：
  - **P5 经销商服务台双盲话术一致化**：在 `maskUpstreamToDownstream=true` 下，提报按钮与审理/申诉状态统一指向 `${tenant.nameZh} 核赔中心`，消除对下游残留「提交至原厂」措辞；
  - **P10 售后总监与 AGT 系统 AI 流水线接入 `useTenantModule()`（14/14 桌面视图 100% 租户感知）**：P10 增加总代超额四眼代报打码闸门（图 `211`），AGT 增加只读 MCP 双盲策略执行器卡片（图 `212`）；
  - **移动端 P6 3D 备件与资产列表上游配套厂脱敏**：隐藏「原厂B / OEM B / 原厂穿透追偿」等上游配套厂信息，统一展示唯一供货方 BlueForce 授权与 `NO PRICING` 徽标（图 `213`）。
- [x] **R35-2 · 全量零后门 UX E2E（26/26 PASS）、213/213 手册重编与推送**：扩展 `scripts/ux-e2e-acceptance.mjs` 新增 D21 与扩展 M05，验证双端 `tsc --noEmit`、`npm test`（34/34）、双端 Vite 构建、`npm run test:ux-e2e`（26/26 PASS + 零品牌泄漏）、`npm run manual:check`（213/213 唯一 SHA256 截图）、`npm run manual:build`（离线 HTML + A4 PDF）并推送 `origin/main`。

### 第 36 轮空杯深度防漏走查（全局 AI 抽屉双盲 403 拦截 + NO PRICING 修复 + 验收指南/缺口清单同步 · `213 → 214` 图 · `136/136` UX→DDL · `26/26` UX E2E · `34/34` 单测）
- [x] **R36-1 · 全局 `AgentAssistDrawer` 双盲 403 与零 `$` 隔离修复（图 `214`）**：修复非价格角色在动作 #3 中残留 `override_delta=$0` 的边界问题，接入 `useTenantModule()` 展示租户双盲状态，新增第 6 项「双盲越权测试（`HTTP 403 AGENCY_ISOLATION_DENIED`）」并扩展 `D02` 断言。
- [x] **R36-2 · 全仓文档基线一致性收口**：将 `docs/UX_ACCEPTANCE_TEST.md`（原滞后于 23/23）与 `docs/缺口清单.md`（原滞后于 22/22）同步至 **26/26** 全量验收基线，重编 214 图离线 HTML + A4 PDF 并推送 `origin/main`。


### 第 41 轮第三人称 `Party` 100 表重构、双端治理交互与实机截图闭环（R41：`215 → 221` 图 · `143/143` UX→DDL · `28/28` UX E2E · `34/34` 单测）
- [x] **R41-1 · 第三人称 `Party` 100 表 + 1 视图全量落地**：完成 `04`（84 表 / 83/83 `FORCE RLS` / 332 策略）、`04b`（2 表含 `platform_user_tenant_bindings`）、`04c`（14 表 `FORCE RLS` + `v_oem_telemetry_sanitized`，以对称 `trade_orders` + M:N `trade_order_links` 取代 `trade_order_pairs`），落地 `45-third-person-party-modeling-principles-and-reflection.md` 并同步 Archify 全景资产。
- [x] **R41-2 · 双端 6 项新增交互与实机截图嵌入（`216`–`221`）**：桌面端 `/trade` M:N 订单拓扑（图 8-37）、P5 无账号外协代录与 `claim_assocs` 多级索赔链（图 5-13a）、P9 解耦授权 `user_login_security_groups` + 5 态账号 `MERGED` + `party_identifications`（图 6-4e2，严守 `NO PRICING`）、OPS 跨租户 SSO 路由 `platform_user_tenant_bindings`（图 6-6f），以及移动端 P6 无账号外协代录（图 5-13b）与 EU 游客扫码账号合并 `MERGED`（图 5-13c），并纳入 `scripts/ux-e2e-acceptance.mjs`（`D22` + `M06`，`28/28 PASS`）。
### 第 42 轮空杯深度走查（OPS SaaS 新租户原子化开通、409 编码冲突拦截与 SUSPENDED 只读冻结闭环 · `221 → 223` 图 · `143 → 145` UX→DDL · `28/28 → 29/29` UX E2E）
- [x] **R42-1 · 平台运维（OPS）SaaS 租户全生命周期交互补齐与表名零漂移**：在 `src/pages/RoleWorkspaces.tsx`（`PlatformOpsView`）修正控制面矩阵表名标签（`tenant_module_entitlements` / `tenant_partner_masking_policies` / `platform_user_tenant_bindings`），新增双语交互式「SaaS 新租户原子化开通向导」（6 表原子事务回执）、`HTTP 409 CONFLICT` 租户码唯一约束拦截及 `ACTIVE` ↔ `SUSPENDED`（`HTTP 423 LOCKED`）只读冻结与恢复闭环（严格 `NO PRICING`）。
- [x] **R42-2 · UX E2E 扩充至 29/29 PASS、实机截图 `222`–`223` 入册与全仓同步**：扩展 `scripts/ux-e2e-acceptance.mjs` 新增 **D23** 验收项，采集并肉眼复核 `222-desktop-ops-tenant-provisioned.png` 与 `223-desktop-ops-tenant-conflict-suspended.png` 嵌入第 6 章 §6.6，更新第 7 章双向追溯至 **145/145**，同步全仓入口文档并重编离线 HTML + PDF 审阅版。

### 第 43 轮空杯深度走查（遥测电子围栏越界告警与风控派发 + 原厂A Phase D 采购订单装运前检验与下游贸易 403 隔离 · `223 → 225` 图 · `145 → 147` UX→DDL · `29/29 → 30/30` UX E2E）
- [x] **R43-1 · `/telemetry` 电子围栏越界（`GEOFENCE_BREACH`）DDL→UI 闭环**：对齐 `04c` `telematics_alarms.alarm_category` 中已有但 UI 未覆盖的 `GEOFENCE_BREACH` 枚举，在 `src/pages/TelemetryMonitorPage.tsx` 新增电子围栏越界模拟、地图红色警示圈（`+18.4 km`）及一键派发风控核查单 `#RECOVERY-2026-0418`（上游原厂视角仍受 `v_oem_telemetry_sanitized` 坐标脱敏约束）。
- [x] **R43-2 · `/role/oem-factory` 原厂A Phase D 采购订单履约与下游贸易 403 隔离**：在 `src/pages/OemFactoryPortalPage.tsx` 新增双语「Phase D 上游采购订单履约与装运前检验（`#PO-2026-BF-0088`）」卡片（`trade_orders × order_payment_milestones × ocean_shipments`），支持排产→装运前检验合格→锁柜待发运（`READY_TO_SHIP`）全链路操作与 `HTTP 403 TRADE_ISOLATION_DENIED` 下游经销商销售单/毛利越权拦截。
- [x] **R43-3 · UX E2E 扩充至 30/30 PASS、实机截图 `224`–`225` 入册与全仓同步**：扩展 `scripts/ux-e2e-acceptance.mjs` 新增 **D24** 验收项，采集并肉眼复核 `224-v6-telemetry-geofence-breach.png` 与 `225-v6-oem-factory-trade-po-qc.png` 嵌入第 8 章 §8.2/§8.3，更新第 7 章双向追溯至 **147/147**，同步全仓入口文档并重编离线 HTML + PDF 审阅版。
