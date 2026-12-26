# FieldTwin 第九轮架构与 UI 深度审计与一次性改进规划（R9）

> **规划方法**：对照原始北美油田/工地设备经销初心需求文档，以「考古先行（Archaeology-First）」原则全量审视规则 Schema/样例 JSON、领域词汇表、Archify ERD、桌面端 Web 原型与独立移动端原型（`mobile-app/`），经 **3 轮连续零新增修改审视** 收口后一次性实施。

---

## 一、初心对照：当前设计是否真正「解决了问题」？

逐条核对原始需求文档中的 5 大核心诉求与行业坑点：

1. **按单台序列号管资产 + 租赁车队启保**：V2 DDL 已用 `equipment_assets`（`serial_number`、`IN_RENTAL_FLEET`、`selling_dealer_id`、`current_custodian_dealer_id`）+ `asset_warranty_coverages` 闭环；**但规则 Schema 缺少 `rental_fleet_auto_start` 显式开关**，导致引擎规则层与 DDL 状态机之间存在隐式假设。
2. **累计阶梯折扣/返利 + 独家代理年度考核**：Web UI、Archify 与 DDL 均已统一至 PowerHaus FY26 基准口径（`AGR-CA-2026-PH01`、2%/4%/6%、`$1.8M` 独家配额、`$125/hr` 工时费率）；**但 `03-sample-agreement-rule.json` 仍停留在早期合成数值**（`AGR-WCA-2026-PH`、0%/4%/7.5%、`$1.2M` 配额、`$95/hr`），且 `RebatesQuotaPage.tsx` 的 Rule JSON 预览与 Schema 字段结构未完全对齐。
3. **分部件穿透质保（Tier-1 Component OEM）**：DDL、词汇表与 UI 已完成术语规范化；**但规则 Schema 的 `pass_through_oems` 尚未承载外购件独立质保周期**（如 Kubota `36 个月 / 3,000 小时`），`mockData.ts` 英文检查项仍残留 `OEM Engine Coverage`。
4. **权限红线与双端一致性**：R7/R8 已完成 21 表三层 `FORCE RLS`（8+9+4）与首页大部分视图脱敏，**但首页 `SemanticBindingRail` 组件仍向 `P4` 工程角色透出折扣/结算金额 JSON 片段，并渲染会触发 RBAC 报错页的跳转链接**；同时独立移动端（`mobile-app/`）的极寒覆写阈值写为 `≤ -20°C`，与 Web 端 `≤ -25°C` 政策口径冲突。

---

## 二、问题清单与一次性解决方案（经 3 轮连续零修改收口）

### A. 架构、规则 Schema、词汇表与 Archify 层（`dddml-dotnet-tools`）

| 编号 | 级别 | 目标文件 | 考古发现的问题 | R9 一次性改进方案 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | **P0** | `03-rule-engine-agreement-schema.json`<br>`03-sample-agreement-rule.json` | 1) Schema 的 `coverage_clock` 缺少 `rental_fleet_auto_start` 字段，`pass_through_oems` 缺少独立质保周期（`coverage_duration_months` / `coverage_max_hours`）；2) `03-sample-agreement-rule.json` 仍使用早期合成数据（`AGR-WCA-2026-PH`、0%/4%/7.5%、`$1.2M`、`$95/hr`），与全仓 PowerHaus FY26 口径割裂。 | 扩展 Schema 补齐 `rental_fleet_auto_start` 与外购件独立质保时钟字段；将 `03-sample-agreement-rule.json` 100% 对齐至 PowerHaus FY26 规范实例（`AGR-CA-2026-PH01` v2、`CLIFF_RETROACTIVE`、2%/4%/6% at 0/750K/1.5M、`$1.8M` 配额、`$125/hr`、`rma_required_above_part_cost: 250`、Kubota 36m/3000h）。 |
| **A2** | **P1** | `GLOSSARY.md` | 「追加式不可变账本」条目仍只列 3 张表（遗漏 R8 新增的 `claim_adjudication_overrides`），且未显式收录三层 `FORCE RLS`（8+9+4=21 表）与协议人机交接留痕（`drafted_by_principal` / `activated_by_principal`）。 | 同步补全 `GLOSSARY.md` 第 2、3、5 节，确保单一事实来源零滞后。 |
| **A3** | **P1** | `archify/fieldtwin-domain-model.erd.json`<br>`README.md` | ERD JSON 中 `AgreementVersion` 未展示 `activated_by_principal` 人机审批字段，`ClaimOverride` 说明卡片未标明 Append-Only 不可变约束；`README.md` 需登记 R9。 | 同步更新 ERD JSON，重编 `fieldtwin-big-picture.html`（`--quality showcase`，0 warning / 0 error），并在 `README.md` 登记 R9 规划。 |

### B. Web UI 与移动端原型层（`fieldtwin-prototype`）

| 编号 | 级别 | 目标文件 | 考古发现的问题 | R9 一次性改进方案 |
| :--- | :--- | :--- | :--- | :--- |
| **U1** | **P0** | `src/components/home/SemanticBindingRail.tsx` | 首页 `/` 对 `P4`（售后工程与 BOM 管理员，`canSeePricing=false`, `canSeeRebates=false`）开放，但 `SemanticBindingRail` 未接入 `usePersona()`：点击第 1/2/3/4 层 CTA 会把 `P4` 送进 RBAC 拦截报错页，且展开架构透视（X-Ray）时会向 `P4` 泄露 `discount_rate_pct: 6.0` 与 `settlement_amount: 487.50`。 | 接入 `usePersona()`：对无商业定价/返利权限的角色自动脱敏 Layer 3/4 的 X-Ray JSON 片段，并将不可达路由 CTA 平滑重定向至 `persona.defaultRoute`。 |
| **U2** | **P1** | `src/pages/RebatesQuotaPage.tsx` | 折叠展示的「可执行规则 JSON」仍为旧版扁平字段，与 `03-sample-agreement-rule.json` 字段名和数值不完全一致。 | 对齐为与 `03-rule-engine-agreement-schema.json` / `03-sample-agreement-rule.json` 一致的结构化规则片段（含 `approved_hourly_rate: 125`、`annual_minimum_amount: 1800000`、`rental_fleet_auto_start: true`、`rma_required_above_part_cost: 250`）。 |
| **U3** | **P1** | `mobile-app/src/data/mobileData.ts`<br>`mobile-app/src/App.tsx` | 移动端极寒覆写阈值写为 `≤ -20°C`，与 Web 端 `Western Canada Severe Cold Policy (≤ -25°C)` 不一致。 | 统一修正为 `≤ -25°C`，并执行 `mobile-app` 独立生产构建验证。 |
| **U4** | **P1** | `src/components/home/HeroDigitalTwin.tsx`<br>`src/data/mockData.ts` | `HeroDigitalTwin` 中的质保进度条百分比与月/小时文案硬编码而非从 `DEALER_CONTEXT` 派生；`mockData.ts` 英文检查项仍含 `OEM Engine Coverage`。 | 改为从 `DEALER_CONTEXT` 动态派生月数/小时数与进度宽度；英文检查项统一为 `Tier-1 Component OEM Coverage (36m / 3,000h)`。 |

---

## 三、三轮收敛审计记录

- **收敛轮次 1（全仓关键词与口径交叉检索）**：全局检索 `-20°C`、`动力件`、`AGR-WCA-2026-PH`，顺带捕获 `mobile-app/src/App.tsx` 第 473–474 行的 `-20°C` 并并入 U3；确认除 `GLOSSARY.md` 废弃对照表外全双仓已零残留「动力件」。无其他新增。
- **收敛轮次 2（核对首页与三层权限闭环）**：逐一核对 `HomePage` 下三个组件（`HeroDigitalTwin`、`AlbertaFieldPulse`、`SemanticBindingRail`）在 `P1`/`P2`/`P4` 三个允许进入 `/` 的角色下的价格掩码与按钮路由，补齐 U1 后全首页零越权链接、零商密泄露。无新增。
- **收敛轮次 3（终审交叉验证）**：核对 `03-sample-agreement-rule.json` 所有字段均严格满足 `03-rule-engine-agreement-schema.json`（含 `additionalProperties: false`），确认 Archify + Web + Mobile 三端构建均可一次性通过。连续三轮零新增，开始一次性实施。
