# FieldTwin 第十三轮深度审计与改进规划（R13）

> **审计时间**：2026-12-24  
> **审计视角**：资深产品经理 × 资深架构师 × 全栈开发工程师  
> **审计基线**：`dddml-dotnet-tools` (`ab8cf1c52`) + `fieldtwin-prototype` (`9c0d1c9`)  
> **收口结论**：经全仓代码与文档考古及连续三次自检无新增改动后，本轮锁定 **3 项精准收口项（A1 Archify ERD 与领域模型同步、A2 PostgreSQL DDL 置信度/时间序/同币种汇率强约束、B1 彻底封堵 `P4` 与 `P11` 在首页与核赔页残余的文本级商业价格/返利泄露）**，一次性落地并完成 Archify 重编译与双端构建验证。

## 一、问题清单与根因分析

### A1（P1 · 架构图与领域模型一致性）：`fieldtwin-domain-model.erd.json` 属性与底部说明卡存在漂移
- **现状缺口**：
  1. `archify/fieldtwin-domain-model.erd.json` 底部说明卡明确写了 *「`WarrantyClaim` 同时引用 `applied_coverage_id`（交付质保）与 `applied_version_id`（现行工时）」* 以及 *「`ClaimOverride` 留存 `override_delta` 与四眼审批」*，但对应实体卡片 `claim` 缺少 `applied_version_id` 外键属性，`claim_override` 缺少 `second_approved_by` 属性。
  2. `settlement` 实体卡片缺少 `source_type` 属性，且关系 `settlement_quota` 标签仍为 `"返利/扣回"`，未同步 R12 新增的大客户直采服务分佣（`HOUSE_ACCOUNT_COMMISSION`）。
  3. `02-phase1-mvp-domain-model.md` 第三节聚合根不变量尚未同步 `house_account_commission_pct` 与 `HOUSE_ACCOUNT_COMMISSION`。

### A2（P1 · 数据库强不变量）：`04-postgresql-ddl-draft.sql` 缺少置信度区间、维修完工时间序与同币种汇率恒等约束
- **现状缺口**：
  1. `meter_readings.ocr_confidence`、`warranty_claims.ai_ocr_min_confidence`、`claim_evidences.ocr_confidence` 均为 `NUMERIC(4, 3)`，但未加 `CHECK (... >= 0 AND ... <= 1)` 概率区间约束。
  2. `warranty_claims` 缺少 `CHECK (verified_engine_hours IS NULL OR verified_engine_hours >= 0)` 与 `CHECK (repair_completed_date IS NULL OR repair_completed_date >= failure_date)`。
  3. `settlement_documents` 缺少同币种结算恒等式：`CHECK (source_currency <> settlement_currency OR (fx_rate_snapshot = 1 AND settlement_amount = source_amount))`，可能允许同币种（如 CAD→CAD）意外写入非 `1.0` 汇率或错配金额。

### B1（P0 · 权限隐私防线）：封堵 `P4`（工程/BOM）与 `P11`（RMA 质检）在文本摘要中的商业金额/返利泄露
- **现状缺口**（逐组件审计发现 4 处隐性文本泄露）：
  1. `AlbertaFieldPulse.tsx`：当 `P4`（`canSeePricing: false, canSeeRebates: false`）访问首页 `/` 时，右侧商业脉搏卡已屏蔽，但左侧队列仍渲染了纯商业返利条目 `q-2`，直接暴露 `$80K` 与 `$1.42M / $1.50M CAD`。
  2. `HeroDigitalTwin.tsx`：选中 `starter` 热点时，指标值已屏蔽为 `PRICING MASKED`，但 `activeCopy.summary` 仍透出 `$125/hr`（`$125/h`）协议工时费率。
  3. `SemanticBindingRail.tsx`：收起状态的架构 X-Ray JSON 已脱敏，但默认始终可见的业务摘要条（`field2Value` / `outcomeValue`）仍向 `P4` 暴露 `$125/hr`、`$80K` 与 `+$142.50 CAD`。
  4. `AdjudicationVerdictPanel.tsx`：明细表格与 `ruleNote` 已为 `P11` 脱敏，但顶部的 `copy.verdictSummary` 仍直接透出经销商净价 `$300.00` 与 `$125/hr`（`$125/h`）。

## 二、一次性落地方案

1. **架构模型、DDL 与 Archify（`dddml-dotnet-tools`）**：
   - `archify/fieldtwin-domain-model.erd.json`：为 `claim` 补全 `applied_version_id` 外键，为 `claim_override` 补全 `second_approved_by`，为 `settlement` 补全 `source_type` 并将 `settlement_quota` 关系标签升级为 `"返利/分佣/扣回"`。
   - `02-phase1-mvp-domain-model.md`：在第三节不变量同步 `house_account_commission_pct`、`HOUSE_ACCOUNT_COMMISSION` 与同币种汇率锁定约束。
   - `04-postgresql-ddl-draft.sql`：补齐全部置信度 `0..1` 区间、`verified_engine_hours >= 0`、`repair_completed_date >= failure_date` 及同币种 `fx_rate_snapshot = 1` 强约束。
   - `README.md` 登记 R13 文档，并执行 `archify.mjs finalize explainer ... --quality showcase` 重新生成并验证 `archify/fieldtwin-big-picture.html`。
2. **原型前端统一脱敏防线（`fieldtwin-prototype`）**：
   - `src/lib/utils.ts`：新增单一事实来源工具函数 `redactMonetaryText(text, isZh)`。
   - `AlbertaFieldPulse.tsx`：对 `!persona.canSeeRebates` 过滤掉商业返利队列项（`routeTo.startsWith('/rebates')`）。
   - `HeroDigitalTwin.tsx`、`SemanticBindingRail.tsx`、`AdjudicationVerdictPanel.tsx`：统一调用 `redactMonetaryText` 对受限角色屏蔽摘要、业务条与备注中的全部商业单价、费率与返利金额。

## 三、验证清单

- [ ] `archify.mjs finalize explainer ... --quality showcase` 通过 `validate:pass deliver:pass check:pass`。
- [ ] `fieldtwin-prototype` 桌面端（`tsc -b && vite build`）与移动端（`mobile-app/`：`tsc --noEmit && vite build`）零错误通过。
- [ ] 双仓库本地提交并通过授权宿主机推送，工作区全部 clean。
