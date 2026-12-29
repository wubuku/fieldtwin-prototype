# FieldTwin 空杯架构评审：真实缺口分析与补全方案（R33）

> **Purpose**: 以「空杯心态」对照 [业务背景与需求原点](../业务背景.md)，剥离「已超前沉淀的 OFBiz 资产（不急于裁剪）」，聚焦评审当前 V5.2 架构与数据模型中**真正缺失、会直接卡住原始需求落地的三大核心缺口**，并给出可直接落地的表结构、JSON Schema 与状态机补全方案。
> **Baseline**: `fieldtwin-prototype` `main`（V5.2 / R32：78 表、77/77 读写分离 `FORCE RLS`、308 策略、11 只追加账本、11 表 `row_version` 乐观锁）。
> **Status**: Architecture Gap Analysis & Remediation Design（在完整保留 V5.2 78 表基线的前提下增量补齐缺口）。

---

## 1. 评审结论：区分「已有超前沉淀」与「真正缺口」

对照原始需求（「通过 Agent 管理北美油田和工地设备经销，如 PowerHaus」），当前 V5.2 架构呈现明显的不对称：

- **已覆盖与超前沉淀（无需裁剪，保持原样）**：单台序列号台账、双维度在保与库存宽限期、自持租赁池启保、外购核心件行项目级穿透追偿、SRT 与协议费率、极寒覆写四眼原则、双向 RMA、Credit/Debit Memo、超额/悬崖阶梯返利、77/77 读写分离 `FORCE RLS` 以及 OFBiz 精细仓储/派工/发运表均已完成规范设计。多做出来的 OFBiz 能力属于中长期资产储备，先保留在基线中即可，不必急于裁剪。
- **真正缺失、必须重点补全的三大缺口**：
  1. **缺口一：Agent 运行态编排、合同条款级溯源（Clause Provenance）与确定性规则引擎执行层** — 需求第一句话是「通过 Agent 管理」，但目前仅有前端模拟视图与静态字段，缺少真正承接 AI 认知层运转与人机审校的后端模型和运行闭环。
  2. **缺口二：上游外部数据源接入、清洗对账与 ERP 双向同步层（Excel / CSV / Email / NetSuite / QuickBooks）** — 原始需求第 5 问明确指向客户的真实数据源现状，但当前架构只有孤立的外部编号字段，缺少数据进出通道与对账异常处理机制。
  3. **缺口三：业务规则 Schema 与状态机中的 5 处真实业务口径缝隙** — 整机与备件独立双阶梯、拒赔后申诉重审（Appeal）、短期返修（Comeback）防重、北美春季解冻期季节性考核权重，以及「何时允许例外」的显式规则化（`exception_policies[]`）。

---

## 2. 原始需求 vs. 当前架构逐项覆盖矩阵

| 原始需求维度 | 覆盖状态 | 当前基线依据 | 真实缺口定位 |
| :--- | :--- | :--- | :--- |
| 单台序列号（SN）全生命周期台账 | ✅ 已满足 | `fixed_assets` / `fixed_asset_meters` / `asset_warranty_coverages` | 无缺口 |
| 机型级 3D 爆炸图与四层语义绑定 | ✅ 已验证 PoC | 桌面/移动原生 Three.js + `product-twin-poc` `.zip` 契约 | 工程接入即可，无设计缺口 |
| 累计阶梯折扣（Off-invoice / Rebate，超额 / 追溯） | ⚠️ 有口径缝隙 | `03-rule-engine-agreement-schema.json`、`sales_transactions` | **缺口 3.1**：单协议无法同时表达「整机一套阶梯 + 备件另一套独立阶梯」 |
| 独家代理年度考核（宽限期 / 补单 / 大客户直采） | ⚠️ 有口径缝隙 | `annual_quotas`、`exclusivity_quota` Schema | **缺口 3.4**：`AT_RISK` 预警按线性 `pro-rata` 判定，未适配北美春季解冻期季节波动 |
| 质保与人工费审批（双时钟 / 穿透 / SRT / 覆写 / RMA） | ⚠️ 有口径缝隙 | `warranty_claims`、`claim_line_items`、`claim_adjudication_overrides` | **缺口 3.2**：拒赔被锁死为不可逆终态，缺申诉重审；**缺口 3.3**：缺短期返修（Comeback）防重 |
| **AI Agent 认知层 × 确定性规则引擎执行** | ❌ **核心缺口** | 仅前端 Mock + 纸面 5 个 REST 草案 | **缺口 1**：缺合同条款级溯源、缺异步 Agent 运行审计与人工纠偏闭环、缺可执行规则引擎后端 |
| **上游数据源接入与 ERP 对账（Excel / Email / ERP）** | ❌ **核心缺口** | 仅预留 `erp_doc_no` / `erp_sync_status` 等孤立字段 | **缺口 2**：缺批量导入暂存与清洗对账层、缺凭证回写 Outbox 与失败重试机制 |

---

## 3. 缺口一：Agent 运行态编排、条款级溯源与确定性引擎

### 3.0 不可动摇的架构铁律：Agent 负责「审核前代做」，确定性规则负责「裁决与例外边界」，传统 GUI 负责「人审与兜底」

在讨论「通过 Agent 管理」之前，必须把 **Agent、确定性规则、人工审核与传统 GUI** 的四方边界钉死为全仓第一原则：

1. **Agent 的定位是「审核前的代做引擎 + 交互入口」**：Agent 依靠推理整理非结构化数据、编译规则草稿、准备证据包并调用后端工具，**代替人在传统 GUI 上反复点击、录入与拖放**——这正是 Agent 提升体验的最大价值。日后既可在 App 内置自然语言对话 Agent，也可提供标准 **MCP Server** 方便 Codex 等外部 Agent 安全接入。
2. **Agent 永远不能替代确定性「规则」，更不能靠推理覆盖规则**：阶梯返利、年度考核、双维度在保判定、SRT 工时截断与赔付核算全部由版本化、强类型、可 100% 重放的确定性规则引擎执行；任何内部或外部 Agent 都只能调用确定性引擎，绝不能绕过或改写计算结论。
3. **「什么时候可以例外」本身也是确定性规则的一部分**：真实业务中的例外（如 `-28°C` 极寒螺栓锈死超 SRT 工时、宽限期补单、拒赔后申诉重审），其合法类型、触发前置条件、必需证据、单次工时/金额封顶、一线授权阈值与二线四眼复核门槛，全部必须显式建模在确定性规则 Schema 与数据库约束中。Agent 只能提议匹配某条已声明的例外规则，**绝不能靠推理自行发明或覆盖例外边界**。
4. **「审核签批」保留给人，传统 GUI 作为「Agent 失效时的兜底操作界面」**：Agent 把**审核前**的所有准备工作都代做好，但协议规则激活、超阈值覆写、财务凭证签发等关键门禁仍必须由**人来审核确认**。理论上，系统应始终保留一套共享同一确定性 API 与规则校验的传统 GUI——既承载人机审校（条款原文溯源 + Diff 确认），也作为 **Agent 失效、低置信度或异常时的兜底操作界面**；只是随着 Agent 能力日趋成熟，用户日常会越来越少需要手工去操作这套传统 GUI。

### 3.1 为什么这是最核心的缺口？

正是因为必须坚守上述铁律——「**Agent 负责看懂与交互，确定性代码负责裁决与算准（含例外边界）**」——在当前 78 张表中，虽然 `agreement_versions` 有 `source_data_resource_id` 和 `compiled_rule_json`，`warranty_claims` 有 `ai_extracted_summary` 和 `ai_ocr_min_confidence`，但真实落地时会立即撞上三堵墙：

1. **审核员不敢签字激活 Agent 编译出的合同规则**：一份 40 页北美经销协议 PDF 编译成 JSON 后，如果审核员看不到「`CLIFF_RETROACTIVE` 是根据第 7 页 4.2(b) 哪一句原文抽出来的」，只能重新通读整份合同，AI 提效归零。
2. **多模态解析是异步、长耗时、会失败重跑的过程**：铭牌照片、石英小时表照片、手写 PDF 工单与语音转写经常超时或低置信度需重跑/换模型，缺少运行态追踪就无法审计「哪次预审是用哪个模型版本和 Prompt 抽出来的」，也无法沉淀人工纠偏样本。
3. **确定性规则引擎与 MCP 工具门面尚未代码化**：规则 Schema（`03-rule-engine-agreement-schema.json`）还是静态契约，缺少真正可运行的强类型规则计算包、结构化例外策略校验器，以及供 App 内置 Agent 和外部 Agent（如 Codex）调用的 MCP Server / REST 确定性门面。

### 3.2 补全设计方案

#### （1）合同条款级溯源（Clause Provenance）
在 `agreement_versions` 新增 `clause_provenance_json JSONB`（或独立子表 `agreement_clause_provenances`），为 `compiled_rule_json` 中的关键 JSON Pointer 路径绑定原文证据与审校状态：

```json
{
  "/discount_policy/tier_programs/0/tier_calc_method": {
    "source_data_resource_id": "dr_pdf_agr_ph01",
    "page_number": 7,
    "section_ref": "Section 4.2(b)",
    "verbatim_quote": "Upon crossing any annual volume threshold, the applicable rebate rate shall apply retroactively to all qualifying Wholegoods purchases made during the Contract Year.",
    "confidence": 0.94,
    "review_status": "VERIFIED",
    "reviewed_by_user_login_id": "ul_p2_channel_mgr",
    "human_override_from": null
  }
}
```

- **核心不变量**：`agreement_versions.status_id` 从 `DRAFT` 跃迁至 `ACTIVE` 时，必须校验所有低置信度（`< 0.90`）或高财务影响字段（如 `tier_calc_method`、`annual_minimum_amount`、`approved_hourly_rate`）的 `review_status` 均为 `VERIFIED` 或 `HUMAN_OVERRIDDEN`。

#### （2）Agent 运行态与人机纠偏审计表（`agent_runs`）
在 V5.2 基线上新增 1 张租户级只追加/受控状态表 `agent_runs`（启用 `FORCE RLS`，Tier B 按业务对象作用域隔离）：

| 核心字段 | 类型 | 用途 |
| :--- | :--- | :--- |
| `agent_run_id` / `tenant_id` | UUID | 主键与租户隔离键 |
| `run_type` | VARCHAR | `CONTRACT_COMPILE` / `CLAIM_OCR_PRESCREEN` / `VOICE_TRANSCRIBE` / `BOM_SEMANTIC_BIND` / `MANUAL_RAG_DIAGNOSE` |
| `subject_entity_type` / `subject_entity_id` | VARCHAR / UUID | 关联 `AGREEMENT_VERSION`、`WARRANTY_CLAIM`、`CLAIM_CONTENT` 或 `PRODUCT` |
| `input_data_resource_ids` | JSONB | 本次调用消费的 PDF/照片/语音 `data_resource_id` 列表 |
| `model_id` / `prompt_version` | VARCHAR | 记录模型标识与 Prompt 语义版本，支持回放审计 |
| `status_id` | VARCHAR | `QUEUED` / `RUNNING` / `SUCCEEDED` / `FAILED` / `CANCELLED` |
| `min_confidence` / `output_summary_json` | NUMERIC / JSONB | 结构化抽取结果与最低置信度 |
| `human_correction_diff_json` | JSONB | 审核员修改 Agent 建议后的结构化 Diff（沉淀 HITL 纠偏飞轮，供后续评测集迭代） |
| `latency_ms` / `error_code` / `created_at` | INT / VARCHAR / TIMESTAMPTZ | 可观测性与重试诊断 |

#### （3）独立的确定性规则计算内核
在后端构建零 LLM 依赖的纯函数规则引擎模块，统一输出结构化明细并写入不可变 `rule_evaluation_logs`：
- **输入**：`compiled_rule_json` + 交易流水集合 / 序列化资产快照 + 维保记录 + 理赔行项目。
- **输出**：阶梯档位与返利/扣回金额、年度达成率与预警态、双维度在保判定、SRT 截断与人工/出车费核算、穿透追偿行拆分与最终建议结算凭证。

---

## 4. 缺口二：上游外部数据源接入、清洗对账与 ERP 双向同步层

### 4.1 为什么这是落地卡点？

原始需求第 5 个关键问题直指现实痛点：**现有订单、设备序列号和质保工单可能存在 NetSuite、QuickBooks、Salesforce，或纯粹的 Excel 与邮件附件里。**
当前 V5.2 的 `sales_transactions` 与 `settlement_documents` 都是严格的只追加账本（Append-Only），如果缺少中间的接入暂存、校验清洗与回写对账层：
- 客户每月发来一份格式略有偏差的 Excel 订单表时，系统没有地方暂存、报行级错误、去重幂等导入，极易把脏数据灌进不可变账本；
- 财务在 FieldTwin 签发 `CREDIT_MEMO` / `DEBIT_MEMO` 后，推送给 NetSuite/QuickBooks 失败或金额存在税率/汇率尾差时，缺少重试队列与对账闭环。

### 4.2 补全设计方案

在 V5.2 基线上新增 3 张轻量集成与对账表（均纳入 `tenant_id` 复合键与 OEM 独占写 `FORCE RLS`）：

1. **`integration_import_batches`（外部导入/同步批次表）**
   - 字段：`batch_id`、`tenant_id`、`source_system`（`EXCEL_UPLOAD` / `EMAIL_INGEST` / `NETSUITE` / `QUICKBOOKS_ONLINE` / `SALESFORCE`）、`import_domain`（`SALES_TRANSACTIONS` / `FIXED_ASSETS` / `WARRANTY_CLAIMS` / `PARTS_INVENTORY`）、`source_data_resource_id`（原始上传文件留档）、`status_id`（`STAGING` / `VALIDATED` / `PARTIALLY_COMMITTED` / `COMMITTED` / `FAILED`）、`total_rows`、`valid_rows`、`error_rows`、`idempotency_key`、`created_by_user_login_id`、`created_at`。
   - 价值：把「原始 Excel/邮件附件 → 校验报告 → 正式入账」彻底解耦，确保写入 `sales_transactions` 等不可变账本前 100% 经过 Schema 校验与重复行拦截。
2. **`integration_staging_rows`（行级暂存与错误定位表）**
   - 字段：`staging_row_id`、`tenant_id`、`batch_id`、`row_number`、`external_row_key`（如 ERP 发票号+行号）、`raw_payload_json`、`normalized_payload_json`、`validation_status`（`PENDING` / `VALID` / `DUPLICATE_SKIPPED` / `ERROR` / `COMMITTED`）、`error_messages_json`、`committed_entity_id`。
   - 价值：单批 500 条订单里哪怕有 3 条缺序列号或币种错误，审核员只需修正这 3 条即可二次提交，无需整表重来。
3. **`erp_sync_outbox`（财务凭证回写 Outbox 与对账表）**
   - 字段：`outbox_id`、`tenant_id`、`settlement_doc_id`（FK → `settlement_documents`）、`erp_target`（`NETSUITE` / `QUICKBOOKS_ONLINE` / `CSV_EXPORT`）、`sync_status`（`PENDING` / `EXPORTED_CSV` / `PUSHED` / `RECONCILED` / `FAILED_RETRYABLE` / `DEAD_LETTER`）、`attempt_count`、`next_retry_at`、`external_erp_doc_id`、`erp_reconciled_amount`、`discrepancy_amount`、`last_error_message`、`row_version`。
   - 价值：与 `settlement_documents` 在同一数据库事务中写入 Outbox，既支持 Phase 1 零接口成本的「标准 CSV/IIF 导出 + 回填单号对账」，也能无缝升级为 Phase 2 的 ERP API 自动推送与死信告警。

---

## 5. 缺口三：业务规则 Schema 与状态机中的 5 处真实口径缝隙

逐条核对 [业务背景与需求原点](../业务背景.md) 与当前 `03-rule-engine-agreement-schema.json` / `02-phase1-mvp-domain-model.md`，需要补齐以下 5 处直接影响财务与核赔准确性的细节：

### 5.1 整机（Wholegoods）与备件（Parts）双轨独立阶梯

- **现状缺口**：原始需求明确提到「整机和备件通常分开算」。但 `03-rule-engine-agreement-schema.json` 中 `discount_policy` 只有一个顶层 `tiers` 数组和 `eligible_categories`，**无法在同一份协议里同时配置「整机按 `$1M/$2.5M/$4M` 算全额追溯返利 + 备件按 `$100K/$250K` 算下单即扣」**。
- **补全方案**：将 `discount_policy` 升级至 `v1.1.0`，引入 `tier_programs[]` 数组（保留向后兼容或统一迁移），每个 program 独立定义计档口径：

```json
"discount_policy": {
  "tier_programs": [
    {
      "program_code": "WHOLEGOODS_FY26",
      "eligible_categories": ["WHOLEGOODS"],
      "discount_mode": "RETROACTIVE_REBATE",
      "tier_calc_method": "CLIFF_RETROACTIVE",
      "period_type": "CALENDAR_YEAR",
      "attainment_basis": "INVOICE_DATE",
      "tiers": [ ... ]
    },
    {
      "program_code": "PARTS_FY26",
      "eligible_categories": ["PARTS"],
      "discount_mode": "OFF_INVOICE",
      "tier_calc_method": "INCREMENTAL",
      "period_type": "CALENDAR_YEAR",
      "attainment_basis": "INVOICE_DATE",
      "tiers": [ ... ]
    }
  ]
}
```

### 5.2 拒赔/核减后的「申诉重审（Dispute / Appeal）」闭环

- **现状缺口**：`02-phase1-mvp-domain-model.md` 第 4.4 节将 `WarrantyClaim.status_id` 中的 `AUTO_REJECTED` 与 `REJECTED` 定义为**不可逆终态**。在真实北美 B2B 质保业务中，经销商因初次提交漏传 500h 保养记录或小时表照片模糊被系统自动拒赔后，补充证据发起**申诉（Appeal）**是高频刚需；锁死终态会迫使经销商针对同一故障重复建单，破坏单据追溯链。
- **补全方案**：
  - 在 `WarrantyClaim.status_id` 中新增 `APPEALED` 状态，允许在协议约定的申诉窗口期（如 `appeal_window_days: 15`，且限制最大申诉次数如 `max_appeal_count: 1`）内发生合法跃迁：
    - `AUTO_REJECTED` / `REJECTED` → `APPEALED`（经销商提交申诉理由与补充 `claim_contents`）
    - `APPEALED` → `PENDING_HUMAN_REVIEW`（重入人工复核队列，所有跃迁均追加写入只追加表 `cust_request_statuses`）
  - 在 `warranty_claims` 增加 `appeal_count INTEGER NOT NULL DEFAULT 0` 与 `appealed_at TIMESTAMPTZ`，同时在 `warranty_policy.coverage_clock` 增加 `appeal_window_days` 配置。

### 5.3 短期返修 / 重复故障防重（Comeback Claim Exclusion）

- **现状缺口**：北美设备维修行规中，若同一台序列号设备（`fixed_asset_id`）的同一零件（`product_id`）在极短时间内（如 30–90 天或 200 运行小时内）再次因相同故障报修，往往涉及上次维修质量问题（Comeback / Rework），原厂通常**拒赔重复人工费**或强制转人工复核。当前规则 Schema 与确定性引擎规范中尚未定义此项校验。
- **补全方案**：
  - 在 `warranty_policy.exclusions` 中增加：
    - `comeback_window_days`（如 `60`）
    - `comeback_window_hours`（如 `200`）
    - `comeback_action`（`FLAG_FOR_HUMAN_REVIEW` / `REJECT_LABOR_ONLY` / `REJECT_ALL`）
  - 确定性规则引擎在核赔时，自动检索同 `(tenant_id, fixed_asset_id)` 下同 `product_id`（或同 `srt_id`）在时间/小时窗内已批准/已结算的历史 `warranty_claims`，命中则写入 `rule_evaluation_logs` 并按策略截断或挂起复核。

### 5.4 北美季节性年度考核权重（适配 Spring Breakup）

- **现状缺口**：原始需求专门强调北美北部（如加西阿尔伯塔/萨省）春季解冻期（Spring Breakup）道路限重会导致设备调度与采购骤降。但当前 `03-rule-engine-agreement-schema.json` 中 `exclusivity_quota.at_risk_warning_ratio` 仅按全年线性 `pro-rata` 目标判定 `AT_RISK`，在春季淡季会造成大面积误报预警。
- **补全方案**：
  - 在 `exclusivity_quota` 中增加可选字段 `quarterly_weight_pct`（数组长度 4，总和校验为 `100`，例如加西冬季设备样例 `[25, 15, 25, 35]`，体现 Q2 春季解冻期低权重与 Q4 极寒旺季高权重）；未配置时默认回退 `[25, 25, 25, 25]` 线性均摊。
  - `annual_quotas` 周期评估任务按当前所在季度的累计权重计算动态目标线，显著降低误报率。

### 5.5 例外策略显式规则化（`exception_policies[]`：把「何时允许例外」写进确定性规则）

- **现状缺口**：当前 `03-rule-engine-agreement-schema.json` 仅定义了 `first_line_override_cap_amount` 单一金额阈值，尚未把「哪些场景允许例外（如极寒锈死拆装、紧急抢修无预授权）、必须满足哪些前置条件（如温度 `<= -25°C` + 现场照片证据）、单次最大工时/金额封顶、以及对应的审批层级」结构化为确定性规则。若不显式建模，极易演变成“靠人拍脑袋”或“放任 Agent 推理覆盖规则”的口子。
- **补全方案**：在 `warranty_policy` 下新增 `exception_policies[]` 确定性规则数组，强制每类例外都声明合法 `reason_code`、确定性准入条件、必需证据类型、上限封顶与审批层级（一线 / 四眼二线）；**确定性引擎校验不通过则直接阻断提交，任何 Agent 不得通过推理绕过**。

---

## 6. 关于 V5.2 既有 78 表的定位说明与补全优先级

1. **既有 78 表完整保留**：V5.2 的 OFBiz 规范表与 308 条 `FORCE RLS` 策略是已验证的长期领域资产，**不做破坏性裁剪**；本次补全以**增量扩展**方式落地（新增 4 张运行与集成表 + 升级规则 Schema 至 `v1.1.0` 补齐 `exception_policies[]` 等 5 项规则 + 放开 `APPEALED` 状态跃迁）。
2. **补全落地优先级（按直接解锁首单 POC 的价值排序）**：
   - **P0（最先落地）**：升级 `03-rule-engine-agreement-schema.json` 至 `v1.1.0`（补齐双阶梯、Comeback 防重、季节权重、申诉窗口与 `exception_policies[]` 例外规则化）+ 实现独立可运行的**确定性规则引擎计算包**与回归单测。
   - **P1（核心差异化）**：落地 `clause_provenance_json`、`agent_runs` 与标准 **MCP Server / REST 确定性工具门面**（同时服务 App 内置自然语言 Agent 与 Codex 等外部 Agent 接入），跑通「脱敏协议 PDF → 带页码原文溯源的规则草稿 → 审核员 Diff 激活」与「铭牌/小时表 OCR 预审」闭环。
   - **P2（冷启动必备）**：落地 `integration_import_batches`、`integration_staging_rows` 与 `erp_sync_outbox`，让种子客户能直接上传 Excel/CSV 订单与序列号清单，并一键导出 NetSuite/QuickBooks Credit Memo 导入包完成财务对账。
