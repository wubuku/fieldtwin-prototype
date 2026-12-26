# FieldTwin 第五轮审计与改进规划（R5）：Host OEM vs. 核心外购件原厂功能边界显性化与 UI 收口

> **状态**：Draft（完成连续三轮无修改复核后一次性实施）
> **视角**：资深产品经理 × 资深架构师 × 全栈开发工程师
> **方法参考**：`AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`
> **前置基线**：`dddml-dotnet-tools@3093f9efc`、`fieldtwin-prototype@8157746`

## 1. 初心对照与本轮核心议题

再次对照北美油田/工地设备经销原始需求：
- **核心痛点已闭环**：按序列号管理设备、型号级 3D BOM 零边际复用、累计阶梯返利四口径（结算时机/累进方式/统计口径/商品范围）、独家代理年度考核与 `House Accounts` / 最低备件库存 / 宽限期、双维度在保与 `Ship → PDI` 库存宽限期、500h 保养记录校验、SRT 标准工时与出车/里程封顶、极寒人工覆写（四眼原则）、只追加结算账本（`Credit Memo / Debit Memo`）、独立离线移动端（`5181` `NO PRICING`）。
- **本轮唯一需要显性化的概念盲区**：文档与原型里虽然区分了 `OEM` 与 `Kubota`，但没有直接回答一个业务方与工程师都会问的本质问题——**「设备原厂（Host Equipment OEM）」和「核心外购件原厂（Tier-1 Component OEM / Pass-Through Vendor，如 Kubota / Stamford / Dexter）」在系统里「用什么功能」有什么本质区别？**

## 2. 本质差异结论（写入文档与 UI 的统一口径）

| 对比维度 | 设备原厂（Host Equipment OEM） | 核心外购件原厂（Tier-1 Component OEM / Pass-Through Vendor） |
| :--- | :--- | :--- |
| **系统身份** | SaaS 核心租户与买单方（Tenant） | 非租户、外部代位追偿协作方（`EXTERNAL_PARTNER`） |
| **使用的模块** | 全部六大模块（协议、账本、资产/BOM、理赔、RMA、结算） | **仅用代位追偿接收**（脱敏证据包 + 确认追偿结果） |
| **商业与财务可见性** | 可见经销协议、返利阶梯、结算净价、人工覆写与 ERP 凭证 | **严禁可见**经销返利、独家配额、主机厂结算价与极寒人工覆写额 |
| **典型动作** | 签协议、管配额、审 SRT、批覆写、验 RMA、开 Credit/Debit Memo | 接收 `SUB-KB-9921` 等追偿证据 ZIP/API、核对部件 SN 与小时表、回传赔付状态 |
| **Phase 1 接入形态** | 全功能 Web 桌面端（`5179`） | 免登录导出包 / 邮件（中期开放只读追偿门户或 API/EDI） |

## 3. 一次性实施清单

1. **`dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/05-user-personas-and-domain-model-reflection.md`**：在 §一末尾新增「Host OEM vs. Tier-1 Component OEM 功能边界对比」小节。
2. **`dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/README.md`**：索引 `10-oem-vs-component-and-polish-r5.md`。
3. **`dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/archify/candidate.archify.md`**：在 `#pm-personas` 区块新增精炼 `@callout` 说明设备原厂与核心外购件原厂在「用什么功能」上的本质区别，并运行 `archify.mjs finalize explainer` 重建 `fieldtwin-big-picture.html`（确保 0 warning / 0 error）。
4. **`fieldtwin-prototype/src/pages/RoleWorkspaces.tsx`**：在 `EngineOemSubrogationView`（`P8`）新增紧凑的「功能边界对比卡（可用 vs. 禁用模块）」，让演示者切换到 `P8` 时一眼看懂它与 `OEM` 的本质区别。

## 4. 不改什么（Non-Goals）

- 不修改任何数据库表结构（`04-postgresql-ddl-draft.sql` 已包含 `COMPONENT_OEM_SUBROGATION_RO` 与 `pass_through_oem_name`）。
- 不改动任何已对齐的财务与业务数字（`CM-2026-4418` `$487.50 / $630.00`、`SUB-KB-9921`、`+$33,200 CAD`、`1,842.4 HRS`、`OCR 99.4%`）。
- 不修改 `mobile-app/`（端口 `5181`）代码。

## 5. 三轮交叉检查记录

- **检查轮次 1**（视角：产品经理）：核对「用什么功能」对照维度完整覆盖模块范围、数据可见性、典型动作与 Phase 1 接入形态。无遗漏。→ `cleanPasses = 1`。
- **检查轮次 2**（视角：架构师）：核对 `04` DDL 中 `COMPONENT_OEM_SUBROGATION_RO`、`principals.principal_type = 'EXTERNAL_PARTNER'` 与 `claim_line_items.pass_through_oem_name` 均已就绪，无需改动 DDL。无实质问题。→ `cleanPasses = 2`。
- **检查轮次 3**（视角：QA / UI 工程师）：核对 `candidate.archify.md` 新增 `@callout` 文案长度符合中文阅读阈值（不触发 sentence-length warning），`RoleWorkspaces.tsx` 复用既有 `Card`/`Badge` 与暖石纸底设计语言，支持中英双语。无实质问题。→ `cleanPasses = 3`，收敛完成，执行一次性实施。
