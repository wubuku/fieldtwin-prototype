# FieldTwin 第十轮架构与 UI 深度审计与一次性改进规划（R10）

> **规划方法**：对照原始北美油田/工地设备经销初心需求，对前九轮未深挖的组件与文档（`SidebarRail.tsx`、`FieldEvidencePanel.tsx`、`personas.ts`、`useRebateSimulator.ts`、`AdjudicationVerdictPanel.tsx`、`05-user-personas-and-domain-model-reflection.md`、`04-postgresql-ddl-draft.sql` 头注释）执行全量考古，经 **3 轮连续零新增修改审视** 收口后一次性实施。

---

## 一、初心对照与本轮核心缺口

在 R7–R9 完成全库 21 表三层 `FORCE RLS`（8+9+4）、4 表 Append-Only 不可变保护及 PowerHaus FY26 规则 Schema 统一后，本轮从「角色权限最小化端到端闭合」与「前后端数据派生单一事实来源」两个维度发现并彻底封堵以下剩余缺口：

1. **`P11`（仓库 / RMA 质检员）在 `/warranty` 页面的金额泄露（P0）**：`P11` 在角色矩阵与 `personas.ts` 中明确声明 `canSeePricing: false`（无权查看或修改赔付金额，仅核验旧件与工单配件行），但 `WarrantyWorkbenchPage` 未将 `canSeePricing` 透传给 `AdjudicationVerdictPanel`，导致 `P11` 进入 `/warranty` 时仍可见全部申报/核定金额与最终赔付额。
2. **`P12`（经销商财务与配件主管）能力位与路由白名单矛盾（P0）**：`SidebarRail` 与 `App.tsx` 均允许 `P12` 进入 `/rebates` 对账贷/借项单与 `$75K` 备件库存考核，但 `personas.ts` 中 `P12` 的 `canSeeRebates` 仍误设为 `false`。
3. **文档与实现滞后（P1）**：`05-user-personas-and-domain-model-reflection.md` 仍残留两处旧术语（「引擎穿透映射」「外购发动机 OEM 穿透追偿」），且第四节演进清单未同步 V2 DDL 已落地的 RMA 三态验真、`major_component_serials_json`、21 表三层 `FORCE RLS`（8+9+4）与 4 表不可变触发器；`04-postgresql-ddl-draft.sql` 文件头变更摘要亦需同步。
4. **前端硬编码常量清理（P1）**：`FieldEvidencePanel.tsx` 中双维质保进度条百分比仍硬编码 `76.3%` / `92.1%`，`useRebateSimulator.ts` 中 `nextTierDeltaCad` 硬编码 `1_500_000` 而非从 `REBATE_TIERS` 动态计算。

---

## 二、问题清单与一次性解决方案（经 3 轮连续零修改收口）

### A. 文档与 DDL 头注释同步（`dddml-dotnet-tools`）

| 编号 | 级别 | 目标文件 | 考古发现的问题 | R10 一次性改进方案 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | **P1** | `05-user-personas-and-domain-model-reflection.md` | 第 23 行（P4）与第 106 行（反思 4）仍含旧术语「引擎穿透映射 / 外购发动机 OEM」；第四节 MVP 落地状态尚未同步 V2 DDL 已落地的 21 表三层 `FORCE RLS`（8+9+4）、4 表不可变触发器、RMA 三态验真列与 `major_component_serials_json`。 | 按 `GLOSSARY.md` 统一术语为「核心外购件穿透映射 / 核心外购件原厂穿透追偿」，并在第四节明确标注当前 V2 DDL 已落地的生产级安全与账本基线。 |
| **A2** | **P1** | `04-postgresql-ddl-draft.sql`<br>`README.md` | DDL 文件头 V2 升级清单停留在早期 7 条，未列出 21 表三层 `FORCE RLS`（8+9+4）、4 张 Append-Only 不可变账本表、协议人机激活约束与 RMA 三态验真列；`README.md` 需登记 R10。 | 补齐 DDL 文件头生产加固摘要（第 8–10 条），并在 `README.md` 登记 R10 规划。 |

### B. Web UI 权限闭环与细节精修（`fieldtwin-prototype`）

| 编号 | 级别 | 目标文件 | 考古发现的问题 | R10 一次性改进方案 |
| :--- | :--- | :--- | :--- | :--- |
| **U1** | **P0** | `src/pages/WarrantyWorkbenchPage.tsx`<br>`src/components/warranty/AdjudicationVerdictPanel.tsx` | `P11`（`canSeePricing: false`）进入 `/warranty` 联查工单时仍可见申报金额、核定金额与最终赔付金额。 | 透传 `canSeePricing={persona.canSeePricing}` 至 `AdjudicationVerdictPanel`，当 `!canSeePricing` 时将行项目金额列与最终赔付额统一掩码为 `金额已屏蔽 / MASKED`。 |
| **U2** | **P0** | `src/data/personas.ts` | `P12`（经销商财务与配件主管）在 `App.tsx` 与 `SidebarRail.tsx` 均可进入 `/rebates`，但 `canSeeRebates` 为 `false`。 | 将 `P12` 的 `canSeeRebates` 修正为 `true`，使能力位与路由守卫 100% 一致。 |
| **U3** | **P1** | `src/components/warranty/FieldEvidencePanel.tsx` | 日历与运行小时进度条宽度与 `92.1%` 徽标仍为硬编码字面量。 | 改为由 `DEALER_CONTEXT` 动态计算 `monthsPct` 与 `hoursPct`。 |
| **U4** | **P1** | `src/hooks/useRebateSimulator.ts` | `nextTierDeltaCad` 硬编码 `1_500_000` 而非从 `REBATE_TIERS` 动态查找下一档门槛。 | 改为动态检索 `REBATE_TIERS.find((tier) => tier.minCad > netYtdCad)`，保证档位配置变更时零漂移。 |

---

## 三、三轮收敛审计记录

- **收敛轮次 1（15 角色能力位 × 路由守卫全矩阵核对）**：逐一交叉比对 `personas.ts` 15 个角色的 `canSeePricing` / `canSeeRebates` / `canApproveOverride` 与 `App.tsx` `ALLOWED_SHARED_ROUTES` 及 `SidebarRail.tsx` 导航项，确认修复 U1（P11 金额掩码）与 U2（P12 `canSeeRebates`）后全 15 角色零矛盾。无新增。
- **收敛轮次 2（全仓文档术语复核）**：复核 `01`、`02`、`05`、`GLOSSARY.md` 与 `archify/candidate.archify.md`，确认清理 `05` 两处残存旧术语后全仓概念完全统一。无新增。
- **收敛轮次 3（构建与端到端边界终审）**：确认桌面端、移动端与 Archify 三端零告警零冲突。连续三轮零新增，开始一次性实施。
