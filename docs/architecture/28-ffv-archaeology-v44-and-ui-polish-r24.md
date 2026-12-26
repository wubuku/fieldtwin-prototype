# R24 规划：OFBiz × FFV 深度考古（V4.4：FixedAssetMaint / 乐观锁写契约 / 业务告警）与前端全站货币格式根治

> **版本**：V4.4（R24）  
> **基线**：`dddml-dotnet-tools` `81ac64b45`（V4.3 / 37 表 / 36/36 `FORCE RLS`）；`fieldtwin-prototype` `5ed9ad2`  
> **方法论**：严格遵循 `PLANNING-QUALITY.md`（先全量考古与规划 → 连续三次零修改审校 `cleanPasses === 3` → 一次性批量实施 → 静态校验 + Archify Showcase 编译 + Desktop/Mobile 构建 + Playwright 真机验证 + 双仓提交推送）。

---

## 1. 考古发现与问题清单（Senior Architect × Senior PM × Full-Stack）

本轮深度交叉考古覆盖 `~/Documents/apache/ofbiz-framework`（`accounting-entitymodel.xml` / `product-entitymodel.xml` / `party-entitymodel.xml`）、`~/Documents/apache/ofbiz-plugins`、`FreshFruitAndVegetableTraceability`（`dddml/WorkEffort.yaml`、`dddml/FacilityAssoc.yaml`、`dddml/Lot.yaml`、`dddml/BffNotifications.yaml`、`docs/drafts/agent-friendly-api-mcp-introduction-plan.md`、`docs/BFF服务契约.md`）以及 FieldTwin V4.3 DDL 与前端代码，识别出 **4 项架构/模型演进（D1–D4）** 与 **3 项产品/UI 打磨（U1–U3）**：

### 1.1 架构师视角（DDL × 领域模型 × 写契约）

| 编号 | 优先级 | 问题 / 缺口 | OFBiz / FFV 规范来源 | V4.4 落地决策 |
| --- | --- | --- | --- | --- |
| **D1** | P1（域闭环） | 规则引擎与前端 UI（`03-sample-agreement-rule.json`、`SystemAgentPipelineView`、`EndUserQrView`）均明确依赖 **>500h 预防性维保日志核验** 与 **PDI 交付启保签收**，但 V4.3 DDL 中无表承载维保与 PDI 记录。 | Apache OFBiz `FixedAssetMaint`（`accounting-entitymodel.xml`：`fixedAssetId`, `maintHistSeqId`, `statusId`, `productMaintTypeId`, `intervalQuantity`, `intervalUomId`, `intervalMeterTypeId`） | 在 Module 4 新增 **`fixed_asset_maints`**（紧随 `fixed_asset_meters`），统一承载 `PDI_COMMISSIONING` / `PREVENTIVE_500H` / `PREVENTIVE_1000H` / `UNSCHEDULED_REPAIR` / `RECALL_CAMPAIGN`，复用 `interval_meter_type_id`（默认 `'MOTOR_TIME'` 对齐 `fixed_asset_meters`）、`evidence_data_resource_id`（PG `data_resources`）与离线幂等键 `client_submission_id`。 |
| **D2** | P1（并发与 Agent 写契约） | V4.3 虽已有 `client_submission_id` 离线幂等键，但 8 张高频变更聚合表缺少**乐观并发版本号（`row_version`）**，且尚未固化 REST `If-Match` / MCP `expectedVersion` 与 `412 Precondition Failed` vs. `409 Conflict` 写契约纪律。 | FFV `docs/drafts/agent-friendly-api-mcp-introduction-plan.md`（§2.3–2.5, §3.2）：*"Agent 友好 API 不是给现有 API 加一个 MCP 端点，而是先建立与协议无关的写契约纪律"* | 为 **8 张可变核心聚合表**（`agreements`, `agreement_versions`, `fixed_assets`, `inventory_items`, `fixed_asset_maints`, `warranty_claims`, `return_headers`, `return_items`）新增 `row_version INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0)`；在 `02-phase1-mvp-domain-model.md` 第 5 节固化 `If-Match` / `expectedVersion`、`412`（版本陈旧）与 `409`（业务状态/幂等冲突）严格分离及 JWT/Session 租户推导纪律（严禁信任客户端 `X-TenantID`）。 |
| **D3** | P2（跨角色告警留痕） | 返利悬崖预警（P2/P7）、30 天宽限期提醒、超 `$250 CAD` 特批升级（P10）、RMA 扣回入队（P3）、高库龄备件预警（P12）与 500h 保养逾期目前仅停留在前端静态展示，缺乏可审计的持久告警模型。 | FFV `dddml/BffNotifications.yaml`（`NotificationTypeId`, `ReferenceDocumentTypeId`, `ReferenceDocumentId`, `ReferenceDocumentNumber`, `NotificationContent`, `StatusId`, `Priority`, `RecipientId`） | 在 Module 6 新增 **`operational_notifications`**（Tier A；OEM 独占 `INSERT`/`DELETE`，收件经销商仅可对自身 `recipient_party_id` 执行 `UPDATE` 标记 `READ`/`ACKNOWLEDGED`）。 |
| **D4** | 边界克制 | FFV 中的完整制造工艺 `WorkEffort`（`WorkEffortGoodStandard` / `WorkEffortInventoryAssign`）、`FacilityAssoc`、`FacilityLocation` 与独立 `Lot` 追溯树是否应在 Phase 1 引入？ | FFV `WorkEffort.yaml` / `FacilityAssoc.yaml` / `Lot.yaml` | **显式延后至 Phase 2**：Phase 1 的 `standard_repair_times`（ROU_TASK 投影）+ `fixed_asset_maints` + `inventory_items(lot_id, bin_number)` 已 100% 满足油田经销与质保 MVP，避免无谓膨胀。 |

### 1.2 产品经理与全栈视角（UI 细节拾掇 × 数据一致性）

| 编号 | 优先级 | 问题 / 缺口 | 根因定位 | V4.4 落地决策 |
| --- | --- | --- | --- | --- |
| **U1** | P0（全站显示缺陷） | `src/lib/utils.ts` 中 `formatCad(n)` 返回 `"$84,200.00 CAD"`、`formatCadCompact(n)` 返回 `"$1.42M CAD"`，导致全站 12+ 处出现重复 **`CAD CAD`** 后缀或失效的 `.replace(/\.00$/, '')`（如首页 `AlbertaFieldPulse`、P2 渠道看板、P7 老板冲刺简报、P12 备件库存卡片）。 | 缺少整数加元格式化函数，各页面手工拼接 `" CAD"` 与 `.replace(/\.00$/, '')`。 | 在 `src/lib/utils.ts` 新增 **`formatCadWhole(amount: number, withCode = true): string`**；一次性根治 `AlbertaFieldPulse.tsx`（L183–195）与 `RoleWorkspaces.tsx`（P2 L82/83/86/148、P7 L1099/1103/1104/1129/1144/1145、P12 L1619/1626/1627/1656/1686/1689），全站实现 **0 处 `CAD CAD`**、**0 处 `.replace(/\.00` 正则补丁**。 |
| **U2** | P1（V4.4 业务闭环呈现） | `EU`（`EndUserQrView`）缺少与 `fixed_asset_maints` 对应的 PDI 启保与 500h 预防性维保记录；`AGT`（`SystemAgentPipelineView`）的 Agent-Friendly API 卡片未体现 `If-Match / expectedVersion`（`row_version`）、`412 vs 409` 及维保日志写入端点。 | V4.3 尚未引入 `fixed_asset_maints` 与乐观锁写契约。 | `EU` 新增精简 **PDI 启保与 500h 预防性维保记录（`fixed_asset_maints`）** 时间线（3 条 `FAM_COMPLETED` 记录，严格零定价）；`AGT` 升级 Agent-Friendly API / MCP 卡片，增加 `row_version · 412/409` 徽标与第 5 个端点 `POST /api/v1/assets/{sn}/maint-logs`。 |
| **U3** | P1（治理视图与文档零漂移） | `P9`（`ItAdminConsoleView`）、`P10`、`OPS`（`PlatformOpsView`）及仓库 6 份导航/规范文档仍停留在 V4.3（`37 表 / 36/36 FORCE RLS`）。 | 版本演进需同步更新。 | 同步升级至 **V4.4（39 表 / 38/38 读写分离 FORCE RLS / 8 张 `row_version` 乐观锁 / 4 不可变触发器）**；在 `P9` 新增 `optimistic_concurrency`（`row_version · 412/409`）治理条目；更新 Archify ERD JSON + `candidate.archify.md` 并重新编译 Showcase HTML。 |

---

## 2. V4.4 精确架构指标与零漂移基线

| 维度 | V4.3 基线 | V4.4 目标（本轮） | 精确构成校验 |
| --- | --- | --- | --- |
| **总表数** | 37（`tenants` + 36） | **39（`tenants` + 38）** | M1(4) + M2(7) + M3(2) + M4(**14**) + M5(7) + M6(**4**) = 38 租户表 + 1 `tenants` = **39** |
| **Read FORCE RLS** | 36 / 36（9A + 17B + 10C） | **38 / 38（11A + 17B + 10C）** | Tier A 新增 `fixed_asset_maints`（0 环引用 `fixed_assets`）与 `operational_notifications`（0 子查询） |
| **Write FORCE RLS** | 28 OEM + 7 Dealer + 1 Append | **28 OEM + 9 Dealer/Recipient + 1 Append** | 新增 `fixed_asset_maints`（经销商可对自身 `servicing_dealer_party_id` INSERT/UPDATE，DELETE OEM 独占）与 `operational_notifications`（收件方仅可 UPDATE 标记已读/确认，INSERT/DELETE OEM 独占） |
| **乐观锁 `row_version`** | 0 | **8 张可变聚合表** | `agreements`, `agreement_versions`, `fixed_assets`, `inventory_items`, `fixed_asset_maints`, `warranty_claims`, `return_headers`, `return_items` |
| **不可变触发器** | 4 | **4（不变）** | `sales_transactions`, `rule_evaluation_logs`, `settlement_documents`, `claim_adjudication_overrides` |
| **固定红线** | 100% PG-First / 零 S3 / 零 `<iframe>` / 禁用 `车队` / Mobile `NO PRICING` | **100% 保持** | 静态脚本 + Playwright 全量校验 |

---

## 3. 三轮连续零修改审校记录（`PLANNING-QUALITY.md`）

### 审校第 1 轮（架构师：DDL 外键顺序、RLS 无环 DAG、列约束与 OFBiz 对齐）
- **核查点 1（OFBiz 原生字段对齐）**：核对 `ofbiz-framework/applications/datamodel/entitydef/accounting-entitymodel.xml` 中 `FixedAssetMaint`，确认使用 canonical 字段名 `product_maint_type_id`、`maint_hist_seq_id`、`status_id`、`interval_meter_type_id`（默认 `'MOTOR_TIME'`，与 `fixed_asset_meters.product_meter_type_id` 枚举完全一致）、`interval_quantity`、`interval_uom_id`。
- **核查点 2（外键拓扑顺序）**：`fixed_asset_maints` 位于 Module 4 `fixed_asset_meters` 之后，所引用的 `tenants`、`fixed_assets`、`parties`、`user_logins`、`data_resources` 均已在其前方建表；`operational_notifications` 位于 Module 6 `settlement_documents` 之后，所引用的 `tenants`、`parties`、`user_logins` 均已在其前方建表。零前向引用。
- **核查点 3（RLS 无环 DAG 校验）**：
  - `fixed_asset_maints` SELECT 仅引用 `fixed_assets`（0 子查询基表），无环；INSERT/UPDATE 限定 `servicing_dealer_party_id = app.dealer_id` 且 `status_id IN ('FAM_CREATED','FAM_IN_PROCESS','FAM_COMPLETED')`；DELETE 严格限定 OEM。
  - `operational_notifications` SELECT/UPDATE 仅检查 `recipient_party_id = app.dealer_id`（0 子查询）；INSERT/DELETE 严格限定 OEM。
  - 计数核验：Tier A 11 + Tier B 17 + Tier C 10 = 38/38；Write 28 OEM-only + 9 dealer/recipient-controlled + 1 field-appendable = 38/38。
- **结论**：本轮规划无需修改（**`cleanPasses = 1`**）。

### 审校第 2 轮（产品经理 × 前端：全站货币格式化与 UI 设计语言一致性）
- **核查点 1（`formatCadWhole` 全覆盖）**：核查全站 43 处 `formatCad` / `formatCadCompact` 调用点：
  - `AlbertaFieldPulse.tsx` L183–186（去掉 `CAD · ` 冗余前缀，避免 `$1.42M CAD` 下方再重复 `CAD`）与 L195（改用 `formatCadWhole(nextTierDeltaCad)`）。
  - `RoleWorkspaces.tsx` P2（L82/83/86 改用 `formatCadWhole(..., false)` 与表格其他行 `$1,910,000` 对齐；L148 去掉重复 ` CAD`）、P7（L1099/1103/1104 改用 `formatCadWhole(...)` 去掉重复 ` CAD`；L1129/1144/1145 去掉重复 ` CAD`）、P12（L1619/1626/1627/1656/1686/1689 全部改用 `formatCadWhole` 并彻底消除 `.replace(/\.00`）。
  - 其余文件（`RebatesQuotaPage.tsx`、`AdjudicationVerdictPanel.tsx`）均直接调用 `formatCad` / `formatCadCompact` 且无重复 `CAD` 拼接，无需改动。
- **核查点 2（`EU` 与 `AGT` 呈现纪律）**：`EU` 维保时间线保持免登录极简卡片风格且严格零定价；`AGT` 保持单行紧凑端点列表，不破坏桌面端单屏密度。
- **核查点 3（术语与隐私红线）**：确认全站零 `车队`、零 `<iframe>`、Mobile 4 Tab 零商业定价泄露。
- **结论**：本轮规划无需修改（**`cleanPasses = 2`**）。

### 审校第 3 轮（全栈 QA × 发布门禁：两仓文件清单与端到端验证矩阵）
- **Repo A（`dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`）修改清单**：
  1. `28-ffv-archaeology-v44-and-ui-polish-r24.md`（新建，本规划文档）
  2. `04-postgresql-ddl-draft.sql`（升级 V4.4：39 表、38/38 FORCE RLS、8 张 `row_version`、4 触发器）
  3. `02-phase1-mvp-domain-model.md`（同步 V4.4 实体清单、新增 Section 5 乐观锁与 Agent 写契约规范、显式记录 D4 Phase 2 延后项）
  4. `05-user-personas-and-domain-model-reflection.md`（同步 V4.4 反思注记与 39 表 / 38/38 RLS 口径）
  5. `GLOSSARY.md`（新增 `FixedAssetMaint`、`OperationalNotification`、`row_version / 412 vs 409` 术语条目）
  6. `README.md`（同步 V4.4 目录与指标）
  7. `archify/fieldtwin-domain-model.erd.json`（同步 V4.4 标题、属性与卡片，顺手修复旧 `33/33` 为 `38/38`）
  8. `archify/candidate.archify.md` → 编译生成 `archify/fieldtwin-big-picture.html`（`--quality showcase`，0 warning / 0 error）
- **Repo B（`fieldtwin-prototype/`）修改清单**：
  1. `src/lib/utils.ts`（新增 `formatCadWhole`）
  2. `src/components/home/AlbertaFieldPulse.tsx`（消除 `CAD` 重复与 `.replace(/\.00$/, '')`）
  3. `src/pages/RoleWorkspaces.tsx`（U1 全站货币格式化根治 + U2 `EU`/`AGT` V4.4 增强 + U3 `P9`/`P10`/`OPS` V4.4 同步）
  4. `src/data/mockData.ts`（如存在 V4.3 注释同步更新）
  5. 6 份仓库文档（`AGENTS.md`, `docs/项目概览.md`, `docs/文档索引.md`, `docs/README.md`, `.agents/skills/project-docs/SKILL.md`, `.agents/skills/project-docs/references/checklist.md`）
- **发布验证门禁**：
  1. 静态脚本校验：39 `CREATE TABLE`、38/38 `FORCE RLS`、8 `row_version`、4 triggers、括号配平、ERD JSON 合法、0 `CAD CAD`、0 `.replace(/\.00`、0 `车队`、0 `<iframe`。
  2. Archify CLI Showcase 编译：`status=pass`，0 warnings，HTML 包含 `V4.4`、`FixedAssetMaint`、`row_version`、`OperationalNotification`。
  3. Desktop + Mobile 构建：`npx tsc --noEmit && npx vite build` 均 0 error。
  4. Playwright 真机验证（临时 `5189` Desktop + `5181` Mobile，绝不触碰用户 `5179`）：0 console/page/HTTP 错误、WebGL `<canvas>` 正常、0 `CAD CAD`、`EU`/`AGT`/`P9`/`OPS` 全部命中 V4.4 探针、Mobile 零定价泄露；结束后清理临时进程与 `/tmp` 脚本。
  5. 双仓 `git commit && git push`，确认 `git status -sb` 干净。
- **结论**：本轮规划无需修改（**`cleanPasses = 3`**），规划封板，进入一次性批量实施！
