# FieldTwin 第二轮深度审计与一次性改进规划（R2）

> **状态**：Draft（待完成连续三轮无修改复核后一次性实施）
> **视角**：资深架构师 × 资深产品经理 × 全栈开发工程师
> **方法参考**：`AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`
> **前置基线**：`dddml-dotnet-tools@837fc6fa3`、`fieldtwin-prototype@e4b1bbc`

## 1. 为什么改

上一轮审计（`06-audit-and-improvement-plan.md`）已完成 V2 DDL 骨架、Archify 页面重建、`text-slate-muted` 修复、Tier-3 返利算术纠偏（`+$33,200 CAD`）与 `mobile-app/` 端口迁移（`5181`）。但在本次深度源码与 DDL 交叉考古中，仍发现三类必须根治的实质问题：

1. **数据库层不变量缺口（架构师视角）**：`04-postgresql-ddl-draft.sql` 在 `NULL` 唯一性、协议版本日期区间互斥、理赔金额等式、四眼覆写约束、凭证符号约束、RLS 表覆盖面及 Append-only 触发器防护上存在真实 PostgreSQL 漏洞。
2. **跨端/跨角色业务归属冲突（产品经理视角）**：`ST-4420-12V` 启动马达在桌面端 `mockData.ts` 明确归属主机厂直赔（`CM-2026-4418`），但在 P4、P8 与 `mobile-app/` 中仍被错标为 `Kubota Pass-Through`；4 个 3D BOM 热点编码与 SRT 工时在桌面 P4 与移动端不一致；OCR 置信度与 Action Queue 运行小时数存在跨场景漂移。
3. **UI 设计语言与交互闭环瑕疵（全栈视角）**：`RoleWorkspaces.tsx` 仍残留 `text-sky-600` 等非规范色值；P3 批量推送 NetSuite 与 P6 保存离线队列后关联状态未联动更新；P7 仍使用 `DESIGN.md` 禁止的均等三列卡片布局。

## 2. 改什么（问题清单与解决方案）

### A. 架构、PostgreSQL 16+ DDL 与 Archify

| 编号 | 文件 | 发现的实质问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| A1 | `04-postgresql-ddl-draft.sql` | `org_memberships` 的 `UNIQUE (tenant_id, principal_id, dealer_id, role_code)` 在 PostgreSQL 中 `NULL != NULL`，导致 OEM/平台角色（`dealer_id IS NULL`）可被重复插入 | 改为 PostgreSQL 15+ `UNIQUE NULLS NOT DISTINCT (tenant_id, principal_id, dealer_id, role_code)` |
| A2 | `04-postgresql-ddl-draft.sql` | `agreement_versions` 缺少同一协议下 `ACTIVE` 版本日期区间防重叠约束 | 启用 `btree_gist` 扩展并增加 `EXCLUDE USING gist (agreement_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&) WHERE (status = 'ACTIVE')` |
| A3 | `04-postgresql-ddl-draft.sql` | `warranty_claims` 未约束 `total_approved_amount = base + override`；`claim_adjudication_overrides` 未约束四眼原则；`settlement_documents` 未约束凭证类型与金额正负号 | 分别补充 `CHECK` 约束：`total_approved_amount = base_approved_amount + override_delta_amount`、`NOT requires_second_signoff OR (second_approved_by IS NOT NULL AND second_approved_by <> approved_by_principal)`、以及 `DEBIT_MEMO <= 0` / `CREDIT_MEMO & REBATE_ACCRUAL >= 0` |
| A4 | `04-postgresql-ddl-draft.sql` | 仅 3 张表启用 `FORCE RLS`，且 `rls_claims_isolation` 只放行 `servicing_dealer_id`，导致原销售商/托管商无法查看名下设备异地维保记录 | 为 `dealers`、`distribution_agreements`、`agreement_versions`、`annual_quotas`、`sales_transactions`、`claim_line_items`、`claim_evidences`、`claim_adjudication_overrides`、`meter_readings` 补齐 `ENABLE/FORCE ROW LEVEL SECURITY` 基础租户隔离策略；并在 `rls_claims_isolation` 增加 `EXISTS` 允许 `selling_dealer_id` / `current_custodian_dealer_id` 读取关联工单 |
| A5 | `04-postgresql-ddl-draft.sql` | `sales_transactions`、`settlement_documents`、`rule_evaluation_logs` 声称 Append-only，但无数据库层防篡改触发器 | 新增 `prevent_ledger_mutation()` 触发器函数，阻断 `DELETE` 与财务字段 `UPDATE`（仅豁免 `settlement_documents` 的 `erp_sync_status` / `erp_doc_id` 异步回写） |
| A6 | `02-phase1-mvp-domain-model.md`、`archify/candidate.archify.md`、`archify/fieldtwin-big-picture.html` | 领域模型文档与 Big Picture 未同步上述 DDL 强约束，且 `candidate.archify.md` 第 33 行存在 1 条句长提示 | 同步更新 `02` 与 `candidate.archify.md`（缩短长句、对齐 `KB-V3800-FR09` 与 `ST-4420-12V` 责任边界），重新运行 `archify.mjs finalize explainer` 生成 `fieldtwin-big-picture.html` |

### B. 跨文档、跨端核心业务口径一致性

| 编号 | 文件 | 发现的实质问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| B1 | `RoleWorkspaces.tsx`（P4/P8）、`mobile-app/src/data/mobileData.ts` | `ST-4420-12V`（`#WC-2026-0891`、`CM-2026-4418`）在 `mockData.ts` 属 **Host OEM Direct**，但在 P4、P8 与移动端错标为 `Kubota Pass-Through` | 统一责任归属：`ST-4420-12V` 为 **Host OEM Direct**；P8 `EngineOemSubrogationView` 切换为真实代位追偿单 `SUB-KB-9921`（关联 `WC-2026-0894`、`KB-V3800-FR09` 高压共轨、`$2,180.00 CAD` 只读脱敏视图） |
| B2 | `RoleWorkspaces.tsx`（P4）、`mobile-app/src/data/mobileData.ts` | 4 个 BOM 热点编码与 SRT 不一致：Pin `01` `6.0h` vs `4.0h`、Pin `02` `FT-ECU-402 (1.2h)` vs `FT-EC-4410 (1.0h)`、Pin `04` `FT-CH-118 (1.0h)` vs `FT-BH-1500 (0.8h)` | 与 `mockData.ts` `LBR-ENG-310 (4.00 HRS)` 对齐，全端统一为：Pin `01` `OEM-KB-V3800 (4.0h, Kubota Tier-4F)`、Pin `02` `FT-ECU-402 (1.0h, Host OEM Direct)`、Pin `03` `ST-4420-12V (1.5h, Host OEM Direct)`、Pin `04` `FT-BH-1500 (0.8h, Host OEM Direct)` |
| B3 | `mockData.ts`、`src/i18n/translations.ts`、`RoleWorkspaces.tsx`（P6/P8）、`mobile-app/src/App.tsx` | `ACTION_QUEUE[2]` 与 `translations.ts`（EN `L370` / ZH `L631`）写 `2,140 HRS Logged` / `累计 2,140 小时`，与对应场景 `1,842.4 HRS` 矛盾；P6/P8/移动端写 `OCR 98%` 与 `mockData.ts` `OCR 99.4%` 不一致 | 统一 `ACTION_QUEUE[2]` 及 `translations.ts` 中英文为 `1,842.4 HRS Logged` / `累计 1,842.4 小时`；全端统一为 `OCR 99.4%` |
| B4 | `src/i18n/translations.ts`（EN `L202` / ZH `L463`） | 首页 Tier-3 悬崖文案仍残留旧错误算术 **`+$38.4K credit memo`** / **`$38.4K 贷项凭证`**（`mockData.ts` 与 `RoleWorkspaces.tsx` 已修正为 `+$33.2K` / `+$33,200 CAD`） | 中英文均修正为 **`+$33.2K credit memo`** / **`$33.2K 贷项凭证`** |

### C. UI 统一设计语言与交互闭环（`DESIGN.md` 对齐）

| 编号 | 文件 | 发现的实质问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| C1 | `RoleWorkspaces.tsx`、`src/components/layout/PersonaSwitcher.tsx`、`src/data/personas.ts` | P8（`L797`）与 `PersonaSwitcher.tsx`（`L42`）使用非规范蓝色 `text-sky-600`，`personas.ts`（`L255`）使用 `text-sky-400`；P6 暗底使用 Tailwind 默认 `text-emerald-400` / `text-amber-400` | 收敛至 `DESIGN.md` 暖石工业色板（`text-amber-signal` / `text-moss` / `text-ink`），确保暗底与浅底对比度均清晰 |
| C2 | `RoleWorkspaces.tsx`（P3） | 点击 `Sync Batch to NetSuite` 后，`CM-2026-4418` 行状态徽章仍停留在 `Ready for NetSuite` | 联动 `synced` 状态，将 `CM-2026-4418` 徽章实时切换为苔绿色 `Synced to NetSuite`（中文：`已同步 NetSuite`） |
| C3 | `RoleWorkspaces.tsx`（P6） | 点击保存离线队列后，顶部仍静态显示 `3 queued locally` | 联动 `saved` 状态，队列数量动态由 `3` 增至 `4`，支持再次点击切换演示 |
| C4 | `RoleWorkspaces.tsx`（P7） | P7 使用 `DESIGN.md` §5 明确禁止的均等三列卡片布局（`md:grid-cols-3`） | 改造为 **62/38 非对称双栏**：左侧主卡突出 Tier-3（6.0%）返利悬崖差距 `$80,000` + `+$33,200 CAD` 激励与进度条，右侧纵向排布 `YTD Net Spend` 与 `Exclusivity Quota Pace` |
| C5 | `mobile-app/src/data/mobileData.ts`、`mobile-app/src/App.tsx` | 移动端 `OCR 98%` 未与桌面端对齐 | 同步更新为 `OCR 99.4%` 并重拍受影响截图（如发生变化） |

## 3. 不改什么（Non-Goals）

- 不引入真实 PostgreSQL、后端 API、NetSuite EDI 或真实 IoT 遥测流。
- 不修改 `03-sample-agreement-rule.json`（已确认为独立 Schema 校验样例，README 已明确标注）。
- 不破坏现有路由、中英双语切换、桌面端口 `5179` 与移动端独立子项目端口 `5181`。
- 不改动已验收的 `fieldtwin-prototype` 图片资源与 `Stitch` 原始归档结构。

## 4. 如何实现（实施顺序）

1. **阶段 1（`dddml-dotnet-tools`）**：更新 `04-postgresql-ddl-draft.sql`（A1–A5）→ 更新 `02-phase1-mvp-domain-model.md`（A6）→ 更新 `archify/candidate.archify.md` 并执行 `archify.mjs` 重建 `fieldtwin-big-picture.html`（A6）→ 更新 `README.md` 索引纳入 `07-audit-and-improvement-plan-r2.md`。
2. **阶段 2（`fieldtwin-prototype` 桌面与移动）**：修改 `src/data/mockData.ts`（B3）、`src/i18n/translations.ts`（B3–B4）、`src/components/layout/PersonaSwitcher.tsx`（C1）、`src/data/personas.ts`（C1）、`src/pages/RoleWorkspaces.tsx`（B1–B3、C1–C4）、`mobile-app/src/data/mobileData.ts`（B1–B2）、`mobile-app/src/App.tsx`（C5）。
3. **阶段 3（验证与提交）**：双端 `npm run build` → 脏口径 `grep` → 临时 preview + Playwright 实测 P3/P4/P6/P7/P8 与移动端 `5181`（确认 `0 console error`、`0 page error`、动态状态联动生效）→ 释放临时端口 → 双仓库 `git commit` & `git push`。

## 5. 如何验收

- **DDL 静态校验**：确认 `UNIQUE NULLS NOT DISTINCT`、`EXCLUDE USING gist`、`prevent_ledger_mutation()`、`ENABLE/FORCE ROW LEVEL SECURITY`（12 张核心业务表）、四眼原则与符号 `CHECK` 均无语法错配；所有 `REFERENCES` 目标表/列存在。
- **Archify 校验**：`archify.mjs finalize explainer` 返回 `status: "pass"`，`quality: "showcase"`，0 error，且消除第 33 行句长提示。
- **口径与构建校验**：桌面与移动端 `npm run build` 0 error；`grep` 检出 `text-sky-|FT-ECU-402.*1\.2h|FT-CH-118|FT-EC-4410|2,140|38\.4K|OCR 98%|SUB-KB-2026-0891` 为 0 命中。
- **真实浏览器验收**：点击 P3 `Sync Batch to NetSuite` 后 `CM-2026-4418` 徽章变为 `Synced to NetSuite`；点击 P6 `Save to Offline Queue` 后离线计数 `3 → 4`；P7 呈非对称双栏；P8 展示 `SUB-KB-9921` / `KB-V3800-FR09`；`mobile-app` 展示 `OCR 99.4%` 与 `Host OEM Direct`（Pin 03）。
- **工作区**：双仓库 `git status -s` 均为空且已推送远端。

## 6. 风险与回滚

- `btree_gist` 扩展在部分受限云托管 PostgreSQL 需 DBA 预开启，DDL 顶部将明确注明 `CREATE EXTENSION IF NOT EXISTS btree_gist;`。
- 若 P3/P6 状态联动改动引起 TypeScript 严苛检查报错，立即在同批次修复并通过 `npm run build` 复验。
- 本轮全部改动均为单批原子提交，可按 commit 独立回滚。
