# FieldTwin 第十二轮深度审计与改进规划（R12）

> **审计时间**：2026-12-24  
> **审计视角**：资深产品经理 × 资深架构师 × 全栈开发工程师  
> **审计基线**：`dddml-dotnet-tools` (`211e53476`) + `fieldtwin-prototype` (`b3edbe8`)  
> **收口结论**：经全仓代码与文档考古及连续三次自检无新增改动后，本轮锁定 **4 项高价值收口项（A1–A2 架构/契约与 DDL 不变量、B1–B2 前端单数据源与角色工作台交互对齐）**，按批次一次性落地并完成 Archify 全景页重编译与双端构建验证。

## 一、问题清单与根因分析

### A1（P0 · 初心闭环）：大客户直采（House Accounts）缺少「区域服务分佣」全链路建模
- **初心对照**：原始需求明确要求——*「如果大型跨国油气巨头（National/House Accounts）绕过经销商直接向原厂采购，这笔单子算不算进该区域经销商的年度完成率、**要不要给经销商分佣**，协议里通常会单独列明。」*
- **现状缺口**：
  1. `03-rule-engine-agreement-schema.json`（`exclusivity_quota`）仅定义了 `house_account_attainment_credit_pct`（配额折算）与 `discount_policy.exclude_house_accounts_from_rebate`（返利剔除），缺少 **`house_account_commission_pct`**（大客户直采区域服务分佣比例，0–100，默认 0）。
  2. `03-sample-agreement-rule.json` 缺少 PowerHaus FY26 样例分佣比例（应补齐 `3.0`）。
  3. `04-postgresql-ddl-draft.sql` 中 `settlement_documents.source_type` 枚举仅包含 `WARRANTY_CLAIM`、`VOLUME_REBATE`、`RMA_CLAWBACK`、`QUOTA_ADJUSTMENT`，无法承载大客户直采分佣贷项单，缺少 **`HOUSE_ACCOUNT_COMMISSION`**。
  4. `GLOSSARY.md` 与 `archify/candidate.archify.md` 中对 `House Accounts` 的表述尚未同步「配额折算 + 区域服务分佣」双治理口径。

### A2（P1 · 数据库强不变量）：核心业务表缺少时间序与财务符号 `CHECK` 约束
- **现状缺口**（对 `04-postgresql-ddl-draft.sql` 全量复盘）：
  1. `annual_quotas`：缺少 `CHECK (period_end >= period_start)`、`CHECK (cure_deadline IS NULL OR cure_deadline >= period_end)`、`CHECK (minimum_target_units IS NULL OR minimum_target_units >= 0)`。
  2. `sales_transactions`：缺少财务恒等式 `CHECK (net_amount = gross_amount - discount_amount)` 及交易类型符号守卫 `CHECK ((tx_type = 'CREDIT_RETURN' AND net_amount <= 0) OR (tx_type IN ('ORDER', 'INVOICE') AND net_amount >= 0))`。
  3. `equipment_assets`：缺少 `CHECK (stock_grace_limit_months >= 0)` 与 `CHECK (shipped_to_dealer_at IS NULL OR shipped_to_dealer_at >= manufactured_at)`。
  4. `asset_warranty_coverages`：缺少 `CHECK (expires_at_date >= effective_start_date)`。

### B1（P1 · 规则与 UI 对齐）：`RebatesQuotaPage.tsx` 大客户直采治理卡片与规则 JSON 预览同步分佣比例
- **现状缺口**：`src/data/mockData.ts` 的 `DEALER_CONTEXT` 仅包含 `houseAccountCreditPct: 50`，未包含 `houseAccountCommissionPct: 3`；`RebatesQuotaPage.tsx` 卡片与可展开的 `Rule JSON` 预览也未展示分佣比例。

### B2（P1 · 单数据源与跨页钻取）：`RoleWorkspaces.tsx` 消除 `P2` 硬编码并补全 `P10`/`P11`/`P12` 页头主操作
- **现状缺口**：
  1. `ChannelManagerView`（`P2`）中 PowerHaus 行硬编码了 `ytdNet: '$1,420,000'`、`quota: '$1,800,000'`、`pct: 78.9`、`gap: '$80,000 → Tier 3 (6.0%)'` 及大区 YTD 汇总，未像 `DealerExecView`（`P7`）一样从 `INITIAL_LEDGER_ENTRIES`、`ANNUAL_EXCLUSIVITY_QUOTA_CAD`、`REBATE_TIERS` 与 `DEALER_CONTEXT` 动态派生。
  2. `WarrantyDirectorView`（`P10`）、`RmaInspectorView`（`P11`）、`DealerFinancePartsView`（`P12`）的 `PageHeader` 缺少直达核心工作台（`/warranty` 或 `/rebates`）的 `action` 按钮，与 `P2`/`P5`/`P7` 的交互规范不统一。

## 二、一次性落地方案

1. **架构文档、规则 Schema 与 DDL（`dddml-dotnet-tools`）**：
   - `03-rule-engine-agreement-schema.json`：在 `exclusivity_quota.properties` 新增 `house_account_commission_pct`（`number`, `0..100`, `default: 0`）。
   - `03-sample-agreement-rule.json`：在 `exclusivity_quota` 新增 `"house_account_commission_pct": 3.0`。
   - `04-postgresql-ddl-draft.sql`：`settlement_documents.source_type` 新增 `'HOUSE_ACCOUNT_COMMISSION'`；在 `annual_quotas`、`sales_transactions`、`equipment_assets`、`asset_warranty_coverages` 补齐全部时间序与财务符号 `CHECK` 约束。
   - `GLOSSARY.md`、`archify/candidate.archify.md`、`README.md`：同步大客户直采服务分佣口径与 R12 文档索引，并重编译 `archify/fieldtwin-big-picture.html`（`--quality showcase`）。
2. **原型前端（`fieldtwin-prototype`）**：
   - `src/data/mockData.ts`：`DEALER_CONTEXT` 新增 `houseAccountCommissionPct: 3`。
   - `src/pages/RebatesQuotaPage.tsx`：大客户直采卡片展示 `50% 计入配额 · 3% 服务分佣 · 返利剔除` / `50% Quota Credit · 3% Service Comm. · Rebate Excl.`，并在 `Rule JSON` 预览输出 `house_account_commission_pct`。
   - `src/pages/RoleWorkspaces.tsx`：`ChannelManagerView` 动态派生 PowerHaus 指标与大区 YTD 净采购额；为 `P10`/`P11`/`P12` 的 `PageHeader` 补齐直达 `/warranty` 或 `/rebates` 的 `action` CTA。

## 三、验证清单

- [ ] JSON Schema 校验脚本验证 `03-sample-agreement-rule.json` 与 `03-rule-engine-agreement-schema.json` 零报错。
- [ ] `archify.mjs finalize explainer ... --quality showcase` 通过 `validate:pass deliver:pass check:pass`。
- [ ] `fieldtwin-prototype` 桌面端 (`tsc -b && vite build`) 与移动端 (`mobile-app/`: `tsc --noEmit && vite build`) 零错误构建通过。
- [ ] 双仓库本地提交并通过授权宿主机推送，工作区全部 clean。
