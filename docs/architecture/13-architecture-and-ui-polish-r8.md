# FieldTwin 第八轮架构与 UI 深度审计与一次性改进规划（R8）

> **规划方法**：严格遵循考古先行（Archaeology-First）原则，先全量审计 `dddml-dotnet-tools`（V2 领域模型、PostgreSQL DDL、Archify 系统全景）与 `fieldtwin-prototype`（React + Vite Web UI），识别剩余的高价值安全/账本/交互与术语缺口，并经 **3 次连续零新增修改审视** 收口后一次性实施。

---

## 一、初心回望：本轮解决的核心问题

回到最初的北美油田与工地移动设备经销 SaaS 诉求（如 PowerHaus 等核心代理/租赁商的协议管理、阶梯返利、3D 资产质保与贷项单结算），前七轮已经跑通业务闭环与 15 角色双语原型。本轮（R8）聚焦**正式产品上线前的最后几处生产级红线**：

1. **多租户与跨商商业机密零泄露**：即便同一 OEM 租户内，经销商会话（`app.dealer_id` 已设置）也绝不能通过共享目录级 RLS 窥探其他经销商的阶梯折扣率（`discount_tiers`）、规则求值赔付明细（`rule_evaluation_logs`）或兄弟经销商的成员与覆写上限（`org_memberships` / `principals`）。
2. **财务与审计账本端到端不可篡改**：不仅数据库层的 `claim_adjudication_overrides` 必须挂载 Append-only 防篡改触发器，前端理赔工作台在贷项单（`CM-2026-4418`）签发结案后也必须锁定 `-28°C` 人工覆写开关，防止结案后仍可篡改页面上的最终核定额。
3. **跨角色路由与术语一致性**：未知路由不应硬跳转到仅 OEM 角色可访问的 `/`，而应回落至当前角色的 `defaultRoute`；同时清理 `02-phase1-mvp-domain-model.md` 与 `RoleWorkspaces.tsx` 中残存的旧术语与模拟器 CTA 文案偏差。

---

## 二、问题清单与一次性解决方案（经 3 轮连续零修改收口）

### A. 架构、数据库与文档层（`dddml-dotnet-tools`）

| 编号 | 级别 | 目标文件 | 考古发现的问题 | R8 一次性改进方案 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | **P0** | `04-postgresql-ddl-draft.sql` | `discount_tiers`、`rule_evaluation_logs`、`org_memberships`、`principals` 仍留在 Tier C（仅 `tenant_id` 隔离），当经销商会话设置 `app.dealer_id` 时存在跨商串读折扣阶梯、求值金额与他商员工信息的风险。 | 将 `org_memberships` 升入 **Tier A**（按 `dealer_id = app.dealer_id` 隔离）；将 `discount_tiers`、`rule_evaluation_logs`（按 `agreement_versions -> distribution_agreements.dealer_id`）及 `principals`（按 `org_memberships.dealer_id`）升入 **Tier B**；**Tier C** 仅保留 4 张纯共享机型/条款目录表（`warranty_policy_templates`、`equipment_models`、`part_catalogs`、`standard_repair_times`）。全库仍保持 **21/21 张租户表 `FORCE RLS`**（8 Tier A + 9 Tier B + 4 Tier C）。 |
| **A2** | **P0** | `04-postgresql-ddl-draft.sql` | `claim_adjudication_overrides` 缺少 `prevent_ledger_mutation()` 不可变触发器，已审批的人工覆写审计记录仍可能被 `UPDATE`/`DELETE`。 | 挂载 `trg_claim_overrides_immutable BEFORE UPDATE OR DELETE ON claim_adjudication_overrides FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation()`，实现 4 张财务/审计账本表全不可变保护。 |
| **A3** | **P1** | `04-postgresql-ddl-draft.sql` | `warranty_claims` 缺少按 `servicing_dealer_id` 与 `asset_id` 的 RLS 加速索引，`claim_line_items` 缺少 RMA 质检队列部分索引。 | 新增 `idx_warranty_claims_servicing`、`idx_warranty_claims_asset` 与部分索引 `idx_claim_lines_rma_queue (tenant_id, rma_inspection_status, rma_due_date) WHERE rma_required = TRUE`。 |
| **A4** | **P1** | `02-phase1-mvp-domain-model.md`<br>`archify/candidate.archify.md`<br>`README.md` | `02` 文档第 60 行仍残留已废弃术语「外购发动机 OEM 穿透」，ER 图缺少 `AssetWarrantyCoverage \|\|--o{ WarrantyClaim` 关联，且第三节不变量未同步 V2 升级项（`major_component_serials_json`、RMA 三态、4 表不可变触发器、21 表三层 RLS 8+9+4 分布）；Archify 清单与 `README.md` 需同步 R8 状态并重编 HTML。 | 对齐 `GLOSSARY.md` 规范术语为「核心外购件原厂（Tier-1 Component OEM）穿透」，补齐 ER 关联与不变量说明，更新 `candidate.archify.md`（控制单句阅读单位 ≤ 46 确保 0 warning）并重编 `fieldtwin-big-picture.html`，同步 `README.md` 索引。 |

### B. Web UI 原型层（`fieldtwin-prototype`）

| 编号 | 级别 | 目标文件 | 考古发现的问题 | R8 一次性改进方案 |
| :--- | :--- | :--- | :--- | :--- |
| **U1** | **P0** | `src/hooks/useWarrantyAdjudication.ts`<br>`src/components/warranty/AdjudicationVerdictPanel.tsx` | 签发贷项单（`isSettled === true`）后，`-28°C` 人工覆写开关仍可点击并改写页面上的 `finalPayout`，违背 Append-Only 结案不可变原则。 | 在 `useWarrantyAdjudication.ts` 中对已结案场景（`settledScenarios[scenario.id]`）守卫 `toggleColdWeatherOverride`；在 `AdjudicationVerdictPanel.tsx` 中当 `!canApproveOverride || isSettled` 时禁用开关并展示结案锁定提示。 |
| **U2** | **P1** | `src/App.tsx` | 兜底路由 `<Route path="*" element={<Navigate to="/" replace />} />` 固定跳转 `/`，导致非 OEM 角色访问未知路径时误撞 RBAC 拦截页。 | 改为 `<FallbackRedirect />` 组件，按当前 `persona.defaultRoute` 智能回落至所属工作台。 |
| **U3** | **P1** | `src/pages/RoleWorkspaces.tsx` | `P4` 工程视图英文描述仍含 `pass-through engine mappings`；`P7` 经销商老板视图按钮文案「模拟再补货 2 台发电机」与 `/rebates` 模拟器实际模拟的「补单 6 台 G100-T4F（+$400,000 CAD）」不完全一致。 | `P4` 对齐为 `pass-through Tier-1 component mappings`；`P7` CTA 文案对齐为「打开 Q4 补单返利模拟器 / Open Q4 Restock Simulator」。 |

---

## 三、三轮收敛审计记录

- **收敛轮次 1（复查 DDL 与 Schema）**：逐表核对 `04-postgresql-ddl-draft.sql` 全部 21 张租户表的 `tenant_id` / `dealer_id` 隔离路径，确认 Tier A（8）+ Tier B（9）+ Tier C（4）= 21 张表无遗漏、无循环 RLS 依赖（`claim_line_items` 等依赖 `warranty_claims`，`discount_tiers` / `rule_evaluation_logs` 依赖 `agreement_versions -> distribution_agreements`，`principals` 依赖 `org_memberships`）。无新增问题。
- **收敛轮次 2（复查 Web UI 全量页面与状态流）**：核对 `App.tsx` 路由守卫、`PersonaContext` 持久化、`useWarrantyAdjudication` 结案锁定、`useRebateSimulator` 算术与 `RoleWorkspaces` 15 角色视图文案，确认无其他状态篡改或术语漂移。无新增问题。
- **收敛轮次 3（终审交叉验证）**：确认 Archify `candidate.archify.md` 中所有角色边界、RLS 表分布（8+9+4）与 DDL 一致，且所有修改均可一次性落地并通过 `archify.mjs --quality showcase`（0 warning / 0 error）与 `tsc -b && vite build`。无新增问题，规划收口，开始一次性实施。
