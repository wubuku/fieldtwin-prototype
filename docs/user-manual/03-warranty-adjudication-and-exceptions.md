# 第 03 章 · 质保理赔核定、异常边界与四眼复核

> **适用角色**：P1（质保理赔经理 `OEM_WARRANTY_ADJUDICATOR`）、P10（质保与渠道总监 `OEM_WARRANTY_DIRECTOR`）、P5（经销商服务经理）。
> **核心场景**：双维在保校验、3D 故障定位与 OCR 核验、SRT 标准工时封顶、5 类确定性异常路径拦截、15 天单次申诉（`APPEALED` 1/1）以及超 `$250 CAD` 四眼复核。

## 3.1 正常理赔核定全流程（Happy Path）

当经销商提交一份质保理赔单（例如 `WC-2026-0891`，设备 `PH-G100-2024-88412`，故障部件 `ST-4420-12V` 12V 重载起动马达总成）后，P1 理赔经理进入 **「质保理赔工作台」**（`/warranty`）进行审校：

1. **左侧 3D 孪生定位与双维时钟核验**：
   - 顶部高亮显示当前单据号、BOM 成熟度（`L3 · 3D + BOM`）与生效协议版本（`AGR-CA-2026-PH01`）。
   - 3D 剖视图/爆炸图直接标注红色故障热点（`ST-4420-12V · DTC-CRK-04`），下方并列呈现两个独立的在保进度条：
     - **日历质保时钟**：`18.3 MOS / 24.0 MOS`（自 PDI 日期 `2024-06-14` 起算，在库 `3.0 月 ≤ 6 月` 宽限，状态 `在保期内`）。
     - **小时表质保时钟**：`1,842.4 HRS / 2,000 HRS`（已消耗 `92.1%`，状态 `在保期内`）。
   - 底部附带现场铭牌与石英小时表实拍图，支持点击「大图核验 OCR」复核自动识别结果。
2. **右侧确定性规则核定面板**：
   - 引擎自动执行逐项门禁检查（`CHK-01` 双维在保、`CHK-02` 30 天提交窗口与在库宽限、`CHK-03` 故障件与易损件黑名单校验、`CHK-04` 250h/500h/1000h 保养合规检查）。
   - **SRT 工时封顶与差旅截断**：经销商申报人工 `2.1h`，规则引擎依据 `ST-4420-12V` 标准工时 `1.5h` 自动截断（超出的 `0.6h` 标灰），单程 `180 km` 差旅费按协议封顶条款核定，确保账目零人工误差。

![P1 质保理赔工作台正常核定视图](./assets/01-desktop-p1-warranty-happy.png)
*图 3-1a：P1 质保理赔工作台（Happy Path · G100 起动马达），左侧展示 3D 故障定位与双维时钟，右侧展示确定性引擎逐项校验通过与 SRT 工时封顶核定结果。*

- **多理赔 SLA 工作队列切换与低风险批量自动核准（`BATCH_SETTLED`）**：面对每日高峰期多笔待审单据，P1 / P10 在工作台顶部可直接通过 **「多理赔 SLA 工作队列」** 实时切换案件（`#WC-2026-0891` 待人工复核 `SLA 剩余 14h`、`#WC-2026-0912` 标红 `SLA_48H_BREACH_WARNING`、`#WC-2026-0920` 低风险可自动核准），并支持对符合免审条件的低风险单据一键点击 **「批量自动核准」**，状态跃迁为绿色 **`BATCH_SETTLED`** 并写入 Append-Only 审计流水（受 `canApproveOverride && canSeePricing` 权限门控保护）。

![P1 质保工作台多理赔 SLA 队列切换与低风险批量自动核准 BATCH_SETTLED](./assets/164-desktop-p1-sla-workqueue-batch-approve.png)
*图 3-1a2：P1 多理赔 SLA 工作队列与批量核准态——清晰区分 `SLA 剩余 14 小时`、`SLA_48H_BREACH_WARNING` 与一键批量核准后的 `#WC-2026-0920 (BATCH_SETTLED)`。*

- **现场证据原图放大与 OCR 置信度复核（`EvidenceLightbox`）**：点击左侧「石英模拟小时表实拍」或「机身铭牌」卡片，可呼出全屏 `EvidenceLightbox` 灯箱核对原始表盘读数（`01842.4 HRS`）、OCR 置信度（`99.4% · 通过 (< 2,000 小时)`）与现场采集时间戳（`2026-12-23 06:48 MST`），确保每一笔核赔均有高清影像可溯源。

![P1 质保工作台 EvidenceLightbox 大图核验小时表 OCR](./assets/54-desktop-warranty-ocr-lightbox.png)
*图 3-1b：点击小时表实拍卡片打开 `EvidenceLightbox` 模态框，高清展示结霜表盘原图 `01842.4 HRS` 与 `OCR 99.4%` 自动核验标记。*

- **跨角色只读联查与 `NO PRICING` 商业金额屏蔽（P11 联查 `/warranty`）**：当仓库/RMA 质检员（P11）从退件队列点击「关联理赔 #0891」跳转到 `/warranty` 核对返厂配件与故障依据时，页面顶部自动弹出琥珀色只读提示横幅，右侧所有配件净价（`ProductPrice`）与赔付总额均按 `canSeePricing = false` 替换为 **「金额已屏蔽」**，同时锁死覆写开关与贷项单签发按钮。

![P11 仓库质检员跨角色只读联查质保工作台（NO PRICING 金额已屏蔽）](./assets/55-desktop-p11-warranty-readonly-nopricing.png)
*图 3-1c：跨角色权限隔离（P11 质检员）——联查 `/warranty` 时可见 3D 定位、双维时钟与故障码，但所有商业价格与赔付金额均按 `NO PRICING` 屏蔽，且无权修改金额或签发贷项单。*

- **经销商服务经理协作视角（P5 联查 `/warranty`）**：与 P11 不同，经销商服务经理（P5）从本店理赔列表进入 `/warranty` 核对规则依据与 SRT 截断明细时，可见本经销商的协议净价与预估核定额（`$300.00 / $487.50 CAD`），但顶部弹出琥珀色协作提示横幅，底部锁死人工覆写开关与贷项单签发权限（仅限主机厂 P1/P10 审批），与图 3-1a（P1 全写）、图 3-1c（P11 屏蔽价格只读）构成同一工作台的三重权限视图。

![P5 经销商服务经理协作只读视角联查质保工作台](./assets/90-desktop-p5-warranty-dealer-scoped.png)
*图 3-1d：跨角色权限隔离（P5 经销商服务经理）——保留本经销商协议净价与 SRT 核定明细可见性，同时在页面顶部与底部显式锁定人工覆写与贷项单签发权限。*

- **质保与渠道总监二线四眼复核视角（P10 联查 `/warranty`）**：当 P10 售后总监从复核队列下钻 `/warranty` 核查超 `$250 CAD` 例外工单时，顶部呈现绿色二线四眼复核横幅（`second_approved_by_user_login_id ≠ P1`），与 P1（图 3-1a）、P11（图 3-1c）、P5（图 3-1d）共同完成 `/warranty` 全部 4 类授权角色的 100% 权限视图闭环。

![P10 质保总监在 /warranty 页面的二线四眼复核权限视角](./assets/93-desktop-p10-warranty-foureyes-view.png)
*图 3-1e：跨角色权限隔离（P10 质保总监）——顶部绿色四眼复核横幅明确标示超 `$250 CAD` 联合终审权与 `second_approved_by_user_login_id ≠ P1` 数据库硬约束。*

## 3.2 四类典型理赔单场景走查（3D 拆单 / Co-OEM 穿透 / L0 冷启动兜底 / 极寒覆写结案）

在左侧顶部案件选择器中，P1 审核员可切换系统内置的 5 类代表性油田理赔工单，覆盖从 L3 3D 数字孪生到 L0 无 BOM 冷启动、以及外购发动机原厂穿透的完整业务谱系：

1. **实时 Three.js 3D 爆炸图与同单混合拆单（`WC-2026-0912` · BF-4LTHB7P 移动照明灯塔）**：
   - 左侧内嵌原生 Three.js WebGL 画布（零 `<iframe>`），支持拖曳旋转、部件点击高亮与爆炸视图展开，直接定位 `ComAp InteliLite4` 控制器故障点。
   - 同一理赔单内同时包含「在保主控模块」与「非保易损件/超限工时」时，确定性引擎逐行自动拆分核准与拒赔明细，避免整单驳回导致经销商反复重提。

![BF-4LTHB7P 移动照明灯塔实时 3D 爆炸图与控制器拆单](./assets/23-desktop-warranty-3d-lighttower.png)
*图 3-2：照明灯塔理赔案（`WC-2026-0912`），展示原生 Three.js 实时 3D 爆炸图选件与 ComAp 控制器明细行自动拆单核定。*

2. **一级配套原厂质保穿透路由（`WC-2026-0904` · Kubota V3800 柴油发动机）**：
   - 整机虽为 24 个月 / 2,000 小时质保，但外购一级配套件（Kubota 发动机）遵循 `36 个月 / 3,000 小时` 独立质保政策。
   - 当引擎识别故障件属于 `component_oem_passthrough` 范围时，自动签发 `ROUTE_TO_OEM_PARTNER` 穿透裁决，同步生成脱敏追偿数据包推送至 P8（Kubota 原厂门户），避免整机厂错误自担发动机成本。

![Kubota 发动机 OEM 质保穿透路由裁决](./assets/24-desktop-warranty-kubota-passthrough.png)
*图 3-3：Kubota OEM 发动机理赔案（`WC-2026-0904`），引擎识别 `36m / 3000h` 外购件独立条款并自动路由至 `ROUTE_TO_OEM_PARTNER` 追偿链路。*

3. **L0 无 BOM / 无 3D 冷启动兜底与反哺闭环（`WC-2026-0920` · LH-750K 无焰加热器）**：
   - 老旧机型或新引入产线在尚未建模（`L0` 成熟度，无 3D 模型、无结构化 BOM）时仍可直接受理理赔。
   - 确定性引擎自动降级启用 `fallback_policy`（单次工时兜底上限 `2.0h`），并在核定面板底部提供 **「将本次手填故障件推送至 P4 BOM 候选收件箱」** 开关，实现理赔数据反哺工程主数据。

![LH-750K 加热器 L0 冷启动兜底与 BOM 反哺开关](./assets/26-desktop-warranty-l0-heater-fallback.png)
*图 3-4：L0 冷启动理赔案（`WC-2026-0920`），无 3D 模型与 BOM 时由 `fallback_policy`（2.0h 兜底）安全承接，同时支持一键反哺 P4 工程待审队列。*

4. **极寒 `-28°C` 协议例外覆写与 `SETTLED` 不可变锁定（Happy Path 结案）**：
   - 当现场气象日志证实环境温度 `-28°C ≤ -25°C` 且全部 4 项前置条件通过时，P1 可勾选开启极寒拆卸例外覆写（`+0.8h / +$100 CAD`，仍在 P1 `≤ $250 CAD` 权限内），随后点击 **「签发贷项单并结案」**，单据状态跃迁为 **`SETTLED`** 并生成不可变凭证号，锁定所有表单控件以防事后篡改。

![极寒例外覆写开启与签发贷项单 SETTLED 不可变锁定态](./assets/27-desktop-warranty-cold-override-settled.png)
*图 3-5：在气象日志齐全前提下开启极寒 `-28°C` 覆写并完成签发后，单据进入 `SETTLED` 终审锁定态并生成财务贷项单号。*

## 3.3 确定性异常路径模拟器与十四大边界拦截（Exception Paths）

在右侧核定面板顶部的 **「确定性规则异常模拟」** 工具条中，P1 审核员或系统评估人员可一键切换 14 种真实业务状态，实时观察零 LLM 确定性引擎的严格拦截行为：

| 模式 | 触发条件 | 确定性引擎裁决结果 | 人工/系统后续动作 |
|------|----------|----------------------|-------------------|
| **正常基线** | 双维在保、证据齐全、SRT 封顶 | `AUTO_APPROVED` / 一线可签批 | 生成结算单并推送 P3 账本 |
| **极寒缺气象日志** | 申请 `EX_COLD_WEATHER_EXTRACTION` 额外工时，但缺少 `WEATHER_LOG` | 例外门禁 `3/4` 未通过，`eligible=false`，拒绝覆写（`override_delta = $0`） | 保持基础 SRT 核定额，提示经销商补传气象局温度证明 |
| **在库超 6 月宽限** | `stock_wait_months > 6.0` | 触发出厂日起算倒扣，校验日历时钟是否超期 | 超期则转入 `AUTO_REJECTED` 并附精确超期天数 |
| **小时表先到过保 (`2,140h > 2,000h`)** | 日历时钟仍在保（`18.3m ≤ 24.0m`），但运行小时 `2,140.0h > 2,000h`（`whichever_comes_first = true`） | `CHK-01` 保持绿勾、`CHK-02` 实时标红，裁决 `AUTO_REJECTED`（核定额 `$0.00`） | 拒赔并锁定核定额，仅允许经销商在 15 天内凭换表记录发起 1 次申诉 |
| **60d/200h 返修命中** | 同一 `FixedAsset` + 同一 `Product` 60 天 / 200 小时内重复索赔 | 触发 `FLAG_FOR_HUMAN_REVIEW` / `PENDING_HUMAN_REVIEW` 风险标记 | 强制升级人工复核，禁止一线自动核准 |
| **申诉达 1/1 上限** | 单据已使用 1 次申诉额度后再次提交申诉 | 触发 `MAX_APPEAL_COUNT_EXCEEDED` 硬拦截 | 拒绝再次进入 `APPEALED` 状态，维持终审结论 |
| **R41 迟报拦截 (`45d > 30d`)** | `days_since_repair_completion (45) > claim_submission_window_days (30)` | Fail-Closed 触发 `PENDING_HUMAN_REVIEW`，禁止自动核准 | 阻断自动放款，强制转交人工复核是否具备不可抗力迟报理由 |
| **缺保养记录 (`>500h`)** | `hours_logged (1,842h) > require_maintenance_log_above_hours (500h)` 且 `has_maintenance_log = false` | 触发 `WARRANTY_PM_LOG_GATE = MISSING_PM_LOG`，转 `PENDING_HUMAN_REVIEW` | 阻断自动放款，要求经销商补传 500h 定期保养日志（`fixed_asset_maints`） |
| **OCR 低置信 (`<0.92`)** | 现场铭牌/小时表受泥浆冰霜遮挡，`ocr_min_confidence = 0.78 < 0.92` | 阻断自动免审，强制转 `PENDING_HUMAN_REVIEW` | 弹出人工肉眼核验提示，核对原图后方可继续流转 |
| **应急四眼 + `480km` 差旅封顶** | 命中第 2 条例外策略 `EX_EMERGENCY_NO_PREAUTH`（追加 `$600 > $250`）且往返 `480 km > 400 km` | 同步触发 `PENDING_SECOND_APPROVAL`（`FOUR_EYES_P10`）与差旅里程 `480km → 200km` 计费封顶（核定 `$170`） | 锁死一线签批，自动推送 P10 总监四眼复核并截断超额差旅里程 |
| **高额人工复核 + RMA (`>$1,500` / `>$250`)** | 配件净价 `$1,680 CAD` 超过 `rma_required_above_part_cost ($250)`，且总额 `$1,867.50` 超过 `auto_approve_max_amount ($1,500)` | 阻断自动核准，转 `PENDING_HUMAN_REVIEW`（`FIRST_LINE_P1`），并签发 `rma_required = true` | 要求 P1 人工审核放行，同时联动 P11 强制追回故障旧件验真 |
| **外购件人工拆单 (`Stamford`)** | 故障部件为 `ALTERNATOR · Stamford`（R41 `pass_through_oems`），路由策略为 `MANUAL_SPLIT_CLAIM` | 配件行标记 `PASS_THROUGH [Stamford · MANUAL_SPLIT_CLAIM]`（原厂赔付 `$0`），同步保留并核定整机厂人工 `$187.50 CAD` | 由 P1 核定人工费并拆分电机旧件交由经销商向 Stamford 单独索赔 |
| **15 天申诉窗逾期 (`21d > 15d`)** | 首次申诉（`appeal_count = 0 < 1`）但距拒赔已过去 `21 天 > appeal_window_days (15)` | 确定性引擎返回 `eligible = false · APPEAL_WINDOW_EXPIRED` 硬拦截 | 即使尚余 `1/1` 申诉次数也禁止流转至 `APPEALED`，维持终审拒赔 |
| **缺失 SRT 兜底复核 (`missing_srt`)** | 故障工时行缺少 `standard_repair_times` 基线（`srt_standard_hours = undefined`），申报 `3.0h` 超出兜底上限 `2.0h` | 确定性引擎命中 `FALLBACK_MISSING_SRT_REVIEW` / `APPLY_DEFAULT_CAP_THEN_REVIEW`，自动截断至 `2.0h`（核定 `$550.00 CAD`）并转 `PENDING_HUMAN_REVIEW` | 阻断自动核准并强制人工复核，同时驱动 P4 补建标准工时基线 |

![P1 质保理赔异常路径：极寒例外缺少气象日志被拦截](./assets/02-desktop-p1-warranty-exception-blocked.png)
*图 3-6：切换至「缺气象日志」异常场景后，确定性规则引擎立即标红缺少 `WEATHER_LOG` 必需证据，将极寒额外工时覆写额锁定为 `$0`，防止无据特批。*

![P1 质保理赔异常路径：R41 迟报 45 天超出 30 天窗口被 Fail-Closed 拦截](./assets/28-desktop-warranty-late-submission-blocked.png)
*图 3-7：切换至「迟报 45d > 30d」异常场景后，引擎依据 `claim_submission_window_days = 30` 执行 Fail-Closed 拦截，强制转入 `PENDING_HUMAN_REVIEW` 人工复核。*

![P1 质保理赔异常路径：60 天 / 200 小时内重复返修命中触发升级复核](./assets/42-desktop-warranty-comeback-escalated.png)
*图 3-7a：切换至「60d/200h 返修命中」异常场景后，引擎检索到距上次同部件理赔 `WC-2026-0712` 仅 `38 天 / 145h`（`≤ 60 天 / 200h`），立即触发 `FLAG_FOR_HUMAN_REVIEW` 拦截并转入 `PENDING_HUMAN_REVIEW`，强制升级复核以防重复换件或安装质量隐患。*

![P1 质保理赔异常路径：在库超 12 个月扣减宽限期导致双时钟过保拒赔](./assets/45-desktop-warranty-stock-wait-12m-rejected.png)
*图 3-7b：切换至「超库龄 12m（双时钟过保）」异常场景后，因设备在库停放 `12.0m` 超出 `6.0m` 宽限期，超出的 `6.0m` 倒扣入有效日历时钟（`18.3m + 6.0m = 24.3m > 24.0m`），引擎立即裁决 `AUTO_REJECTED`（核定额 `$0.00`）。*

![P1 质保理赔异常路径：运行超 500h 缺失定期保养记录被规则拦截](./assets/61-desktop-warranty-no-maintenance-log.png)
*图 3-7c：切换至「缺保养记录 >500h」后，引擎校验 `hours_logged (1,842h) > 500h` 且 `has_maintenance_log = false`，顶部 `CHK-04` 实时标红并触发 `MISSING_PM_LOG` 拦截，转入 `PENDING_HUMAN_REVIEW`。*

![P1 质保理赔异常路径：小时表 OCR 置信度 0.78 低于 0.92 阈值转人工复核](./assets/62-desktop-warranty-low-ocr-confidence.png)
*图 3-7d：切换至「OCR 低置信 <0.92」后，顶部 `CHK-02` 实时标红，因 `ocr_min_confidence = 0.78 < 0.92`，确定性引擎阻断自动免审并强制转交 P1 人工肉眼核验原图。*

![P1 质保理赔升级路径：EX_EMERGENCY_NO_PREAUTH 触发 P10 四眼复核并叠加 480km 差旅里程封顶截断](./assets/63-desktop-warranty-emergency-foureyes-480km.png)
*图 3-7e：切换至「应急四眼 + 480km 封顶」后，引擎同时命中第 2 条显式例外策略 `EX_EMERGENCY_NO_PREAUTH`（`$600 > $250` 升级 `PENDING_SECOND_APPROVAL · FOUR_EYES_P10`）与往返 `480 km > 400 km` 差旅里程封顶截断（核定 `$170`）。*

![P1 质保理赔升级路径：高额索赔超出 $1,500 自动核准上限并触发 $250 旧件 RMA 强制返厂](./assets/69-desktop-p1-high-value-cap-rma.png)
*图 3-7f：切换至「高额人工复核 + RMA」后，因总核定额 `$1,867.50 > $1,500.00`（`auto_approve_max_amount`）且配件净价 `$1,680.00 > $250.00`（`rma_required_above_part_cost`），引擎同步阻断自动核准（转 `PENDING_HUMAN_REVIEW`）并签发 `rma_required = true` 强制旧件返厂标记。*

![P1 质保理赔分账路径：Stamford 外购发电机 MANUAL_SPLIT_CLAIM 人工拆单](./assets/70-desktop-p1-stamford-manual-split.png)
*图 3-7g：切换至「Stamford 人工拆单」后，引擎命中 R41 `pass_through_oems[ALTERNATOR · Stamford]`（`MANUAL_SPLIT_CLAIM`），将外购发电机配件行标为穿透 `$0`（不计入整机厂赔付），同时独立核定保留人工费 `$187.50 CAD`。*

- **混合行项部分核准（`PARTIALLY_APPROVED` · `claim_line_items` 独立裁决）**：当同一张理赔单同时申报在保核心件（如 `ST-4420-12V` 启动马达）与易损件黑名单耗材（如 `FLT-G100-PM500` 机油滤芯）时，确定性引擎对 `claim_line_items` 逐行独立裁决——行 1 `LINE_APPROVED (+$607.50 CAD)`、行 2 `LINE_REJECTED · WEAR_AND_TEAR_EXCLUDED ($0.00 CAD)`，整单输出 **`PARTIALLY_APPROVED`** 净核定 `$607.50 CAD`，避免因单条耗材误报导致整单驳回重提。

![P1 质保理赔混合行项部分核准 PARTIALLY_APPROVED 分行裁决视图](./assets/130-desktop-p1-partially-approved-mixed-lines.png)
*图 3-7g2：P1 混合行项部分核准态（`verdict = PARTIALLY_APPROVED`）——展示 `ST-4420-12V` 放行与 `FLT-G100-PM500` 命中 `WEAR_AND_TEAR_EXCLUDED` 独立拒赔的同单分行裁决。*

- **缺失 SRT 标准工时兜底复核（`FALLBACK_MISSING_SRT_REVIEW`）**：当报修工时行未命中 `standard_repair_times`（例如新部件或未建模子件申报 `3.0h`），确定性引擎执行 `APPLY_DEFAULT_CAP_THEN_REVIEW` 策略，按协议兜底上限 `2.0h` 截断计算（`$550.00 CAD`）并强制转入 `PENDING_HUMAN_REVIEW`，确保确定性规则引擎 14/14 全部边界分支在工作台实时可见。

![P1 质保理赔异常路径：缺失 SRT 标准工时触发 FALLBACK_MISSING_SRT_REVIEW 兜底上限复核](./assets/148-desktop-warranty-missing-srt-fallback.png)
*图 3-7g3：切换至「缺失 SRT 兜底」模式后，确定性引擎实时命中 `FALLBACK_MISSING_SRT_REVIEW`，按 `2.0h` 兜底封顶核定 `$550.00 CAD` 并转交 `PENDING_HUMAN_REVIEW` 人工复核。*

![P1 质保理赔异常路径：小时表运行 2,140h 超出 2,000h 上限按先到为准过保拒赔](./assets/72-desktop-p1-hours-clock-expired.png)
*图 3-7h：切换至「超工时 2,140h (小时过保)」后，日历时钟（`18.3m ≤ 24.0m`）保持 `CHK-01` 绿勾，而运行小时 `2,140.0h > 2,000h` 触发 `whichever_comes_first = true`，`CHK-02` 实时标红并裁决 `AUTO_REJECTED`（核定额 `$0.00`），与图 3-7b 日历超库龄过保构成双维时钟的完整双态闭环。*

## 3.4 15 天申诉窗口与 `APPEALED` 单次申诉机制

当理赔单因易损件排除（如 `WC-2026-0899` 空气滤芯）、缺保养记录或超期被系统判定为 `AUTO_REJECTED` 后，协议允许经销商在 **15 个自然日内** 发起 **最多 1 次** 申诉（`max_appeal_count = 1`）：

1. **首次申诉受理（Happy Path）**：经销商在 15 天窗口内补充保养记录或异常工况证据并点击「发起申诉」，单据状态正式切换为 **`APPEALED`**（`1 / 1`），系统开放审核员二次复审视角。
2. **数据库层防篡改保护**：当状态跃迁为 `APPEALED` 时，PostgreSQL 触发器 `guard_warranty_claim_dealer_mutation()` 与离散 RLS 策略**仅放行向 `data_resources` 追加补充证据**（如补交 `MAINTENANCE_LOG` 保养记录），严格禁止经销商修改 `claim_line_items` 的申报金额、数量或故障代码。
3. **超次与超窗双维度硬拦截（Exception Paths）**：
   - 若同一单据已消耗 `1 / 1` 申诉次数，再次点击申诉或由外部 MCP Agent 调用 `fieldtwin_prepare_claim_appeal_packet` 均会触发 `MAX_APPEAL_COUNT_EXCEEDED` 硬拦截；
   - 若虽为首次申诉（`0 / 1`），但距拒赔已超过 `15` 个自然日（例如 `21d > 15d`），引擎同样返回 `APPEAL_WINDOW_EXPIRED` 硬拦截，禁止重新开启理赔流程。

![空气滤芯易损件拒赔后首次申诉进入 APPEALED 重审态](./assets/25-desktop-warranty-filter-appeal-filed.png)
*图 3-8：空气滤芯易损件拒赔单（`WC-2026-0899`）在 15 天窗口内发起首次申诉，实时进入 `APPEALED` 重审状态并锁定补充证据边界。*

![P1 质保理赔异常路径：二次申诉达到 1/1 上限被拦截](./assets/03-desktop-p1-warranty-appeal.png)
*图 3-9：当对已申诉单据尝试发起二次申诉时，确定性引擎返回 `MAX_APPEAL_COUNT_EXCEEDED` 拦截提示，锁死申诉入口。*

![P1 质保理赔异常路径：首次申诉超出 15 天窗口被 APPEAL_WINDOW_EXPIRED 硬拦截](./assets/71-desktop-p1-appeal-window-expired.png)
*图 3-9a：即使尚未消耗首次申诉额度（`appeal_count = 0`），只要距拒赔通知超过 `15` 个自然日（演示 `21d > 15d`），引擎即返回 `eligible = false · APPEAL_WINDOW_EXPIRED` 硬拦截。*

## 3.5 超 `$250 CAD` 四眼复核（P10 质保总监工作台）

一线理赔经理（P1）的特批上限硬编码为 `≤ $250 CAD`。一旦极寒拆卸、紧急空运或高危返修导致的覆写金额超过 `$250 CAD`，系统自动锁定一线签批按钮，并将单据推送至 **P10 质保与渠道总监**（`/role/director`）：

- **四眼硬约束**：数据库与引擎双重校验 `second_approved_by_user_login_id ≠ reviewed_by_user_login_id`，同一人绝不可既做初审又做复核。
- **三态审核操作**：P10 可对升级单据执行 **`待复核 (PENDING)` → `核准特批 (APPROVED)`** 或 **`驳回要求补证 (REJECTED_NEEDS_EVIDENCE)`**；驳回后单据自动回退并记录不可变的驳回原因与证据缺口清单。

![P10 质保总监四眼复核工作台（初始态：待二线复核 PENDING）](./assets/95-desktop-p10-director-pending.png)
*图 3-10：P10 质保总监四眼复核队列初始态（`待二线复核`），展示超阈值例外单 `OVR-2026-0118` 与 `P10 ≠ P1 · PASS` 约束预检。*

![P10 质保总监四眼复核工作台（Happy Path：二线核准通过）](./assets/46-desktop-p10-director-approved.png)
*图 3-10a：P10 质保总监四眼复核 Happy Path——校验 `P10 ≠ P1 · PASS` 后点击「总监复核通过」，单据跃迁为 `二线已核准`，正式放行超 `$250 CAD` 例外覆写。*

![P10 质保总监四眼复核工作台（Exception Path：驳回要求补证）](./assets/11-desktop-p10-director-foureyes.png)
*图 3-10b：P10 质保总监四眼复核 Exception Path——点击「驳回要求补证」后退回一线 P1，提示补交 `EMERGENCY_DISPATCH_LOG` 并落盘只追加审计流水。*

- **四眼自批硬拦截与申诉仲裁（Exception Path）**：若一线初审人（如 `elena.vance`）试图以同一身份执行二线复核，PostgreSQL 强约束 `chk_override_four_eyes` 直接返回 `SQLSTATE 23514 / HTTP 409` 并锁定签批按钮；对于经销商在 15 天窗口内发起的 `APPEALED` 争议单（如 `APPEAL-2026-0042 · #WC-2026-0874`），P10 可基于只追加的补充证据执行「仲裁改判特批」或「维持原驳回」，原始 `claim_line_items` 严禁篡改。

![P10 四眼原则自批硬拦截与 APPEALED 争议申诉仲裁](./assets/103-p10-four-eyes-self-sign-blocked.png)
*图 3-10c：P10 质保总监双异常路径实机验证——顶部触发 `chk_override_four_eyes`（`SQLSTATE 23514`、`P1 == P1 · BLOCKED BY DB`）强制锁死签批按钮；下方针对 `APPEAL-2026-0042` 完成「仲裁改判特批」并保留只追加证据护栏。*

- **在管设备池故障率突增升级批次召回（`P10 → P4 → P5/P6` 跨角色闭环）**：当 P10 监控到特定批次关键部件（如 `KB-V3800-FR09` · 批次 `LOT-KB-2026-Q3-088`）近 90 天故障率飙升至 **`14.2% > 5.0%`** 质量警戒线时，一键点击升级推送至 P4 售后工程发起批次召回通告 **`FSB-2026-014`**（精准命中 14 台受影响机组，见第 04 章图 4-4），形成「理赔聚合预警 → 工程召回建单 → 经销商/技师闭环整改」的端到端质量治理链路。

![P10 监控在管设备池故障率突增并一键升级推送至 P4 发起批次召回 FSB-2026-014](./assets/135-desktop-p10-fleet-spike-recall-escalation.png)
*图 3-10d：P10 → P4 跨角色召回升级实机验证——展示 `failure_rate_90d = 14.2% > 5.0%` 与 `batch = LOT-KB-2026-Q3-088 · affected_units = 14` 一键推送至 P4 发起 `FSB-2026-014`（`closed_loop = P10 → P4 → P5/P6`）。*

- **过保 50/50 商业善意分摊特批（`POLICY_GOODWILL_50_50` · 人类总监 vs. AI 铁律边界）**：对于刚过保的战略客户机组（如 `PH-G100-2024-77210 · 25.4m > 24.0m`），确定性规则引擎严格输出 `AUTO_REJECTED` 且**禁止 AI Agent 自创善意例外（`EX_AGENT_INVENTED_GOODWILL BLOCKED`）**；但 P10 人类总监可点击 **「审批过保 50/50 商业善意分摊」**，经 `claim_adjudication_overrides`（强制 `second_approved_by ≠ P1`）签发 `50/50` 商业善意分摊——配件由 OEM 承担 `$483.00 CAD`、人工由经销商自担（`$0 OEM`），全过程不可篡改留痕。

![P10 质保总监审批过保 50/50 商业善意分摊特批与 AI 越权拦截对比](./assets/140-desktop-p10-policy-goodwill-50-50.png)
*图 3-10e：P10 人类总监商业善意特批态（`POLICY_GOODWILL_50_50 · HUMAN DIRECTOR OVERRIDE`）——在 `EX_AGENT_INVENTED_GOODWILL BLOCKED` 铁律前提下，由人类总监通过 `claim_adjudication_overrides` 签发 `OEM $483.00 CAD / dealer labor $0 OEM` 50/50 分摊。*

- **经销商异常理赔舞弊稽查与合规冻结（`AUDIT-2026-0419 · COMPLIANCE_HOLD` Exception Path）**：当系统检测到单一经销商短期内重复出现 `SN_MISMATCH`（2 次序列号调包）与 `NON_OEM_PART`（1 次非原厂副厂件）高危异常时，P10 可在四眼工作台顶部开启稽查专案 **`AUDIT-2026-0419`** 并一键激活 **`COMPLIANCE_HOLD`**——立即暂停该经销商所有贷项单自动放款（`credit_memo_auto_disbursement = PAUSED`）、强制将待审理赔转入 `P10_COMPLIANCE` 四眼稽查队列；待整改核查通过后，再点击 **「解除冻结（审计通过）」** 恢复至 `CLEARED`。

![P10 质保总监经销商合规冻结与舞弊审计调查专案 AUDIT-2026-0419](./assets/169-desktop-p10-compliance-hold-audit.png)
*图 3-10f：P10 舞弊稽查与合规冻结 Exception Path——展示 `AUDIT-2026-0419 (COMPLIANCE_HOLD)` 暂停自动贷项放款并强制转入四眼合规审计队列。*
