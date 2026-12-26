# FieldTwin 第十四轮深度审计与改进规划（R14：全库 21 表读写分离 `FORCE RLS`、理赔覆写结案状态守卫与移动端离线同步防呆）

> **审查日期**：2026-12-25  
> **审查视角**：资深产品经理 × 资深架构师 × 全栈开发工程师  
> **审查原则**：先完成全仓代码与文档考古，收敛为一次性、成体系的改进规划，经三轮零修改自我复核后批量落地，并同步验证 Archify（`--quality showcase`）与双端（桌面端 `5179` + 移动端 `5181`）编译与提交通道。

---

## 一、初心对照与本轮架构深度反思

在 R1–R13 完成六大模块领域模型、PowerHaus FY26 规则引擎 Schema/样例、`HOUSE_ACCOUNT_COMMISSION` 大客户区域服务分佣、全库 21 表三层 `FORCE RLS` 读隔离、4 表不可变账本以及桌面端/移动端 `NO PRICING` 脱敏闭环后，本轮从 **「数据库写权限越权防线」** 与 **「双端真实交互状态一致性」** 两个深水区切入，发现了 5 项极具实战价值的高优先级缺陷：

1. **PostgreSQL RLS 缺失读写分离导致「跨商篡改索赔」与「经销商伪造财务凭证」漏洞（P0）**：
   - 此前 `04-postgresql-ddl-draft.sql` 第 7 节为 21 张租户表创建的全部 `CREATE POLICY` 均未指定 `FOR SELECT / FOR INSERT / FOR UPDATE / FOR DELETE`，在 PostgreSQL 中默认等价于 `FOR ALL` 且 `WITH CHECK = USING`。
   - 后果一：在 `warranty_claims`（及其子表 `claim_line_items`、`claim_evidences`、`claim_adjudication_overrides`）上，只具备“查看名下资产异地维保记录”权限的销售/托管经销商，实际上被 RLS 放行了对其他维修经销商工单的 `INSERT/UPDATE/DELETE`，且经销商甚至可直接向 `claim_adjudication_overrides` 插入人工覆写记录。
   - 后果二：在 17 张主机厂权威商业/财务/目录表（`settlement_documents`、`sales_transactions`、`annual_quotas`、`distribution_agreements`、`agreement_versions`、`discount_tiers`、`org_memberships`、`principals`、`asset_warranty_coverages`、`part_catalogs`、`standard_repair_times` 等）上，经销商会话（`app.dealer_id IS NOT NULL`）被 RLS 放行了写操作，一旦应用层出现鉴权绕过，经销商可向自身签发伪造 `CREDIT_MEMO`、篡改年度配额或自提 `org_memberships.role_code`。
2. **理赔工作台切换场景破坏已结案极寒覆写金额（P0）**：
   - `useWarrantyAdjudication.ts` 的 `selectScenario` 在切离 `starter` 时会强制执行 `setColdWeatherOverride(false)`。若 `P1` 开启 `-28°C` 覆写并完成结案（核定 `$630.00 CAD`），随后切换查看 `engine` 或 `filter` 再切回 `starter`，`settledScenarios['starter']` 仍为 `true`（开关已锁定），但展示金额被静默重置回 `$487.50 CAD`。
3. **移动端 `仅 Wi-Fi 上传` 开关未接入同步逻辑且 Toast 存在竞态（P1）**：
   - `mobile-app/src/App.tsx` 中 `wifiOnly` 仅控制开关外观，`handleSyncAll` 在 `LTE 在线` 且 `wifiOnly = true` 时仍会直接同步；`showToast` 连续点击时未清理上一次 `setTimeout`；两个开关与冲突裁决弹窗缺少 `role="switch"` / `aria-checked` / `role="dialog"` / `Escape` 无障碍支持。
4. **桌面端无障碍与治理视图同步缺口（P1）**：
   - `EvidenceLightbox.tsx` 关闭按钮 `aria-label` 硬编码英文；`PersonaSwitcher.tsx` 缺少 `aria-haspopup="menu"`；`P9`（租户 IT 管理员）与 `OPS`（平台运维）视图中的 RLS 说明仍停留在“读隔离”口径，未同步 R14 的读写分离 `FORCE RLS`（17 OEM 独占写 + 3 维修商可写 + 1 现场追加）。

---

## 二、问题清单与一次性解决方案

| 编号 | 优先级 | 涉及仓库 / 文件 | 问题描述 | 一次性落地解决方案 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | **P0** | `dddml-dotnet-tools`: `04-postgresql-ddl-draft.sql` | 全部 21 张租户表的 `FORCE RLS` 均默认 `FOR ALL`，未拆分 `FOR SELECT` 与写策略，导致跨商篡改索赔与经销商越权写入主机厂商业/财务/权限表 | 升级 Section 7 为**全库 21 表读写分离三层 `FORCE RLS`（无环 DAG）**：17 张 OEM 权威表（7 Tier A + 6 Tier B + 4 Tier C）保持三层 `FOR SELECT`，`INSERT/UPDATE/DELETE` 严格限定 `app.dealer_id IS NULL`；3 张维修商可写表（`warranty_claims`、`claim_line_items`、`claim_evidences`）读含销售/托管商，写严格限定 `servicing_dealer_id = app.dealer_id` 或 OEM；`meter_readings` 放行所属资产经销商 `FOR INSERT`，`UPDATE/DELETE` 仅 OEM。 |
| **A2** | **P1** | `dddml-dotnet-tools`: `GLOSSARY.md`、`05-user-personas-and-domain-model-reflection.md`、`archify/candidate.archify.md`、`README.md`、`archify/fieldtwin-big-picture.html` | 词汇表、反思文档与 Archify 全景页仍只描述“21 表三层读隔离”，未反映 R14 读写分离与无环 DAG 约束 | 同步更新词汇表、05 反思文档、README 索引与 Archify 源码，重新编译并校验 `fieldtwin-big-picture.html`（`--quality showcase`）。 |
| **B1** | **P0** | `fieldtwin-prototype`: `src/hooks/useWarrantyAdjudication.ts` | 切换理赔场景时重置 `coldWeatherOverride`，导致已结案含极寒覆写的 `starter` 场景在切回后金额回退为 `$487.50` 且开关锁定 | 将单一布尔态重构为按场景隔离的 `overrideByScenario: Record<string, boolean>`，切换场景不再清空已有覆写状态，保障结案前后金额严格一致。 |
| **B2** | **P1** | `fieldtwin-prototype`: `mobile-app/src/App.tsx` | `Wi-Fi Only` 开关未在 `handleSyncAll` 中生效；`showToast` 缺少定时器清理竞态防护；开关与冲突弹窗缺少无障碍属性与 `Escape` 关闭 | 在 `handleSyncAll` 中落实 `isOnline && wifiOnly` 拦截与双语提示；用 `toastTimerRef` 消除定时竞态；补齐 `role="switch"`、`aria-checked`、`role="dialog"`、`aria-modal` 与 `Escape` 监听。 |
| **B3** | **P1** | `fieldtwin-prototype`: `src/components/warranty/EvidenceLightbox.tsx`、`src/components/layout/PersonaSwitcher.tsx`、`src/pages/RoleWorkspaces.tsx` | Lightbox 关闭按钮无障碍标签未双语化；角色切换器缺 `aria-haspopup`；`P9`/`OPS` 视图未同步 R14 读写分离 RLS 口径 | 补全双语 `aria-label` 与 `aria-haspopup="menu"`；在 `ItAdminConsoleView`（`P9`）与 `PlatformOpsView`（`OPS`）同步 21 表读写分离 `FORCE RLS`（17 OEM 独占写 + 3 维修商可写 + 1 现场追加）。 |

---

## 三、三轮零修改自我复核记录

- **复核轮次 1（PostgreSQL 16 RLS 语法与无环 DAG 校验）**：逐条核对 21 张租户表策略：`FOR SELECT` / `FOR DELETE` 仅含 `USING`，`FOR INSERT` 仅含 `WITH CHECK`，`FOR UPDATE` 同时含 `USING` 与 `WITH CHECK`；确认表分布 `Tier A (8) + Tier B (9) + Tier C (4) = 21` 与写权限分布 `OEM 独占写 (17) + 维修商可写 (3) + 现场追加 (1) = 21` 完全吻合；核验依赖链严格无环（`equipment_assets` 不回查 `warranty_claims`），无递归死循环风险。零修改。
- **复核轮次 2（桌面端 Hook 与移动端状态机边界校验）**：核对 `overrideByScenario` 在 `starter`/`engine`/`filter` 间任意切换及结案后的状态不变性；核对移动端 `handleSyncAll` 在离线、LTE + Wi-Fi Only 开启、LTE + Wi-Fi Only 关闭三种组合下的提示与行为一致；核对 `P9`/`OPS` 治理看板口径与 DDL 完全一致。零修改。
- **复核轮次 3（术语、范围边界与构建门禁校验）**：核对所有文案严格遵循 `GLOSSARY.md`（无已废弃术语）；确认 `dddml-dotnet-tools` 仅改动 `docs/drafts/oilfield-equipment-distribution-saas/` 范围，不触碰同仓其他并行会话目录；确认 Archify `--quality showcase` 及双端 `tsc && vite build` 校验路径就绪。零修改。
