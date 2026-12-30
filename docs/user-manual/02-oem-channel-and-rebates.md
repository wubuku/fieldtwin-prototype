# 第 02 章 · OEM 渠道协议、配额考核与返利推演

> **适用角色**：P2（渠道销售总监 `OEM_CHANNEL_MANAGER`）、P7（经销商总经理 `DEALER_EXECUTIVE`）、P3（财务结算经理）。
> **核心场景**：经销协议版本化发布、年度采购配额追踪、`CLIFF_RETROACTIVE` 阶梯追溯返利悬崖测算、Spring Breakup 季节性豁免与 30 天宽限期（`cure_period`）预警。

## 2.1 协议版本化与条款溯源签批（Happy Path）

在油田设备经销业务中，原厂与各独家代理商每年续签或修订经销协议（如 `AGR-CA-2026-PH01`）。为彻底杜绝 AI 解析合同 PDF 产生幻觉条款直接进入财务结算，FieldTwin 强制执行三段式版本状态机：

1. **`DRAFT`（AI 代做草案）**：由 AGT 系统主体或外部 MCP Agent 解析合同 PDF 生成结构化规则 JSON（Schema `v1.1.0`），每条变更必须附带 `clause_provenance_json`（PDF 页码、条款编号、原文逐字引文与 OCR 置信度）。此阶段禁止参与任何返利或理赔计算。
2. **`PROVENANCE_VERIFIED`（条款溯源已核验）**：P2 渠道经理在「渠道配额预警」工作台点击 **「1. 核验条款溯源」**，人工比对 PDF 原文与编译后的 JSON 阈值，系统写入 `reviewed_by_user_login_id` 审计印记。
3. **`ACTIVE`（人工签批生效）与 `SUPERSEDED` 只读历史快照归档**：溯源核验通过后，点击 **「2. 人工签批激活 (ACTIVE)」**，协议正式切换为 `v2.2 (ACTIVE)` 生效切片（`row_version = 4`），PowerHaus 看板生效版本实时刷新为 `AGR-CA-2026-PH01 v2.2 (ACTIVE)`；同时前序版本 `v2.1` 自动归档为 **`SUPERSEDED` 只读历史快照卡片**（`row_version = 3 (LOCKED)`，受 PostgreSQL `EXCLUDE USING gist` 排他约束保证同一协议时间窗 `2026-01-01 → 2026-12-28` 与 `2026-12-29 → 2027-12-31` 零重叠），确保 2026-12-28 前产生的历史工单（含 `#WC-2026-0891`）永久锁定 `v2.1` 切片而不受新版本回溯篡改。

![P2 激活 v2.2 ACTIVE 后的 v2.1 SUPERSEDED 只读历史快照](./assets/39-desktop-p2-active-snapshot-readonly.png)
*图 2-1a：P2 完成条款溯源核验并人工签批激活 `AGR-CA-2026-PH01 v2.2` 后，系统自动冻结展示 `v2.1 SUPERSEDED · 只读历史快照`（标注 `EXCLUDE USING gist`、`row_version=3 (LOCKED)` 与新旧极寒覆写上限差异），并将看板中 PowerHaus 当前生效版本切换为 `v2.2 (ACTIVE)`。*

### 异常路径：AI 尝试绕过人工直接激活协议
- 若内置或外部 Agent 调用 `fieldtwin_prepare_agreement_draft_diff` 时传入 `requested_status: "ACTIVE"`，确定性引擎直接抛出 `FORBIDDEN_DIRECT_ACTIVATION`，拒绝落库并记录审计日志（见第 01 章图 1-2）。

## 2.2 管辖大区配额看板与 30 天宽限期预警（Exception Path）

P2 渠道销售总监仅能看到其管辖大区（例如 `AB / BC / SK`）的独家代理商数据（受 PostgreSQL `FORCE RLS` 区域隔离保护）：

- **健康超额**：如 *Northern Ridge Fleet Services*（YTD 净采购额 `$1,910,000 CAD` / 年度配额 `$1,600,000 CAD`，进度 `119.4%`），已锁死第 3 档返利。
- **临近返利悬崖**：如 *PowerHaus Equipment Rentals*（YTD 净额 `$1,420,000 CAD`，距第 3 档 `$1,500,000 CAD` 悬崖仅差 `$80,000 CAD`），系统高亮橙色提醒，支持一键跳转至「返利推演器」开展 Q4 催单。
- **低于配额节奏（异常路径）**：如 *PrairieLine Field Power*（YTD 净额 `$640,000 CAD` / 年度配额 `$1,200,000 CAD`，仅 `53.3%`），触发独家经销权违约风险。P2 可在看板中点击 **「发起 30 天宽限期」**，系统自动签发 `已发 30 天宽限函`（对应 DDL `agreements.cure_period` 规则），并依据职责分离（SoD）提示：销售催单发起与法务/商务取消独家权审批必须分离。

![P2 渠道销售总监经销协议版本与年度配额预警看板](./assets/05-desktop-p2-channel-quota.png)
*图 2-1：P2 渠道销售总监工作台，展示 `AGR-CA-2026-PH01 v2.2` 已完成 `PROVENANCE_VERIFIED` 待人工签批激活，以及下方 PrairieLine Field Power 已触发 `已发 30 天宽限函` 状态。*

## 2.3 Q4 阶梯返利悬崖推演（`CLIFF_RETROACTIVE`）与季节性配额

点击顶部或侧边栏 **「阶梯返利与配额」**（路由 `/rebates`），即可进入交互式推演沙盘：

1. **全额追溯悬崖机制（`CLIFF_RETROACTIVE`）与双轨冲刺（Happy Path）**：
   - 当经销商年度净采购额（已扣除退货冲销与取消订单）突破下一档门槛时，**新的返利率追溯适用于全年全部净采购额**，而非仅超额部分。
   - 推演器实时调用确定性引擎计算 `next_tier_units_delta`（距下一档所需整机补货台数，例如再补 `2 台` G100-T4F 即可跨越 `$1,500,000` 门槛），直观展示「补货成本 vs. 全年追溯新增返利」的净收益杠杆。
   - 点击 **「+40 万美元整机备货」** 与 **「+12 万美元常备备件补库」** 模拟按钮后，可立即看到年度净采购额跃升至 `$1,820,000 CAD`（解锁第 3 档 `4.0%` 追溯返利 `$72,800`），同时备件轨跨过 `$75,000 CAD` 最低持仓红线并额外获得备件阶梯返利。

![阶梯返利与年度配额推演器基线态](./assets/06-desktop-rebate-simulator.png)
*图 2-2：FY26 阶梯返利与配额推演台基线态（`$1,420,000 CAD`），高亮提示距第 3 档 `$1,500,000 CAD` 悬崖仅差 `$80,000 CAD`（约 2 台整机）。*

![模拟 Q4 整机与备件补库解锁第 3 档追溯返利](./assets/29-desktop-rebate-tier3-unlocked.png)
*图 2-3：Happy Path 模拟——注入 `+$400,000` 整机备货与 `+$120,000` 备件补库后，触发 `CLIFF_RETROACTIVE` 全年追溯跳变，实时解锁第 3 档返利与备件轨激励。*

2. **Q4 退货冲销降档（`DEBIT_MEMO CLAWBACK`）与线性均摊误报对比（Exception Path）**：
   - **退货冲销降档**：在推演台点击红色 **「模拟 Q4 退货冲销 (-$450K)」**，系统向明细账本插入一条 `CREDIT_RETURN`（`CR-2026-0991 (SIM)`，`-$450,000 CAD`），年度净采购额瞬间跌落至 `$970,000 CAD`，触发返利降档与红色 **`DEBIT_MEMO CLAWBACK`** 扣回警告横幅，年终结账前自动生成借项凭证冲回多预提返利。
   - **Spring Breakup 季节性豁免 vs. 线性均摊 25% 陷阱**：北美高纬度油田每年 3–5 月因道路限重（Spring Breakup）导致重型拖车设备交付放缓。切换配额对比模式为 **「线性均摊 25%」** 时，Q2 柱状图会立刻标红误报季度违约；切回协议默认的 **「Spring Breakup 季节性加权」** 后，系统按历史冻融期权重（Q2 `15%`）准确评估达标状态，避免错误触发独家权违约流程。

![模拟 Q4 退货冲销降档与线性均摊 25% Q2 误报对比](./assets/30-desktop-rebate-return-clawback-linear.png)
*图 2-4：Exception Path 演示——同时触发 `-$450,000 CAD` 退货冲销降档（顶部红色 `DEBIT_MEMO CLAWBACK` 警示）与线性均摊 25% 模式下的 Q2 误报标红对比。*
