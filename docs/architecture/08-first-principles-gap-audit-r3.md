# FieldTwin 第三轮「初心对照」深度审计与改进规划（R3）

> **状态**：Draft（待完成连续三轮无修改复核后一次性实施）
> **视角**：资深产品经理 × 资深架构师 × 全栈开发工程师
> **方法参考**：`AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`
> **前置基线**：`dddml-dotnet-tools@8e6316380`、`fieldtwin-prototype@745b0f9`

## 1. 初心对照：我们真的「解决了问题」吗？

对照最初来自北美的粗略需求（经销链条、序列号生命周期、停机抢修、季节性/春季解冻期、累计阶梯折扣四口径、独家代理考核与例外条款、质保双维时钟与起保宽限期、分部件穿透、SRT 工时与出车/里程费、保养记录核验、Agent 读懂合同 vs 确定性代码算准）：

- **已经解决扎实的部分**：序列号资产台账 + 型号级 3D BOM 复用、Append-only 账本与退货冲销、双维度质保时钟（月数 + 小时表）、`IN_RENTAL_FLEET` 与异地联保、结构化人工覆写（`-28°C` `+$142.50`）与四眼原则、`ST-4420-12V` 直赔 vs `KB-V3800-FR09` 追偿边界、12 张核心表 `FORCE RLS`、物理隔离离线移动端 `mobile-app/`（`5181`）。
- **本轮挖出的 6 个真实业务缺口**：
  1. **出车费 / 里程费（Travel & Mileage）在 UI 中 0 体现**：Schema 与 DDL 已定义 `TRAVEL` 行类型与 `travel_fee_cap`，但质保工作台对偏远井场 `Red Deer Pad #14` 只展示了配件与人工，未体现里程/出车核定规则。
  2. **起保日双口径与库存宽限期（Stock Grace Limit）未显式展示**：`FieldEvidencePanel.tsx` 只显示投运日后的 `18.3 / 24.0 MOS`，未交代出厂/发货日、PDI 启用日与 6 个月库存宽限期的核验关系。
  3. **保养记录核验（`require_maintenance_log_above_hours: 500`）遗漏**：该机组已运行 `1,842.4 HRS`（远超 500 小时阈值），但理赔校验清单缺少 `CHK-04` 保养记录合规校验项。
  4. **独家代理例外条款（House Accounts Carve-Out）、最低备件库存（Minimum Parts Stock）与宽限期/补单保底（Cure / Buy-Up）在 UI 与 `annual_quotas` 缺失**：Schema 中已有明确字段，但 `annual_quotas` 表缺备件库存列，`RebatesQuotaPage.tsx` 也未呈现这三项决定独家权去留的关键条款。
  5. **「Agent 解析合同条款 → 可执行规则 JSON」闭环不可见**：原型展示了 OCR 与规则计算，但缺少把合同条款结构化为确定性 JSON 规则的可视化窗口。
  6. **前端组件存在少量硬编码基准值**：`FieldEvidencePanel.tsx` 直接写死 `1,842.4 HRS` 与 `2,000 HRS`，未从 `DEALER_CONTEXT` 读取。

## 2. 问题清单与一次性解决方案

### A. 领域模型、DDL 与 Archify（架构师视角）

| 编号 | 文件 | 发现的问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| A1 | `04-postgresql-ddl-draft.sql` | `annual_quotas` 缺少 `03-rule-engine-agreement-schema.json` 中定义的最低备件库存指标（`minimum_parts_stock_amount`）与当前库存达标字段 | 在 `annual_quotas` 新增 `minimum_parts_stock_amount NUMERIC(18, 4) NOT NULL DEFAULT 0` 与 `current_parts_stock_amount NUMERIC(18, 4) NOT NULL DEFAULT 0` |
| A2 | `04-postgresql-ddl-draft.sql` | `equipment_assets` 未明确记录 `pdi_registered_at` 与 `stock_grace_limit_months` 的双口径计算注释；`claim_line_items` 对 `TRAVEL` 里程计费无说明 | 补充简洁 SQL 注释，明确 `in_service_at` 优先取 PDI 登记日、超宽限期由 `shipped_to_dealer_at + stock_grace_limit_months` 自动强制启保；在 `02-phase1-mvp-domain-model.md` 同步 `House Accounts`、`Minimum Parts Stock`、`Cure/Buy-Up` 与 `Maintenance Log (>500h)`、`Travel Fee Cap` 规则契约 |
| A3 | `02-phase1-mvp-domain-model.md`、`archify/candidate.archify.md`、`archify/fieldtwin-big-picture.html` | Archify 页面尚未显式标注「初心覆盖闭环」（出车/里程规则、500h 保养核验、PDI 库存宽限期、House Accounts & 备件库存、Agent 解析合同草稿） | 同步更新 `02` 与 `candidate.archify.md`（新增一段精炼的“初心闭环与协议四维校验”说明并保持 0 warning），运行 `bin/archify.mjs finalize explainer` 重建 `fieldtwin-big-picture.html` |
| A4 | `README.md` | 需索引本规划文档 `08-first-principles-gap-audit-r3.md` | 在 `README.md` 目录表中补充 `08` 条目 |

### B. 质保与返利核心业务补完（产品经理视角）

| 编号 | 文件 | 发现的问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| B1 | `src/data/mockData.ts` | `DEALER_CONTEXT` 缺少出厂/发货/PDI 库存宽限期字段；`WARRANTY_SCENARIOS.starter` 缺少 `TRAVEL` 出车/里程行项目与 `CHK-04`（>500h 保养记录校验） | 在 `DEALER_CONTEXT` 增加 `manufacturedDate: '2024-03-10'`、`shippedDate: '2024-03-14'`、`stockGraceMonths: 6`、`partsStockRequiredCad: 75000`、`partsStockCurrentCad: 82400`、`houseAccountCreditPct: 50`、`curePeriodDays: 30`；在 `WARRANTY_SCENARIOS.starter` 新增：`TRV-RD-PAD14` 行项目（申报 `$153.00` = `180 km RT @ $0.85/km`，核定 `$0.00`，状态 `CAPPED`，说明独家区域 `<=200 km` 含在区域服务费内、超程单次封顶 `$250.00`——**严格保持 `CM-2026-4418` 基准 `$487.50` / 覆写 `$630.00 CAD` 不变**）与 `CHK-04`（`Maintenance Log (> 500 HRS)` 已核验通过） |
| B2 | `src/components/warranty/FieldEvidencePanel.tsx` | 日历时钟未展示 `Ship → PDI` 库存宽限期依据；小时数 `1,842.4 HRS` 与上限 `2,000 HRS` 硬编码 | 改从 `DEALER_CONTEXT` 动态读取，并在日历时钟下方增加一行等宽微注（`Ship 2024-03-14 → PDI 2024-06-14 · 3.0m stock ≤ 6m grace`） |
| B3 | `src/pages/RebatesQuotaPage.tsx` | 缺少 `House Account` 例外口径、最低备件库存要求、`Cure Period / Buy-Up` 规则展示，以及“合同条款 → 确定性 JSON 规则”透明预览 | 在台账上方新增紧凑的 **协议治理条（Agreement Governance Strip）**（含 `House Accounts 50% / 返利剔除`、`备件库存 $82.4K / $75K 达标`、`宽限期 30 天 / 补差保底`）与默认收起的 **「查看可执行规则 JSON」** 折叠抽屉，展示当前生效协议 `AGR-CA-2026-PH01 v2.1` 对应的核心确定性规则切片 |

### C. UI 细节与跨端保持（全栈视角）

| 编号 | 文件 | 发现的问题 | 解决方案 |
| :--- | :--- | :--- | :--- |
| C1 | `src/components/home/HeroDigitalTwin.tsx` | 底部遥测标签硬编码 `1,842.4 HRS` | 改用 `DEALER_CONTEXT.hoursLogged.toLocaleString()`，避免未来基线调整时漂移 |
| C2 | `src/pages/RebatesQuotaPage.tsx` | 新增折叠抽屉与治理条必须严格遵循 `DESIGN.md`（暖石底、1px `#E2E0D8` 细边框、`JetBrains Mono` 等宽数字、信号琥珀/苔绿语义色、零 Emoji、零多余渐变） | 复用既有 `Card` / `Badge` 组件，支持中英双语切换 |

## 3. 不改什么（Non-Goals）

- 严格保持 `CM-2026-4418` 金额口径（基础 `$487.50 CAD`、极寒覆写 `+$142.50` = `$630.00 CAD`）与返利悬崖口径（`$1.42M → $1.50M`、`+$33,200 CAD`）零改动。
- 不修改 `03-sample-agreement-rule.json` 与 `mobile-app/` 已验收代码（`mobile-app` 本轮无业务缺口）。
- 不引入真实后端、数据库、LLM API 调用或部署变更。

## 4. 实施顺序与验收标准

1. **阶段 1（`dddml-dotnet-tools`）**：更新 `04-postgresql-ddl-draft.sql`（A1–A2）→ 更新 `02-phase1-mvp-domain-model.md`（A2–A3）→ 更新 `archify/candidate.archify.md` 并重建 `fieldtwin-big-picture.html`（A3）→ 更新 `README.md`（A4）。
2. **阶段 2（`fieldtwin-prototype`）**：更新 `src/data/mockData.ts`（B1）→ 更新 `src/components/warranty/FieldEvidencePanel.tsx`（B2）→ 更新 `src/components/home/HeroDigitalTwin.tsx`（C1）→ 更新 `src/pages/RebatesQuotaPage.tsx`（B3、C2）。
3. **阶段 3（验证与提交）**：
   - Archify `finalize explainer` 返回 `status=pass`、`quality=showcase`、`diagnostics=[]`（0 warning / 0 error）。
   - `npm run build`（桌面与 `mobile-app`）均为 0 error。
   - Playwright + Chrome 实测桌面端 `/warranty`（验证 `CHK-04`、`TRV-RD-PAD14`、`PDI` 库存宽限期注记、基础额 `$487.50` 与覆写后 `$630.00`）与 `/rebates`（验证治理条三项指标 + 展开规则 JSON 抽屉），确认 0 console error、0 page error，测完释放端口。
   - 双仓库 `git commit`、`git push`，确认 `git status -s` 为空。
