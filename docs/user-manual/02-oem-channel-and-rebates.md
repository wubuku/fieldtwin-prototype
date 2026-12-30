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

### 异常路径：AI 尝试绕过人工直接激活协议与独家区域 GiST 冲突拦截
- **AI 越权直激拦截**：若内置或外部 Agent 调用 `fieldtwin_prepare_agreement_draft_diff` 时传入 `requested_status: "ACTIVE"`，确定性引擎直接抛出 `FORBIDDEN_DIRECT_ACTIVATION`，拒绝落库并记录审计日志（见第 01 章图 1-2）。
- **独家区域 / 有效期重叠硬拦截（`EXCLUDE USING gist`）**：当 P2 试图在同一省份/大区（如 `CA-AB`）与重叠有效期（`2026-07-01 ~ 2026-12-31`）为竞品经销商（如 *NorthStar Oilfield Rentals*）签批生效另一份 `EXCLUSIVE` 协议时，PostgreSQL `agreements × agreement_geographical_appls` 排他约束直接返回 `SQLSTATE 23P01` 硬拦截，保护现有 PowerHaus 独家区域权益。

![P2 独家区域与有效期重叠触发 PostgreSQL EXCLUDE USING gist 硬拦截](./assets/109-desktop-p2-gist-territory-conflict.png)
*图 2-1b：P2 独家区域冲突 Exception Path——触发 `EXCLUDE USING gist (SQLSTATE 23P01)` 拦截竞品在 `CA-AB` 重叠有效期内的独家协议激活。*

- **经销商 WCB/COR 油田安全资质过期合规冻结（`party_identifications · COMPLIANCE_HOLD`）**：阿尔伯塔油田要求所有授权经销商持续保有有效 WCB 清关与 COR 安全认证（记录于 `party_identifications`，带 `thru_date` 有效期）。当某经销商证书过期（如 *PrairieLine Field Power* 的 `WCB-AB-884120` 于 `2026-12-15` 失效）时，系统自动触发 `COMPLIANCE_HOLD`，同步冻结新派工权限（`dispatch_frozen = true`）并暂缓 Q4 返利放款（`q4_rebate_payout = HELD`），直至上传新证后解除。

![P2 经销商 WCB 安全资质过期触发合规冻结 COMPLIANCE_HOLD](./assets/127-desktop-p2-wcb-compliance-hold.png)
*图 2-1c：P2 合规异常路径——`party_identifications` 检测到 `WCB-AB-884120` 过期（`thru_date < CURRENT_DATE`），自动冻结新派工并暂缓 Q4 返利放款。*

- **标准化质保政策模板复用与 FY27 年度配额原子绑定（`warranty_policy_templates × annual_quotas`）**：续签新财年协议时，P2 可在顶部点击 **「演示质保政策模板 + FY27 配额绑定」**，一键复用标准油田极寒质保模板 `TPL-OILFIELD-ARCTIC-24M-2000H`（`24m / 2,000h / -25°C / 6m 库存宽限`），并原子绑定 `FY27 annual_quotas`（`$1,800,000 CAD · 20 台整机`）与 `agreement_product_appls`（3 款主销 SKU），杜绝人工重复录入条款漂移。

![P2 复用标准质保政策模板并原子绑定 FY27 年度配额](./assets/144-desktop-p2-warranty-template-quota-bind.png)
*图 2-1d：P2 政策模板复用态——展示 `warranty_policy_templates (TPL-OILFIELD-ARCTIC-24M-2000H)` 与 `FY27 annual_quotas ($1,800,000 CAD · 20 台整机)` 原子绑定面板。*

- **时态价目表与多层级价格隔离管理（`product_prices` · `from_date` / `thru_date`）**：P2 可点击顶部 **「查看时态价目表 (`product_prices`)」** 检视 `2026-01-01 ~ 2026-12-31 · CAD` 时态生效价目：包含整机 `G100-T4F`（`LIST_PRICE $52,000.00` / `DEALER_NET $42,500.00` / `OEM_INTERNAL_COST [RLS_OEM_ONLY]`）与高值核心件 `ST-4420-12V`（`LIST_PRICE $480.00` / `DEALER_NET $420.00` / `WARRANTY_REIMB_RATE $483.00 (+15% parts_markup_pct)`），同时通过 RLS 严格隔离原厂内部成本价不向经销商泄露。

![P2 时态价目表 product_prices 与多层级价格隔离视图](./assets/153-desktop-p2-temporal-pricebook.png)
*图 2-1e：P2 时态价目表视图——展示 `product_prices`（`2026-01-01..2026-12-31 · CAD`）的 `LIST_PRICE`、`DEALER_NET`、`WARRANTY_REIMB_RATE (+15%)` 及 `OEM_INTERNAL_COST [RLS_OEM_ONLY]` 隔离边界。*

## 2.2 管辖大区配额看板与 30 天宽限期预警（Exception Path）

P2 渠道销售总监仅能看到其管辖大区（例如 `AB / BC / SK`）的独家代理商数据（受 PostgreSQL `FORCE RLS` 区域隔离保护）：

- **健康超额**：如 *Northern Ridge Fleet Services*（YTD 净采购额 `$1,910,000 CAD` / 年度配额 `$1,600,000 CAD`，进度 `119.4%`），已锁死第 3 档返利。
- **临近返利悬崖**：如 *PowerHaus Equipment Rentals*（YTD 净额 `$1,420,000 CAD`，距第 3 档 `$1,500,000 CAD` 悬崖仅差 `$80,000 CAD`），系统高亮橙色提醒，支持一键跳转至「返利推演器」开展 Q4 催单。
- **低于配额节奏（异常路径）**：如 *PrairieLine Field Power*（YTD 净额 `$640,000 CAD` / 年度配额 `$1,200,000 CAD`，仅 `53.3%`），触发独家经销权违约风险。P2 可在看板中点击 **「发起 30 天宽限期」**，系统自动签发 `已发 30 天宽限函`（对应 DDL `agreements.cure_period` 规则），并在宽限期决策面板中提供两条确定性处置路径：
  - **`Buy-up` 差额保底（维持 `EXCLUSIVE`）**：经销商在 30 天内补单或支付差额保底，保留区域独家代理权；
  - **逾期未履约降级（`REVOKE_EXCLUSIVITY → NON_EXCLUSIVE` + `FORFEIT_ANNUAL_REBATE`）**：依据协议 `non_compliance_actions` 条款，自动将协议 `exclusivity_type` 降级为 `NON_EXCLUSIVE` 并取消年度追溯返利资格，同时遵循职责分离（SoD）提示法务/商务独立复核。

![P2 渠道销售总监经销协议版本与年度配额预警看板](./assets/05-desktop-p2-channel-quota.png)
*图 2-1：P2 渠道销售总监工作台，展示 `AGR-CA-2026-PH01 v2.2` 已完成 `PROVENANCE_VERIFIED` 待人工签批激活，以及下方 PrairieLine Field Power 已触发 `已发 30 天宽限函` 状态。*

![P2 渠道总监协议条款溯源已核验并解锁人工激活闸门（PROVENANCE_VERIFIED）](./assets/98-desktop-p2-provenance-verified-gate.png)
*图 2-1b：点击「1. 核验溯源条款」后，`AGR-CA-2026-PH01 v2.2` 进入 `PROVENANCE_VERIFIED` 中间闸门态并解锁「2. 人工签批激活 (ACTIVE)」按钮，与 `DRAFT`（图 2-1）及激活后 `ACTIVE / SUPERSEDED`（图 2-2）构成协议版本发布 3/3 完整状态机。*

![P2 宽限期 Buy-up 差额保底维持 EXCLUSIVE 与年度返利资格](./assets/76-desktop-p2-cure-period-buyup.png)
*图 2-1b：P2 宽限期履约处置 Happy Path——点击「Buy-up 差额保底（维持 EXCLUSIVE）」后，系统依据 `allow_buy_up = true` 与 `buy_up_penalty_pct = 100%` 确认 `$560,000.00 CAD` 差额补足，呈现绿色 `BUY-UP COMMITTED · 协议维持 EXCLUSIVE` 横幅并保留年度返利资格。*

![P2 宽限期逾期未履约降级：REVOKE_EXCLUSIVITY 降级为 NON_EXCLUSIVE 并取消年度返利](./assets/65-desktop-p2-cure-period-revoked.png)
*图 2-1c：P2 宽限期逾期处置 Exception Path——点击「逾期未履约降级」后，系统明确展示 `NON_EXCLUSIVE` 降级横幅与 `REVOKE_EXCLUSIVITY` / `FORFEIT_ANNUAL_REBATE` 合同影响摘要。*

- **经销商协议终止与孤儿在管设备池无中断交接（`agreements.status = TERMINATED` → `party_fixed_asset_assignments` Exception Path）**：当某区域经销商因严重违约或退出市场而终止经销协议（如 *Apex Oilfield Equipment Ltd.*，`AGR-CA-2026-APEX-01`）时，P2 点击 **「模拟经销商解约与孤儿设备交接」**，系统自动识别其名下 **14 台在保在管设备（`fixed_assets`）** 与 **3 笔未结理赔 / 1 笔未结 RMA**，支持一键指定继任托管方（区域继任经销商 **Northern Ridge Fleet Services** 或 **OEM Direct Warranty Desk** 原厂直管兜底），以 Append-Only 方式批量追加 `party_fixed_asset_assignments` 归属记录并无缝转交未结单据，确保终端油田用户的 24 月 / 2,000h 质保时钟 **零中断（`0 warranty blackout`）**。

![P2 经销商协议终止与 14 台孤儿在管设备池无中断交接至继任托管方](./assets/158-desktop-p2-dealer-termination-orphan-handoff.png)
*图 2-1f：P2 经销商解约与孤儿在管设备池交接 Exception Path——协议终止（`DEALER_TERMINATED`）后选择 `Northern Ridge Fleet Services` 托管，14 台在保设备与 3 笔理赔 / 1 笔 RMA 无缝转交，终端用户质保零中断且只追加审计留痕。*

- **区域不可抗力与极寒野火批量豁免声明（`FM-2026-AB-COLD` · `FORCE_MAJEURE_ACTIVE` Exception Path）**：北美油田突发野火疏散或 `-45°C` 极端冻灾道路管制时，P2 点击 **「声明区域不可抗力豁免」** 即可对 `CA-AB` 全区授权经销商一键启用确定性批量宽限——将索赔提交窗口（`claim_submission_window_days`）与旧件 RMA 退回窗口同步由 `30d` 展期至 `60d`，并暂停 30 天宽限期违约罚则（`cure_period_penalty: PAUSED`），同时以 Append-Only 方式写入 `agreement_terms` 审计覆写记录。

![P2 声明 CA-AB 区域不可抗力与极寒野火批量豁免 FM-2026-AB-COLD](./assets/163-desktop-p2-force-majeure-waiver.png)
*图 2-1g：P2 区域不可抗力豁免 Exception Path——激活 `FM-2026-AB-COLD (Wildfire / -45°C Road Ban)` 后，`CA-AB` 全区索赔与 RMA 窗口统一展期 `30d → 60d` 且暂停宽限期罚则（`append_only=true`）。*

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

3. **大客户直采例外条款（House Account Carve-out）折算演练**：
   - 北美跨国油气巨头（如 Suncor）常绕过区域经销商直接向原厂采购设备。在推演台开启 **「大客户直采折算演练（`$400,000 CAD`）」** 开关后，确定性引擎同步执行三条硬口径：
     - **配额折算（`50%`）**：按 `house_account_attainment_credit_pct = 50%` 折算 `+$200,000 CAD` 计入 PowerHaus 年度独家配额（达成率由 `78.9%` 跃升至 `90.0%`）；
     - **排除返利基数（`EXCLUDED`）**：依据 `exclude_house_accounts_from_rebate = true`，直采订单严格不计入经销商阶梯返利基数（返利基数维持 `$1,420,000 CAD`、档位保持第 2 档 `4.0%`，防止误触发返利跳档）；
     - **区域售后支持分佣（`3.0%`）**：按 `house_account_commission_pct = 3.0%` 自动计提 `$12,000 CAD` 区域服务分佣（对应财务 `settlement_documents` 的 `HOUSE_ACCOUNT_COMMISSION` 凭证类型）。

![阶梯返利与配额推演器：大客户直采 Carve-out 50% 配额折算、排除返利基数与 3.0% 服务分佣](./assets/64-desktop-rebate-house-account-carveout.png)
*图 2-5：House Account Carve-out 演练——开启 Suncor `$400,000 CAD` 直采开关后，年度配额折算 `+$200,000`（`78.9% → 90.0%`），返利基数严格排除保持第 2 档，并自动计提 `3.0%`（`$12,000 CAD`）区域服务分佣。*

4. **超额累进（`INCREMENTAL`）算法对比与「达额缺台」双条件门控（`min_units` Gate）**：
   - 在顶部模式切换栏点击 **「超额累进 (`INCREMENTAL`)」**，推演台实时切换为分段超额累进算法（第 1 档 `$750K × 2.0%` + 第 2 档超额部分 `× 4.0%`），并与 `CLIFF_RETROACTIVE` 同步展示精确差额（`较超额累进多得返利：$15,000.00 CAD`）。
   - 同时点击 **「模拟达额缺台 (`18<20台`)」**，向台账注入高单价机型置换单（`INV-2026-1599 (SIM)`：`+$120,000 CAD / -5 台`），使年度净采购额达到 **`$1,540,000.00 CAD`**（已跨越第 3 档 `$1,500,000` 金额门槛），但累计整机台数仅 **`18 台 < 20 台`**（`min_units` 硬门控未达标）。确定性引擎自动将经销商锁定在 **第 2 档（`4.0%` · 超额累进应计 `$46,600.00 CAD`）**，并高亮提示 **`金额已达标，仍需补齐 2 台整机解锁下一档`**（`nextTierUnitsDelta = 2`），防止仅靠少数高价单机绕过整机铺货考核。

![阶梯返利推演器：超额累进 INCREMENTAL 与达额缺台 min_units 门控拦截](./assets/73-desktop-rebate-incremental-units-shortfall.png)
*图 2-6：`INCREMENTAL` 超额累进与 `min_units` 台数双门控——即使年度净采购额 `$1,540,000 CAD` 已越过 `$1.50M` 门槛，因累计仅 `18 < 20 台`，系统仍锁定第 2 档（`4.0%`，超额累进应计 `$46,600.00 CAD`）并明确提示 `仍需补齐 2 台整机解锁下一档`。*

5. **独家代理治理条款、`AgreementProductAppl` SKU 资格与可执行规则 JSON 实时审计**：
   - 在推演台底部「独家代理治理条款与例外口径」卡片中，业务与法务人员可直接核对三大硬口径（大客户直采 `50%` 计入配额 / `3%` 分佣 / 返利剔除、最低常备备件 `$84.2K / $75K CAD` 达标状态、30 天宽限期 `100%` 补差保独家），以及基于 V5.4 `AgreementProductAppl` 的协议版本 SKU 专属净价与返利资格清单（如 `G100-T4F` `$38,500 CAD` 计入返利、`BF-4LTHB7P` `$29,800 CAD` 计入返利、`DEMO_UNIT` 展车剔除返利）。
   - 点击右上角 **「可执行规则 JSON」** 按钮，即可就地展开与当前推演器实时联动的 **Schema `v1.1.0` 完整可执行规则 JSON**（含 `source_document_sha256`、`tier_calc_method`、`tiers`、`exclusivity_quota` 与 `warranty_policy`），实现「纸面合同条款 ↔ 结构化可执行规则 ↔ 实时推演结果」三方 100% 透明可审计。

![返利治理卡片与实时可执行规则 Schema v1.1.0 JSON 审计面板](./assets/84-desktop-rebate-rule-json-audit.png)
*图 2-7：点击「可执行规则 JSON」展开的实时审计视图——上方呈现独家代理治理条款与 `AgreementProductAppl`（`G100-T4F` / `BF-4LTHB7P` / `DEMO_UNIT`）SKU 净价与返利资格，下方实时输出带 `source_document_sha256` 指纹的 Schema `v1.1.0` 可执行规则 JSON。*

- **跨角色组织隔离视角（P7 经销商老板 / P12 财务 / P3 原厂财务访问 `/rebates`）**：当经销商老板（P7）或财务主管（P12）进入 `/rebates` 进行补单与退货推演时，页面顶部自动弹出琥珀色 **`DEALER RLS · READ-ONLY`** 隔离横幅，明确限定仅可见本组织（PowerHaus）签约条款与自有采购台账，允许自由试算但严禁修改协议规则或签发贷项单。

![P7 经销商老板在 /rebates 页面的本组织 RLS 只读沙盒视角](./assets/94-desktop-p7-rebates-dealer-sandbox.png)
*图 2-6a：经销商老板（P7）访问 `/rebates` 时的 `DEALER RLS · READ-ONLY` 本组织只读沙盒视图，与原厂渠道总监（P2）全局管理视图形成清晰的租户组织边界。*

![P3 财务结算与对账经理在 /rebates 页面的 FINANCE AUDIT 返利预提审计视角](./assets/143-desktop-p3-rebates-finance-audit.png)
*图 2-6b：财务结算与对账经理（P3）访问 `/rebates` 时的 `FINANCE AUDIT` 审计视图，用于核对 FY26 返利计提基数、退货红字冲销 `DEBIT_MEMO` 与 ERP Outbox 入账口径。*
