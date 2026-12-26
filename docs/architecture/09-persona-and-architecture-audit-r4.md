# FieldTwin 第四轮审计与改进规划（R4）：三层主体/角色模型重构与全栈对齐

> **状态**：Draft（完成连续三轮无修改复核后一次性实施）
> **视角**：资深产品经理 × 资深架构师 × 全栈开发工程师
> **方法参考**：`AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`
> **前置基线**：`dddml-dotnet-tools@2cf7d15f5`、`fieldtwin-prototype@7730ecb`

## 1. 为什么改（初心对照与用户类型复核结论）

对照北美油田与工地移动设备经销的原始业务需求（`OEM → Dealer / Rental House → End User` 链条、PowerHaus 租赁与异地联保模式、四眼复核原则、RMA 退件验真、最低备件库存考核与 `AI 读懂 + 确定性代码算准`），现有 **4 类组织 × 9 种角色（P1–P9）** 在主干边界上是对的，但在真实生产建模与权限落地层面存在 **5 类结构性缺陷**：

1. **缺失「终端用户 / 工地施工方（End User / House Accounts）」**：PDI 启保签收、停机报修与大客户直采（House Accounts）都涉及终端用户；Phase 1 可免登录，但需明确轻量化扫码查保/报修入口。
2. **缺失「二线特批复核角色（售后总监 / VP Aftersales）」**：`04-postgresql-ddl-draft.sql` 已强制超 `$250 CAD` 四眼原则（`requires_second_signoff`、`second_approved_by <> approved_by_principal`），但角色表里只有一个 `P1`，没有二线复核主体。
3. **缺失「RMA 仓库质检员（OEM）」与「经销商财务 / 配件主管（Dealer）」**：`05` 中已有旧件返厂验真结论（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`）和 `$75K` 最低备件库存考核，却没有对应岗位归口。
4. **混淆了「业务用户画像（Persona）」与「外部/系统主体（Principal）」**：`P8`（Kubota/Perkins）早期主要是邮件/导出包协作方而非登录用户；DDL 里已存在的 `SYSTEM_AGENT`（OCR/AI 预审/规则引擎主体）反而在角色矩阵中缺席；`P9 Tenant IT Admin` 与 **SaaS 平台方运维（Platform Ops）** 也没有分开。
5. **职责分离（SoD）与外协技师盲区**：`P2`（渠道销售总监）兼管“Q4 催单”与“协议版本/取消独家权审批”；`P6`（现场技师）未区分经销商自有员工与油田常见的第三方外协流动维修技师。

## 2. 改什么（目标三层角色 / 主体架构）

将用户角色与系统主体统一重构为 **三层架构（11 个 Phase 1 登录角色 + 3 个非登录/系统主体 + 1 个 SaaS 平台运维层）**：

### 第一层：Phase 1 真实登录角色（Human Users — 租户内受 RLS 约束）

| 编码 | 角色名称 | `role_code`（DDL） | 所属组织 | 核心变化 |
| :--- | :--- | :--- | :--- | :--- |
| **P1** | 质保理赔经理 | `OEM_WARRANTY_ADJUDICATOR` | OEM | 明确一线特批上限 `≤ $250 CAD` |
| **P10** | 售后总监 / 二线复核 | `OEM_WARRANTY_DIRECTOR` | OEM | **新增**：满足四眼原则 `second_approved_by` |
| **P2** | 渠道销售总监 | `OEM_CHANNEL_MANAGER` | OEM | 标注 SoD 备注：中大型 OEM 拆分销售发起与法务/商务审批 |
| **P3** | 财务与应收结算专员 | `OEM_FINANCE_AR` | OEM | 保持不变（贷项/借项/返利应计与 ERP 对账） |
| **P4** | 售后工程与 BOM 管理员 | `OEM_SERVICE_ENG_ADMIN` | OEM | 保持不变（机型 3D BOM、SRT 与批次版本） |
| **P11** | 仓库 / RMA 质检员 | `OEM_RMA_INSPECTOR` | OEM | **新增**：承接旧件验真与逾期/假件扣回触发 |
| **P5** | 经销商服务经理 | `DEALER_SERVICE_MANAGER` | Dealer | 保持不变（提报索赔、RMA 寄回、工时申诉） |
| **P6** | 现场维修技师 | `FIELD_SERVICE_TECH` | Dealer / 外协 | 明确 `NO PRICING` + `is_subcontractor` 区分自有/外协 |
| **P7** | 经销商老板 / 采购总监 | `DEALER_PRINCIPAL` | Dealer | 保持不变（年度配额、返利悬崖推演、应收汇总） |
| **P12** | 经销商财务与配件主管 | `DEALER_FINANCE_PARTS` | Dealer | **新增**：承接贷项单对账与 `$75K` 最低备件库存达标 |
| **P9** | 租户系统管理员 | `TENANT_IT_ADMIN` | OEM | 明确限定在单租户内（SSO、RBAC、ERP 连接器、阈值） |

### 第二层：非登录外部协作方与系统主体（External & System Principals）

| 编码 | 主体名称 | `role_code` / `principal_type` | 交互形态 | 核心定位 |
| :--- | :--- | :--- | :--- | :--- |
| **P8** | 核心外购件原厂质保对接方 | `COMPONENT_OEM_SUBROGATION_RO` / `EXTERNAL_PARTNER` | 导出包/邮件（中期 API/只读门户） | 接收 Kubota / Perkins / Stamford / Dexter 等核心外购件代位追偿包 |
| **EU** | 终端用户 / 工地施工方 | `END_USER_PORTAL_GUEST` / `EXTERNAL_PARTNER` | 免登录扫码查保/报修（Web/H5） | PDI 启保签收、停机报修、关联 House Accounts |
| **AGT** | AI 预审与规则引擎主体 | `SYSTEM_AGENT`（无人工 `role_code`） | 异步流水线（`principal_type = 'SYSTEM_AGENT'`） | OCR 提取、协议条款草稿化、确定性规则试算留痕 |

### 第三层：SaaS 平台治理层（Platform Plane — 跨租户）

| 编码 | 主体名称 | `role_code` | 权限边界 |
| :--- | :--- | :--- | :--- |
| **OPS** | SaaS 平台方运维管理员 | `PLATFORM_OPS` | 独立于 `P9 Tenant IT Admin`；默认无权读写租户业务明细，仅在授权工单窗口内执行跨租户运维与排障 |

## 3. 不改什么（Non-Goals）

- 不破坏任何既有 Web 路由（`/`、`/warranty`、`/rebates`、`/role/channel`..`/role/it-admin`）和 `mobile-app/`（端口 `5181`）。
- 不改动 `CM-2026-4418`（基础 `$487.50` / 覆写 `$630.00 CAD`）、`KB-V3800-FR09` / `SUB-KB-9921`、`+$33,200 CAD` 返利悬崖等已对齐的财务与业务数字口径。
- 不引入真实后端、数据库迁移、认证服务或第三方 API 调用。

## 4. 文件级实施范围

### A. `dddml-dotnet-tools`
1. `docs/drafts/oilfield-equipment-distribution-saas/05-user-personas-and-domain-model-reflection.md`：§一重构为三层角色/主体矩阵，补充 SoD 与外协技师说明。
2. `docs/drafts/oilfield-equipment-distribution-saas/04-postgresql-ddl-draft.sql`：
   - 更新 `org_memberships.role_code` 的 `CHECK` 约束，补齐 `OEM_WARRANTY_DIRECTOR`、`OEM_RMA_INSPECTOR`、`DEALER_FINANCE_PARTS`、`END_USER_PORTAL_GUEST`、`PLATFORM_OPS`（以及 `SYSTEM_AGENT` 作为 `principals.principal_type = 'SYSTEM_AGENT'` 显式注释）。
   - 在 `org_memberships` 增加 `is_subcontractor BOOLEAN NOT NULL DEFAULT FALSE` 以区分经销商自有技师与外协流动维修技师。
   - 在 `org_memberships` 的注释中明确 `dealer_id IS NULL` 仅用于 OEM 或平台级角色，`tenant_id` 边界与 `PLATFORM_OPS` 跨租户工单授权规则。
3. `docs/drafts/oilfield-equipment-distribution-saas/02-phase1-mvp-domain-model.md`：同步模块 1（身份与组织边界）的三层主体描述。
4. `docs/drafts/oilfield-equipment-distribution-saas/archify/candidate.archify.md`：更新首段摘要、`#pm-personas` 表格（按三层结构展示）与 `#fieldtwin-big-picture` 关键结论；运行 `archify.mjs` 重建 `fieldtwin-big-picture.html`。
5. `docs/drafts/oilfield-equipment-distribution-saas/README.md`：索引 `09-persona-and-architecture-audit-r4.md` 并同步角色规模描述。

### B. `fieldtwin-prototype`
1. `src/data/personas.ts`：
   - 新增 `PersonaTier = 'login' | 'external_system' | 'platform'` 与 `tier` 字段；
   - 保留 `p1`–`p9` 既有 ID 与默认路由，新增 `p10`（售后总监二线复核）、`p11`（RMA 仓库质检员）、`p12`（经销商财务与配件主管）、`eu`（终端用户扫码查保/报修）、`agt`（SYSTEM_AGENT 预审主体）、`ops`（SaaS 平台运维）；
   - 更新 `ORG_GROUPS`、`p2` SoD 约束文案、`p6` 自有/外协技师备注。
2. `src/components/layout/PersonaSwitcher.tsx`：
   - 下拉面板改为按 **三层分组**（Phase 1 登录角色 / 非登录外部与系统主体 / SaaS 平台治理层）清晰渲染，按钮文案动态读取 `PERSONAS.length`；
   - 保持 `Industrial Swiss Edition` 暖石纸底、`#E2E0D8` 细边框、`JetBrains Mono` 编号与琥珀高亮规范。
3. `src/components/layout/SidebarRail.tsx`：
   - 为新增角色（`p10`/`p11`/`p12`/`eu`/`agt`/`ops`）补充对应导航项，并同步管理员副标题。
4. `src/pages/RoleWorkspaces.tsx` & `src/App.tsx`：
   - 为新增 6 个视角补充精炼、数据口径完全一致的只读/交互式工作台组件与路由（`/role/director`、`/role/rma-inspector`、`/role/dealer-finance`、`/role/end-user-qr`、`/role/system-agent`、`/role/platform-ops`）。

## 5. 验收标准

1. `04-postgresql-ddl-draft.sql` 中 `role_code`、`is_subcontractor` 与 `05`、`02`、`personas.ts` 100% 一致，无语法冲突。
2. Archify `finalize explainer` 返回 `status=pass`、`quality=showcase`、`diagnostics=[]`（0 warning / 0 error）。
3. `fieldtwin-prototype` 桌面端与 `mobile-app` 各自 `npm run build` 零错误。
4. 两个仓库完成 `git commit` 与 `git push`，`git status -s` 为空。

## 6. 三轮交叉检查记录（收敛检查）

- **检查轮次 1**（视角：第一次接手的 coding agent）：确认 `PersonaId`、`SidebarRail.tsx` `switch (persona.id)`、`App.tsx` 路由、`RoleWorkspaces.tsx` 导出、`04` DDL `CHECK` 约束与 `archify/candidate.archify.md` 文件路径全部真实存在且对齐；修正检查：需同步将 `PersonaSwitcher` 按钮上的硬编码 `9种 / (9)` 改为动态数量。→ 规划已补充动态数量说明，计数器 `cleanPasses = 0`。
- **检查轮次 2**（视角：负责运行时合同的工程师）：复核 `04-postgresql-ddl-draft.sql` 的 `org_memberships` 约束：`PLATFORM_OPS` 仍受 `tenant_id NOT NULL` 字段约束，需明确其对应系统保留租户或工单会话 GUC 授权语义，不破坏现有 12 张表的 `FORCE RLS` 基线；复核 `SYSTEM_AGENT` 与人工 `role_code` 不混用。无规划遗漏。→ `cleanPasses = 1`。
- **检查轮次 3**（视角：负责浏览器验收的 QA/UX 工程师）：复核 `PersonaSwitcher` 下拉列表在加入 6 个新角色后（共 15 个条目）是否会溢出视口——现有容器已有 `max-h-[65vh] overflow-y-auto` 且按组双列排布，不会溢出；复核新增角色工作台是否复用现有 `Card`/`Badge`/`SectionHeader` 且遵守 `DESIGN.md`。无实质问题。→ `cleanPasses = 2`。
- **检查轮次 4**（视角：产品与领域一致性复核）：核对 `p10` 二线特批额度、`p11` RMA 三态验真枚举（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`）、`p12` 备件库存基准（`$82.4K / $75K`）、`eu` 启保与 `House Accounts` 口径均与 `05` / `mockData.ts` 精确匹配。未发现实质问题，未修改规划文档。→ `cleanPasses = 3`，收敛完成，进入一次性实施。
