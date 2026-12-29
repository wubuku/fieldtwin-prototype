# 39. R35 (V5.4) 空杯深审与闭环加固规划（DDL/RLS 漏洞修复 × 交互式 UI 闭环）

> **迭代代号**：R35 / V5.4（基于 `main` 基线 `8ef554e` / 复盘 `73e474d` R33 第一性原理缺口清单）  
> **角色视角**：资深产品经理 × 资深架构师 × 全栈开发工程师（空杯心态深审）  
> **规划方法论**：冻结基线 → 连续 3 轮系统性静态检查（`3/3` 净通过）→ 一次性成批实施 → 全量门禁验证 → 统一提交推送。

---

## 1. 空杯审计结论：R34 (`8ef554e`) 仍存在的真实缺口

在 `8ef554e` 完成 R33 第一性原理缺口的 V5.3 模型补全后，我们以「空杯心态」逐行回读 `04-postgresql-ddl-draft.sql`、`03-rule-engine-agreement-schema.json` 以及前端所有核心业务页面（`RebatesQuotaPage.tsx`、`WarrantyWorkbenchPage.tsx`、`AdjudicationVerdictPanel.tsx`、`RoleWorkspaces.tsx`、`useRebateSimulator.ts`、`useWarrantyAdjudication.ts`），发现 **5 处真实代码/DDL/RLS 缺陷（B1–B5）** 与 **3 组产品级交互断层（U1–U3）**。

### 1.1 架构 / DDL / RLS 实质缺陷（B1–B5）

| 编号 | 所在文件 / 位置 | 问题描述（实证） | V5.4 推荐默认修复方案 |
| :--- | :--- | :--- | :--- |
| **B1** | `docs/architecture/04-postgresql-ddl-draft.sql` (`claim_contents`, `data_resources` RLS) | **申诉补传证据死锁**：`rls_claims_update` 已允许服务商将 `AUTO_REJECTED` / `REJECTED` 申诉为 `APPEALED`，但 `claim_contents` 与 `claim_line_items` 共用 `FOREACH` 循环，硬编码 `wc.status_id IN ('DRAFT', 'SUBMITTED')`，且 `rls_data_resources_update/delete` 硬编码 `wc.status_id NOT IN ('DRAFT', 'SUBMITTED')`。导致服务商进入 `APPEALED` 后无法补传 500h 保养日志。 | 拆分 `claim_line_items`（维持 `DRAFT/SUBMITTED`，严防申诉期篡改已核定明细行）与 `claim_contents`（放行 `DRAFT/SUBMITTED/APPEALED` 补传附件）；同步更新 `rls_data_resources_update/delete` 为 `NOT IN ('DRAFT', 'SUBMITTED', 'APPEALED')`。 |
| **B2** | `docs/architecture/04-postgresql-ddl-draft.sql` (`warranty_claims`) | **申诉状态回滚与 OEM 裁决字段越权篡改漏洞**：`rls_claims_update` 允许 `USING (status_id IN ('DRAFT','SUBMITTED','AUTO_REJECTED','REJECTED'))` 且 `WITH CHECK (status_id IN ('DRAFT','SUBMITTED','APPEALED'))`，数据库层未阻断服务商将 `REJECTED` 强行改回 `DRAFT`/`SUBMITTED`（绕过申诉次数上限），也未阻断服务商 UPDATE OEM 权威字段（`base_approved_amount`、`override_delta_amount`、`total_approved_amount`、`latest_eval_log_id`、`reviewed_by_user_login_id`、`review_comment`、`ai_extracted_summary`、`ai_ocr_min_confidence`）。 | 1) 在 `warranty_claims` 增加 `CHECK (status_id <> 'APPEALED' OR (appeal_count >= 1 AND appealed_at IS NOT NULL))`；2) 新增 `BEFORE UPDATE` 触发器 `trg_guard_warranty_claim_dealer_mutation`（函数 `guard_warranty_claim_dealer_mutation()`）：当 `NULLIF(current_setting('app.dealer_id', true), '') IS NOT NULL` 时，强制 `AUTO_REJECTED/REJECTED` 仅可流转至 `APPEALED` 且 `appeal_count = OLD.appeal_count + 1`（上限 `<= 1`）且 `appealed_at IS NOT NULL`，`DRAFT/SUBMITTED` 仅可停留于 `DRAFT/SUBMITTED` 且 `appeal_count` 不变，且禁止修改上述 8 个 OEM 权威列。 |
| **B3** | `docs/architecture/04-postgresql-ddl-draft.sql` (`data_resources`, `integration_import_batches`) | **`resource_scope` 与 OEM 批量导入文件语义冲突**：`integration_import_batches.source_data_resource_id` 指向 `data_resources`，但 `data_resources.resource_scope` 仅支持 `CATALOG_SHARED`（全网经销商可读，会泄露多经销商交易表）、`AGREEMENT_SCOPED`/`CLAIM_SCOPED`（强制 `owner_dealer_party_id IS NOT NULL`），OEM 无法安全存储多经销商 Excel/CSV 原始导入文件；且缺少租户复合外键 `(tenant_id, source_data_resource_id)` 与行数约束。 | 1) 在 `data_resources.resource_scope` 新增 `'OEM_INTERNAL'`（`owner_dealer_party_id IS NULL`，`PG_BYTEA <= 50 MiB`，在 `rls_data_resources_select` 中天然对经销商不可见）；2) 在 `integration_import_batches` 补齐 `FOREIGN KEY (tenant_id, source_data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE SET NULL` 及 `CHECK (valid_rows + error_rows <= total_rows)`。 |
| **B4** | `docs/architecture/04-postgresql-ddl-draft.sql` (`settlement_documents`, `erp_sync_outbox`, `agent_runs`) | **平台层租户复合外键与审计闭环偏松**：`erp_sync_outbox` 缺少 `(tenant_id, settlement_doc_id)` 租户复合外键与 `RECONCILED` 对账非空约束；`agent_runs` 缺少人工纠偏签核人/时间（`reviewed_by_user_login_id`, `reviewed_at`）及时间顺序约束。 | 1) `settlement_documents` 新增 `UNIQUE (tenant_id, doc_id)`；2) `erp_sync_outbox` 新增复合外键 `FOREIGN KEY (tenant_id, settlement_doc_id) REFERENCES settlement_documents(tenant_id, doc_id) ON DELETE CASCADE` 及 `CHECK (sync_status <> 'RECONCILED' OR (external_erp_doc_id IS NOT NULL AND erp_reconciled_amount IS NOT NULL))`；3) `agent_runs` 新增 `reviewed_by_user_login_id`、`reviewed_at`、租户复合外键及 `CHECK (completed_at IS NULL OR completed_at >= created_at)`、`CHECK (human_correction_diff_json IS NULL OR (reviewed_by_user_login_id IS NOT NULL AND reviewed_at IS NOT NULL))`。 |
| **B5** | `src/pages/RoleWorkspaces.tsx`、`src/components/warranty/AdjudicationVerdictPanel.tsx` | **前端过时指标与注释**：P9 租户 IT 控制台仍写死 `11 张可变核心聚合表启用 row_version 乐观锁`（V5.3 已升级为 12 张）；`AdjudicationVerdictPanel.tsx` 注释仍写 `V5.2`。 | P9 更新为 `12 张可变核心聚合表` 并补充 `OEM_INTERNAL` 作用域与 `guard_warranty_claim_dealer_mutation()` / `APPEALED` RLS 守卫说明；同步更新注释版本至 `V5.4`。 |

### 1.2 产品与交互 UI 升级范围（U1–U3：把 R34 静态说明条升级为可交互闭环）

| 编号 | 对应 R33 缺口 | 涉及文件 | 升级目标（推荐默认值） |
| :--- | :--- | :--- | :--- |
| **U1** | 缺口 3.1（双轨返利）+ 缺口 3.4（春季冻融季配额） | `src/hooks/useRebateSimulator.ts`、`src/pages/RebatesQuotaPage.tsx` | 1) **双轨独立交互模拟**：整机轨道（`WHOLEGOODS_FY26 · RETROACTIVE_REBATE`）+ 备件轨道（`PARTS_FY26 · OFF_INVOICE · INCREMENTAL`，基线 YTD `$142,500 CAD` + 可切换 `+$25,000 CAD` 备件补库模拟，实时计算随单阶梯折扣与 FY26 综合收益）；2) **春季冻融季配额进度对比**：可一键切换 `Spring Breakup 季节权重 (Q1 25% / Q2 15% / Q3 25% / Q4 35%)` vs `线性均摊 (25% × 4)`，直观展示为何 Q2 避免误报 `AT_RISK`。 |
| **U2** | 缺口 3.2（例外条款结构化引擎）+ 缺口 3.5（申诉重审闭环） | `src/hooks/useWarrantyAdjudication.ts`、`src/components/warranty/AdjudicationVerdictPanel.tsx`、`src/pages/WarrantyWorkbenchPage.tsx` | 1) **`filter`（`AUTO_REJECTED`）交互式申诉闭环**：支持经销商/审理人查看并触发「发起申诉并补传 500h 保养日志」（`AUTO_REJECTED → APPEALED → PENDING_HUMAN_REVIEW`，展示 `appeal_count: 1/1`、`15d` 申诉窗口、补传证据清单，并实时向底部 `cust_request_statuses` 不可变状态轨迹条追加新节点）；2) **`starter`（高寒覆写）结构化 `exception_policies[]` 门禁卡**：渲染 `EX_COLD_WEATHER_EXTRACTION` 4 项确定性校验项（`-28°C ≤ -25°C` PASS、`+0.6h ≤ +1.0h` PASS、`+$142.50 ≤ $250` P1 一审权限 PASS、现场照片证据 PASS；当 `canSeePricing === false` 时严格脱敏金额）。 |
| **U3** | 缺口 1（Agent 编排 & 条款溯源）+ 缺口 2（Excel 暂存导入 & ERP Outbox） | `src/pages/RoleWorkspaces.tsx` | 1) **`SystemAgentPipelineView`（AGT）**：新增交互式 **条款编译溯源核验卡**（`agreement_versions.clause_provenance_json`，针对 `AGR-CA-2026-PH01` 展示 PDF 第 7 页 §4.2(b) 原文引证、置信度 `0.94`，支持交互式 `VERIFIED` / `HUMAN_OVERRIDDEN` 签核门禁后放行 `DRAFT → ACTIVE`）+ `agent_runs` 执行审计表；2) **`FinanceLedgerView`（P3）**：新增交互式 **外部导入暂存区 & ERP 写回 Outbox 面板**（`BATCH-2026-1223 · EXCEL_UPLOAD · 497/500 VALID, 3 ERROR` 支持交互式行级纠错并提交，以及 `erp_sync_outbox` 状态推进 `PENDING → EXPORTED_CSV → RECONCILED` 与零差异对账）；3) **`DealerServiceView`（P5）**：将 `#WC-2026-0862` 同步为规范 `APPEALED` 状态并直链 `/warranty?scenario=filter`；4) **`ItAdminConsoleView`（P9）**：修正 B5 并反映 V5.4 DDL 契约指标。 |

---

## 2. V5.4 契约权威基线与文档/Archify 同步清单

- **DDL 权威指标（V5.4）**：
  - 表总数：**82**（`tenants` + **81** 张租户表）
  - `FORCE ROW LEVEL SECURITY`：**81/81**
  - 离散 RLS 策略：**324**（`0 FOR ALL`；读隔离 13 Tier A + 51 Tier B + 17 Tier C；写权限 52 OEM-only + 23 经销商/接收方受控 + 6 现场追加）
  - 触发器总数：**12**（**11** 张只追加账本 `prevent_ledger_mutation()` + **1** 张经销商索赔变更守卫 `guard_warranty_claim_dealer_mutation()`）
  - `row_version` 乐观锁表：**12** 张核心可变聚合表
  - `data_resources.resource_scope`：**4** 种作用域（`CATALOG_SHARED` / `AGREEMENT_SCOPED` / `CLAIM_SCOPED` / `OEM_INTERNAL`）
- **同步更新的架构文档与 Archify 可视化**：
  - `docs/architecture/02-phase1-mvp-domain-model.md`
  - `docs/architecture/05-user-personas-and-domain-model-reflection.md`
  - `docs/architecture/README.md`、`docs/文档索引.md`
  - `docs/architecture/archify/candidate.archify.md`、`docs/architecture/archify/fieldtwin-domain-model.erd.json`
  - 重编译 `docs/architecture/archify/fieldtwin-big-picture.html`（`--quality showcase`）

---

## 3. 验证与交付门禁设计（防回归与零误伤）

1. **DDL 契约自动化审计（Python）**：校验 82 表、81/81 `FORCE RLS`、324 策略（`0 FOR ALL`）、11 只追加 + 1 经销商守卫 = 12 触发器、12 `row_version` 表、`OEM_INTERNAL`、`claim_contents` 支持 `APPEALED` 而 `claim_line_items` 严禁 `APPEALED`、复合外键与 `agent_runs` HITL 列全部到位。
2. **静态红线与构建校验**：Desktop + Mobile 双端 `npm run typecheck && npm run build`；全仓静态扫描确保 0 `<iframe>`、0 `violet-*` / `sky-*`、0 禁用暗色/旧色值、0 `车队` 误译、0 过时 `11 张可变核心聚合表`、Mobile/P4/P11/EU 0 价格泄露。
3. **Playwright E2E 回归（隔离预览端口 `5189` / `5190`，绝不触碰 `5179` / `5181`）**：
   - `/rebates`：切换备件 `+25k` 模拟 & 切换 `Spring Breakup` vs `线性均摊`，断言数值与状态实时变化；
   - `/warranty?scenario=filter`：点击「发起申诉并补传 500h 保养日志」，断言状态流转至 `APPEALED` 且 `cust_request_statuses` 轨迹条动态追加；
   - `/warranty?scenario=starter`：断言 `EX_COLD_WEATHER_EXTRACTION` 4 项确定性门禁渲染正确，且切换 P11 角色后 `NO PRICING` 脱敏生效；
   - `/workspace/agent-pipeline`（AGT）：点击 `VERIFIED` 签核 `AGR-CA-2026-PH01` 条款溯源并断言门禁状态变化；
   - `/workspace/finance`（P3）：交互修复暂存错误行并推进 ERP Outbox 状态；
   - `/workspace/it-admin`（P9）：断言 `12 张可变核心聚合表` 与 `OEM_INTERNAL` / `guard_warranty_claim_dealer_mutation` 可见；
   - Mobile（`5190`）零价格泄露 & Archify HTML 零 console/pageerror。
4. **回滚与收尾**：若任何构建或 E2E 门禁失败，在提交前原地修复并重跑全套门禁；清理临时 Playwright 脚本与临时 Herdr pane；`git commit && git push origin main` 后确认工作区完全干净。

---

## 4. 三轮连续系统性检查日志（`PLANNING.md` 收敛门禁）

- **Round 1 — 冷读者与需求闭环检查（PASS 1/3）**：
  - 核对 R33 文档（`37-first-principles-gap-analysis-and-remediation.md`）全部 4 大缺口与 5 项油田语义边界均在本规划 B1–B5、U1–U3 中闭环；术语统一使用「在管设备 / 设备台账」，无「车队」；默认推荐方案全部确定，无「待定」项；P4/P11/EU/Mobile 价格隔离要求明确。结论：**Clean Pass (1/3)**。
- **Round 2 — 代码与数据可行性检查（PASS 2/3）**：
  - 逐行对照 `04-postgresql-ddl-draft.sql` 验证：`data_resources` 已具备 `UNIQUE (data_resource_id, tenant_id)`，支持复合外键；`settlement_documents` 需新增 `UNIQUE (tenant_id, doc_id)` 以支撑 `erp_sync_outbox` 复合外键；`claim_contents` 与 `claim_line_items` 拆分策略保持总策略数仍为精确 324（0 增删）；`guard_warranty_claim_dealer_mutation()` 仅拦截 `app.dealer_id IS NOT NULL` 会话，不阻塞 OEM 正常审理；`WarrantyWorkbenchPage.tsx` 已将 `canSeePricing` 和 `canApproveOverride` 传入 `AdjudicationVerdictPanel`，新增 `appealState` 与 `onSubmitAppeal` 接口完全向后兼容。结论：**Clean Pass (2/3)**。
- **Round 3 — 验证与交付风险检查（PASS 3/3）**：
  - Python DDL 契约审计覆盖 B1–B4 的正反面断言（含 `claim_line_items` 不可在 `APPEALED` 写入的负面校验）；Playwright E2E 使用独立端口 `5189`/`5190`，与运行中的 `5179`/`5181` 完全隔离；Archify 编译与 `npm run build` 在宿主机 Herdr 终端执行；完成后删除所有临时脚本并归档进本文件进度台账。结论：**Clean Pass (3/3) — 规划收敛，批准一次性成批实施。**

---

## 5. 实施进度台账（Implementation Progress Ledger）

| 波次 | 任务范围 | 状态 | 备注 |
| :--- | :--- | :--- | :--- |
| **Plan** | 空杯考古、规划落档与 `3/3` 连续净通过检查 | `[x]` | 已完成 Round 1/2/3 收敛 |
| **Wave 1** | `04-postgresql-ddl-draft.sql` 修复 B1–B4 + Python DDL 契约审计 | `[x]` | 82 表 / 81/81 FORCE RLS / 324 策略 (`0 FOR ALL`) / 12 触发器 / 12 `row_version` / `OEM_INTERNAL` / 复合外键 / `agent_runs` HITL 列 100% 通过 |
| **Wave 2** | 前端交互闭环 U1–U3 + 修复 B5（含 `NO PRICING` 隔离） | `[x]` | 双轨返利、Spring Breakup、4/4 例外边界、15d 申诉、条款溯源签批、ERP 导入暂存与 Outbox 对账、P5/P9/OPS 同步完成 |
| **Wave 3** | 同步 `02`/`05`/`README`/`文档索引`/`GLOSSARY`/Archify 源码并重编译 Showcase HTML | `[x]` | `archify render explainer --quality showcase` 实编 V5.4 成功 |
| **Wave 4** | Desktop + Mobile 构建、静态红线扫描、Playwright E2E (`5189`/`5190`)、提交推送 | `[x]` | 双端 `typecheck && build` 0 错误；静态红线 0 违规；Playwright 9 项全量回归 0 console/pageerror |
