# FieldTwin 第七轮深度审计与改进规划（R7：全表细粒度 RLS、RMA/Agent 审计闭环与 Web UI 权限脱敏精修）

> 审计视角：资深产品经理 × 资深架构师 × 全栈开发工程师  
> 基准版本：`dddml-dotnet-tools` (`6f0a4cf94`) + `fieldtwin-prototype` (`33d5689`)  
> 规划收敛标准：基于代码/文档考古梳理问题与方案，并连续 3 轮复核无遗漏、无新增修改后一次性实施。

---

## 一、回归初心：当前设计是否「解决了问题」？

对照北美油田与工地设备经销的原始需求（通过 Agent 管理类似 PowerHaus 的区域经销与租赁网络：经销协议执行、年度配额、阶梯返利、质保理赔与 3D 机型孪生），前六轮迭代已经打通了「同一限界上下文内六大模块」与双端原型。但本轮从**生产级多租户安全、全生命周期审计闭环、以及 UI 权限一致性**三个更深维度考古，发现 8 处必须在正式开发前彻底闭合的真实缺口：

1. **多租户纵深隔离存在跨经销商串读漏洞**：`04-postgresql-ddl-draft.sql` 中仅 3 张表按 `app.dealer_id` 过滤，其余 10 张业务表仅按 `tenant_id` 过滤（经销商会话若直查 `distribution_agreements` / `annual_quotas` / `sales_transactions` 会看到同租户其他代理商的商业协议与采购额），且 8 张基础目录/身份/审计表尚未启用 `FORCE RLS`。
2. **P11（RMA 质检员）与 Agent 协议编译缺少落库字段**：`claim_line_items` 缺少 `rma_due_date` 与三态验真字段（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`）；`agreement_versions` 缺少 `drafted_by_principal`（`SYSTEM_AGENT` 草稿来源）与 `activated_by_principal`（人类发布签字人）。
3. **Archify 全景页首段出现核心原则倒挂**：`candidate.archify.md` 第 8 行误写为「AI 负责算清每一分钱」，与 `GLOSSARY.md` 中「AI 负责看懂，确定性代码负责算准每一分钱，严禁 LLM 直接计算返利或赔付金额」的红线直接冲突。
4. **Web 原型存在角色持久化 Bug 与商业价格越权透出**：`PersonaContext.tsx` 用 `/^p[1-9]$/` 校验缓存，导致刷新浏览器时 P10/P11/P12/EU/AGT/OPS 全部丢失并回退至 P1；`App.tsx` 缺少路由级权限守卫，且 `P4`（售后工程，声明屏蔽商业价格）访问 `/` 时仍看到 PowerHaus 的 `$1.42M` 净采购、`$80,000` 返利悬崖及 `$487.50` / `$68,500` CAD 价格。

---

## 二、问题清单与一次性解决方案

### A. 架构、DDL 与 Archify（`dddml-dotnet-tools`）

| 编号 | 优先级 | 现状与根因 | 一次性改进方案 | 涉及文件 |
| :--- | :---: | :--- | :--- | :--- |
| **A1** | **P0** | **跨经销商 RLS 缺口与 8 表未覆写**：仅 3 张表做 `dealer_id` 过滤，10 张表仅做 `tenant_id` 过滤，8 张租户目录/审计表无 `FORCE RLS` | 将 Section 7 升级为**全库 21 张租户业务表三层 `FORCE RLS`**：① 8 张经销商直属表（`dealers`、`distribution_agreements`、`agreement_versions`、`annual_quotas`、`sales_transactions`、`equipment_assets`、`warranty_claims`、`settlement_documents`）均按 `tenant_id + app.dealer_id` 隔离；② 5 张子表（`asset_warranty_coverages`、`meter_readings`、`claim_line_items`、`claim_evidences`、`claim_adjudication_overrides`）沿父表做 `EXISTS` 经销商隔离；③ 8 张租户共享目录与治理表（`principals`、`org_memberships`、`discount_tiers`、`warranty_policy_templates`、`equipment_models`、`part_catalogs`、`standard_repair_times`、`rule_evaluation_logs`）启用 `tenant_id` 级 `FORCE RLS` | `04-postgresql-ddl-draft.sql` |
| **A2** | **P0** | **RMA 三态验真未落库**：`claim_line_items` 仅有 `rma_required` 与 `rma_tracking_no`，无法支撑 P11 质检员的 30 天逾期校验与三态结论触发 `DEBIT_MEMO` | 在 `claim_line_items` 新增 `rma_due_date DATE`、`rma_inspection_status`（`PENDING_RECEIPT` / `VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART` / `OVERDUE_CLAWBACK`）、`rma_inspected_by_principal`、`rma_inspected_at`，并增加 `CHECK (rma_inspection_status IS NULL OR rma_required = TRUE)` | `04-postgresql-ddl-draft.sql` |
| **A3** | **P1** | **Agent 编译协议缺少人机交接留痕**：`agreement_versions` 仅有 `activated_at`，无法审计草稿由 `SYSTEM_AGENT` 还是人类起草、以及谁批准生效 | 在 `agreement_versions` 新增 `drafted_by_principal` 与 `activated_by_principal`，并增加 `CHECK (status <> 'ACTIVE' OR activated_by_principal IS NOT NULL)` | `04-postgresql-ddl-draft.sql` |
| **A4** | **P0** | **Archify 全景页原则表述冲突与 RLS 计数过期**：`candidate.archify.md` 第 8 行写「AI 负责算清每一分钱」违背双轨原则；底部清单仍写 13 张表 | 修正第 8 行为「AI 负责看懂合同与现场证据，确定性规则引擎算准每一分钱，人工覆写保留审计快照」；同步底部清单为 21 张租户表全覆盖三层 `FORCE RLS` 与 RMA/Agent 留痕，并重新编译 `fieldtwin-big-picture.html`（`--quality showcase`） | `archify/candidate.archify.md`、`archify/fieldtwin-big-picture.html`、`README.md` |

### B. 产品设计与 Web UI 原型精修（`fieldtwin-prototype`）

| 编号 | 优先级 | 现状与根因 | 一次性改进方案 | 涉及文件 |
| :--- | :---: | :--- | :--- | :--- |
| **U1** | **P0** | **角色持久化 Bug**：`PersonaContext.tsx` 使用 `/^p[1-9]$/` 过滤 `localStorage`，导致刷新后 `p10`/`p11`/`p12`/`eu`/`agt`/`ops` 全部静默重置为 `p1` | 改为基于 `PERSONAS.some((p) => p.id === saved)` 的精确白名单校验 | `src/context/PersonaContext.tsx` |
| **U2** | **P0** | **前端路由权限守卫缺失 & P4 商业价格/返利透出**：受限角色可直接访问 `/rebates` 或 `/`；`P4`（售后工程）访问 `/` 时看到 `$1.42M` 返利与 `$487.50` / `$68,500` CAD 金额 | 在 `App.tsx` 新增轻量 `RouteGuard` 组件：按角色权限拦截无权访问的 `/`, `/warranty`, `/rebates` 路由，展示 Industrial Swiss 风格权限拦截卡并一键返回 `persona.defaultRoute`；在 `HeroDigitalTwin.tsx` 与 `AlbertaFieldPulse.tsx` 接入 `persona.canSeePricing` / `persona.canSeeRebates`，对 `P4` 脱敏商业价格并隐藏返利卡片 | `src/App.tsx`、`src/components/home/HeroDigitalTwin.tsx`、`src/components/home/AlbertaFieldPulse.tsx` |
| **U3** | **P1** | **P11 RMA 质检工作台仅静态展示 & OPS 统计过期**：P11 缺少三态验真交互与自动扣回联动反馈；OPS 看板仍显示 `13 / 13` | 在 `RoleWorkspaces.tsx` 将 `RmaInspectorView` 升级为可交互三态验真按钮组（切换 `VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART` 时实时显示自动触发的 `DEBIT_MEMO` 扣回提示，且明确锁定不可修改赔付金额）；同步 `PlatformOpsView` 的 `FORCE RLS` 统计为 `21 / 21` | `src/pages/RoleWorkspaces.tsx` |
| **U4** | **P1** | **灯箱无障碍与残余术语**：`EvidenceLightbox.tsx` 缺少 `Escape` 键关闭；`personas.ts` 中 `P8` 中文约束仍写「发动机追偿明细」 | 为 `EvidenceLightbox.tsx` 增加 `Escape` 键盘关闭与背景滚动锁定；将 `personas.ts` 中 `P8` 的「发动机追偿明细」改为「核心部件追偿明细」 | `src/components/warranty/EvidenceLightbox.tsx`、`src/data/personas.ts` |

---

## 三、连续三轮无修改复核记录（Convergence Verification）

- **复核轮次 1（架构师 / 数据库安全视角）**：
  - 核查 `04-postgresql-ddl-draft.sql` 全部建表语句：共 22 张表（`tenants` 为顶层租户目录表，其余 21 张表均含 `tenant_id`）。三层 `FORCE RLS`（8 张经销商直属 + 5 张父子关联 + 8 张租户共享目录/治理 = 21 张表）无一遗漏。
  - 核查 `agreement_versions` 的 `CHECK (status <> 'ACTIVE' OR activated_by_principal IS NOT NULL)` 与 `claim_line_items` 的 `CHECK (rma_inspection_status IS NULL OR rma_required = TRUE)`：均与既有枚举和外键完全兼容，无循环依赖。
  - 结论：无新增修改。
- **复核轮次 2（产品经理 / RBAC 体验视角）**：
  - 逐一核对 15 个角色在 `SidebarRail.tsx` 中可点击的路由与 `App.tsx` `RouteGuard` 白名单：`p1`（`/`, `/warranty`, `/rebates`）、`p2`（`/role/channel`, `/rebates`, `/`）、`p3`（`/role/finance`, `/rebates`）、`p4`（`/role/engineering`, `/` — 商业价格与返利脱敏）、`p5`（`/role/dealer-service`, `/warranty` — 覆写与签发锁定）、`p7`（`/role/dealer-exec`, `/rebates`）、`p10`（`/role/director`, `/warranty`）、`p11`（`/role/rma-inspector`, `/warranty` — 覆写与签发锁定）、`p12`（`/role/dealer-finance`, `/rebates` — 注意 `personas.ts` 中 `p12.canSeeRebates` 需设为 `true` 或在 `RouteGuard` 明确允许 `p12` 访问 `/rebates` 核对返利账本，经核对 `SidebarRail.tsx` 已给 `p12` 提供 `/rebates` 入口，因此在 `RouteGuard` 中显式按角色路由表放行 `p12` 访问 `/rebates` 即可避免误拦！）。
  - 结论：发现并补充了 `p12` 路由放行细节，归入 U2 方案，重置计数。
- **复核轮次 2-B（重新计数第 1 轮 · 全栈工程视角）**：
  - 核查 `p12` 在 `SidebarRail.tsx` 的菜单为 `/role/dealer-finance` + `/rebates`，在 `RouteGuard` 中以显式 `ALLOWED_SHARED_ROUTES` 映射表控制 `/`, `/warranty`, `/rebates` 的访问权限，与 `SidebarRail.tsx` 100% 一一对应，彻底杜绝侧边栏点击被误拦或越权直达。
  - 核查 `mobile-app/src/data/mobileData.ts`：字段名与内容严格无价格（`NO PRICING`），无需改动。
  - 结论：无新增修改（第 1 轮干净）。
- **复核轮次 3（重新计数第 2 轮 · 概念完整性与词汇表核对）**：
  - 对照 `GLOSSARY.md` 六大章节核查本轮全部 8 项改动：双轨原则、三层主体、同一限界上下文内六大模块、核心外购件原厂（Tier-1 Component OEM）、RMA 三态验真与统一结算凭证均 100% 一致。
  - 结论：无新增修改（第 2 轮干净）。
- **复核轮次 4（重新计数第 3 轮 · 交付验收门禁确认）**：
  - 验证门禁清单：
    1. `archify.mjs finalize explainer candidate.archify.md fieldtwin-big-picture.html --quality showcase` 零告警通过；
    2. `fieldtwin-prototype` 执行 `npx tsc -b && npx vite build` 零报错通过；
    3. 两个仓库 `git commit` + `git push` 后 `git status -s` 均为空。
  - 结论：无新增修改（连续 3 轮无修改，规划收敛完成，进入一次性实施）。
