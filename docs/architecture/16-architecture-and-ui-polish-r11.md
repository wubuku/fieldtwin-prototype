# FieldTwin 第十一轮深度审计与一次性改进规划（R11）

> **规划方法**：严格遵循「先全仓代码/文档考古 → 形成自包含问题清单与解决方案 → 多轮回看校验直至连续 3 轮无修改 → 一次性批量实施并验证推送」原则，从**资深架构师 + 资深产品经理 + 全栈开发工程师**三重视角，对照原始北美油田/工地设备经销需求与 `GLOSSARY.md` 展开深度排查。

---

## 一、初心回望与总体评估

对照原始北美需求文档（`设备原厂 OEM → 区域经销商/租赁商 PowerHaus → 终端施工方`；按序列号管资产、累计阶梯返利、独家代理年度配额与最低备件库存、双维度在保与 SRT/出车/RMA/核心外购件穿透追偿、`AI 读懂 + 确定性引擎算准`），截至 R10，核心领域模型（22 张表 / 21 张租户表三层 `FORCE RLS` / 4 张 Append-only 防篡改表）、可执行规则 Schema 与样本、Archify 全景图及桌面端 + 移动端双原型已高度收敛。

本轮（R11）通过跨仓库源码与文档深度考古，捕获 **7 项高价值结构性收口缺陷**（3 项后端架构/DDL/文档 + 4 项前端 RBAC 路由安全、脱敏一致性与单数据源绑定）：

---

## 二、问题清单与一次性解决方案

### A. 架构、DDL 与核心文档（`dddml-dotnet-tools`）

| 编号 | 优先级 | 位置 | 发现问题 | 一次性解决方案 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | **P0** | `04-postgresql-ddl-draft.sql` (`prevent_ledger_mutation()`) | `settlement_documents` 允许 `UPDATE` 仅用于回写 ERP 同步字段（`erp_sync_status`、`erp_doc_id`），但 `IS DISTINCT FROM` 防篡改守卫遗漏了 **6 个不可变财务/审计列**：`tenant_id`、`source_type`、`reversed_doc_id`、`source_currency`、`settlement_currency`、`issued_at`，存在已过账凭证币种或归属被意外改写的风险。 | 将 `prevent_ledger_mutation()` 中 `settlement_documents` 的 `IS DISTINCT FROM` 列表补全至全部 **14 个不可变列**，确保过账后仅允许更新 `erp_sync_status` 与 `erp_doc_id`。 |
| **A2** | **P1** | `04-postgresql-ddl-draft.sql` (`warranty_claims.status`, `claim_adjudication_overrides`)、`02-phase1-mvp-domain-model.md`、`archify/candidate.archify.md` | `warranty_claims.status` 缺少显式的 `PENDING_SECOND_APPROVAL`（二线四眼复核中）状态；且 `claim_adjudication_overrides` 已挂接不可变触发器并强制 `NOT requires_second_signoff OR second_approved_by IS NOT NULL`，缺少对该两阶段提交语义的显式状态机与注释对齐。 | 在 `warranty_claims.status` 枚举中新增 `PENDING_SECOND_APPROVAL`，在 `claim_adjudication_overrides` 注释中明确「超一线阈值（`> $250 CAD`）工单先进入 `PENDING_SECOND_APPROVAL`，待 `P10` 复核通过后原子写入不可变覆写记录」；同步更新 `02-phase1-mvp-domain-model.md` 状态机与 `archify/candidate.archify.md` 并重新编译 Archify HTML。 |
| **A3** | **P1** | `01-domain-knowledge-and-product-proposal.md` (L36)、`README.md` | `01` 文档第 36 行仍残留最后一处旧称 `引擎原厂独立质保（Pass-through Warranty）`；`README.md` 中 `03-sample-agreement-rule.json` 描述仍停留在旧版「独立合成样例」，未反映 R9 已统一对齐至 PowerHaus FY26（`AGR-CA-2026-PH01`）。 | 将 `01` 文档第 36 行统一为 `核心外购件原厂（Tier-1 Component OEM / Pass-Through Vendor）独立质保（Pass-through Warranty）`，同步更新 `README.md` 索引说明并登记 `16-architecture-and-ui-polish-r11.md`。 |

### B. Web UI 与移动端原型（`fieldtwin-prototype`）

| 编号 | 优先级 | 位置 | 发现问题 | 一次性解决方案 |
| :--- | :--- | :--- | :--- | :--- |
| **B1** | **P0** | `src/App.tsx` | 共享路由（`/`、`/warranty`、`/rebates`）已有 `<RouteGuard>`，但全部 14 条 `/role/*` 专属路由（如 `/role/finance`、`/role/dealer-exec`、`/role/platform-ops`）均未挂载路由守卫。受限角色（如 `P6` 现场技师、`P8` Kubota、`EU` 终端用户）若直接访问 `/role/finance` 可绕过 RBAC 看到敏感财务账本与金额。 | 在 `src/App.tsx` 补齐 `RoleRouteGuard`，校验当前角色是否匹配该 `/role/*` 路由白名单，越权访问时复用统一 RBAC/RLS 拦截卡片并引导返回 `persona.defaultRoute`。 |
| **B2** | **P0** | `src/components/warranty/AdjudicationVerdictPanel.tsx`、`src/pages/WarrantyWorkbenchPage.tsx` | 当 `P11`（RMA 质检员，`canSeePricing: false`）访问 `/warranty` 时，表格单元格已脱敏，但 `ruleNote`（如 `封顶 $250`、`（$500）`）及极寒覆写区块说明（`+$142.50 CAD`）仍会透出金额数字；底部只读提示文案仅写 `P1`，与开关提示 `P1/P10` 不一致。 | 在 `AdjudicationVerdictPanel.tsx` 中当 `!canSeePricing` 时对 `ruleNote` 中的金额字段脱敏并隐藏极寒覆写金额说明卡片，同时将底部锁提示统一为 `P1/P10`。 |
| **B3** | **P1** | `src/pages/RoleWorkspaces.tsx`、`src/components/home/AlbertaFieldPulse.tsx` | `P7`（`DealerExecView`）、`P12`（`DealerFinancePartsView`）、`EU`（`EndUserQrView`）以及首页 `AlbertaFieldPulse.tsx` 仍存在多处硬编码业务数值（`$1.42M`、`$80,000`、`+$33,200`、`94.7%`、`78.9%`、`$82,400 / $75,000`、`5.7 / 24.0 MOS`、`157.6 / 2,000 HRS`），未从 `mockData.ts`（`DEALER_CONTEXT`、`INITIAL_LEDGER_ENTRIES`、`REBATE_TIERS`、`ANNUAL_EXCLUSIVITY_QUOTA_CAD`）单源派生。 | 在 `RoleWorkspaces.tsx` 与 `AlbertaFieldPulse.tsx` 中改为直接基于 `mockData.ts` 单一数据源动态计算 YTD 净采购、Tier-3 差距与增量释放、配额达成率、备件库存达标率及双维质保剩余量，彻底消除跨页面漂移风险。 |
| **B4** | **P1** | `mobile-app/src/App.tsx` | 移动端离线状态栏断网分支硬编码 `Red Deer 14号井`（未跟随切换后的 `asset.site`）；3D Twin 页质保徽标硬编码 `在保 (18.3/24月)`（切换到已过保设备 `PH-LT20-2023-44109` 时显示错误）；同步队列卡片总大小硬编码 `12.4 MB`（新增离线草稿后不更新）。 | 分别改为绑定 `${asset.site}`、基于 `asset.inWarranty / asset.monthsUsed / asset.monthsMax` 动态渲染在保/过保徽标，以及动态汇总 `queue` 中待同步项的 MB 体积。 |

---

## 三、多轮自检收敛记录（连续 3 轮零修改定稿）

- **考古第 1 轮**：全仓扫描文档旧术语、DDL 约束/触发器/RLS、Schema 校验、桌面端 15 角色路由与组件、移动端离线 App，形成 A1–A3 与 B1–B4 共 7 项清单。
- **考古第 2 轮（校验）**：复核 `GLOSSARY.md`、`03-rule-engine-agreement-schema.json`、`03-sample-agreement-rule.json`、`SidebarRail.tsx` 与 `personas.ts` 权限矩阵，确认无其他漂移或遗漏 → **无新增修改（连续干净 1/3）**。
- **考古第 3 轮（校验）**：交叉核对 `HeroDigitalTwin.tsx`、`SemanticBindingRail.tsx`、`EvidenceLightbox.tsx`、`useWarrantyAdjudication.ts` 与 `useRebateSimulator.ts`，确认状态机、灯箱键盘无障碍与金额计算均无遗漏 → **无新增修改（连续干净 2/3）**。
- **考古第 4 轮（校验）**：对照原始北美需求 5 大业务模块与 3 层主体隔离边界最终复核 A1–A3、B1–B4 方案无冲突、无返工 → **无新增修改（连续干净 3/3，规划锁定，进入一次性批量实施）**。

---

## 四、一次性实施与验证验收标准

1. **后端文档与架构验收**：
   - `04-postgresql-ddl-draft.sql`、`02-phase1-mvp-domain-model.md`、`01-domain-knowledge-and-product-proposal.md`、`README.md`、`archify/candidate.archify.md` 同步完成；
   - `archify.mjs finalize ... --quality showcase` 输出 `validate:pass`、`deliver:pass`、`check:pass`（0 告警 0 错误）。
2. **前端双原型验收**：
   - 桌面端 `BROWSERSLIST="defaults" npx tsc -b && BROWSERSLIST="defaults" npx vite build` 0 错误通过；
   - 移动端 `mobile-app/` `npx tsc --noEmit && npx vite build` 0 错误通过。
3. **版本控制验收**：
   - `dddml-dotnet-tools` 与 `fieldtwin-prototype` 均完成 `git commit` 与 `git push`，`git status -s` 为空。
