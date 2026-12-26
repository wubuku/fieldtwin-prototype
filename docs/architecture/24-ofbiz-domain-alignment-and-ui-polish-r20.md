# R20 架构与产品打磨规划：全面对齐 Apache OFBiz 久经考验的领域模型（V4.0）与 UI 统一化升级

> **状态**：Draft → 待完成连续 3 轮零修改评审后一次性实施  
> **版本定位**：FieldTwin V3.2（R19，24/24 FORCE RLS）→ **V4.0（R20，Apache OFBiz 全面对齐，30/30 FORCE RLS，零重复造轮子）**  
> **证据来源（源码级实证）**：
> - `/Users/yangjiefeng/Documents/apache/ofbiz-framework`（36 个 `entitymodel*.xml` / 1,205 个实体与视图 / 17 处 `extend-entity`）
> - `/Users/yangjiefeng/Documents/apache/ofbiz-plugins`（含 `assetmaint` 插件 5 个视图及种子数据）
> - `/Users/yangjiefeng/Documents/wubuku/dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`（V3.2 DDL、领域模型、Archify）
> - `/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/`（桌面端 + `mobile-app/`）

---

## 1. 为什么改：从“局部借鉴 ProductAssoc”到“全链路不重复造轮子”

在 R15–R19 期间，我们已成功将 Apache OFBiz 的统一 `Product` + 时态多对多 `ProductAssoc` 引入 FieldTwin，解决了成品/部件静态枚举僵化与 L0→L3 渐进增强问题。但对 `ofbiz-framework` 与 `ofbiz-plugins` 进行全量源码级考古后发现，V3.2（24 表）中仍有 **6 处明显“重复发明轮子”的结构性债**：

1. **身份与组织割裂（重复造 `Party` 轮子）**：V3.2 将 `dealers` 独立建表，导致 P8（核心外购件原厂：Kubota / Kohler / ComAp / Nidec Leroy-Somer）、EU（工地终端大客户 / House Account）以及 P6 外协独立维修技师没有正式组织实体，只能用自由文本 `pass_through_oem_name`、`end_user_name` 凑合；且 `org_memberships` 缺少 `from_date`/`thru_date` 时态历史，无法审计离职/换区/外协到期。OFBiz `party-entitymodel.xml` 与 `framework/security/entitymodel.xml` 早已用 `Party` + `PartyRole` + 时态 `PartyRelationship` + `UserLogin` 完美解决。
2. **协议条款碎片化（重复造 `Agreement` / `AgreementTerm` 轮子）**：V3.2 的 `discount_tiers` 只能表达金额返利档位，无法统一表达付款账期、在库宽限月数、备件库存门槛、整改宽限期、人工费上限等合同条款；区域 `territory_codes TEXT[]` 也未标准化。OFBiz 早已具备 `Agreement`、`AgreementItem`（按版本切片）、`AgreementTerm`、`AgreementGeographicalApplic`。
3. **两套重复的 PostgreSQL 二进制大对象表（重复造 `DataResource` / `OtherDataResource` 轮子）**：R17 建了 `product_media_assets + media_asset_blobs`，R19 又建了 `claim_evidences + claim_evidence_blobs`，同时 `agreement_versions.source_pdf_uri` 仍悬空在表外。而 OFBiz `content-entitymodel.xml` 早已用统一的 **`DataResource` + `OtherDataResource`（`BYTEA`）+ 关联表（`ProductContent` / `CustRequestContent` / `AgreementContent`）** 一次搞定全系统所有二进制文件与外部 URI，且天然满足 Phase 1 100% PostgreSQL-First（零 AWS S3）。
4. **序列号设备与核心件编号混塞 JSONB（重复造 `FixedAsset` / `FixedAssetIdent` / `FixedAssetMeter` 轮子）**：V3.2 在 `equipment_assets` 上硬编码了 `engine_serial_number` + `major_component_serials_json`，在 `meter_readings` 中写死了单一度量 `engine_hours`。而 OFBiz `accounting-entitymodel.xml` + `assetmaint` 插件早已提供：
   - `FixedAsset`（含 `instance_of_product_id` 指向 `Product`，及 `parent_fixed_asset_id` 原生支持整机内嵌发动机/发电机序列号子资产！）
   - `FixedAssetIdent`（关系化多编号索引：`SERIAL_NUMBER`、`ENGINE_SERIAL`、`ALTERNATOR_SERIAL`、`ECU_SERIAL`、`VIN`、`TELEMATICS_ID`）
   - `FixedAssetMeter` + `ProductMeterType`（原生支持 `MOTOR_TIME` 发动机小时表、`ODOMETER` 里程表、`USE_COUNT` 循环次数）
5. **RMA 旧件返厂 6 个字段硬塞在理赔行上（重复造 `ReturnHeader` / `ReturnItem` 轮子）**：V3.2 把 `rma_required / rma_due_date / rma_tracking_no / rma_inspection_status / rma_inspected_by / rma_inspected_at` 直接塞在 `claim_line_items` 上，无法表达“一笔索赔拆两票退件”或“经销商退给主机厂（`CUSTOMER_RETURN`）后再由主机厂穿透退给核心件原厂（`VENDOR_RETURN`）”。OFBiz `order-entitymodel.xml` 的 `ReturnHeader` + `ReturnItem` 天生同时覆盖这两段 RMA 流转。
6. **汇率快照缺少时态汇率基准表（漏掉 `UomConversionDated`）**：V3.2 的 `settlement_documents.fx_rate_snapshot` 缺少租户级时态汇率来源表，OFBiz `framework/common/entitydef/entitymodel.xml` 的 `UomConversionDated`（`uom_id`, `uom_id_to`, `from_date`, `thru_date`, `conversion_factor`）直接补齐 CAD↔USD 日期汇率治理。

---

## 2. 改什么：V4.0（OFBiz 对齐）领域模型映射与架构边界

### 2.1 三分原则：直接借鉴 vs. 行业扩展 vs. 务实不引入

| 分类 | 原则 | 具体清单 |
| --- | --- | --- |
| **A. 直接对齐 OFBiz 久经考验模型** | 表结构、语义与主键/时态模式直接沿用 OFBiz（采用 PostgreSQL `snake_case` + `UUID` + 多租户 `tenant_id`） | `parties` (`Party`), `party_roles` (`PartyRole`), `party_relationships` (`PartyRelationship`), `user_logins` (`UserLogin`), `agreements` (`Agreement`), `agreement_versions` (`AgreementItem` 版本切片), `agreement_terms` (`AgreementTerm`), `agreement_geographical_appls` (`AgreementGeographicalApplic`), `data_resources` (`DataResource`), `data_resource_blobs` (`OtherDataResource`), `products` (`Product`), `product_contents` (`ProductContent`), `product_assocs` (`ProductAssoc`), `standard_repair_times` (`WorkEffort` SRT 模板), `fixed_assets` (`FixedAsset`), `fixed_asset_idents` (`FixedAssetIdent`), `fixed_asset_meters` (`FixedAssetMeter`), `claim_contents` (`CustRequestContent`), `return_headers` (`ReturnHeader`), `return_items` (`ReturnItem`), `uom_conversions_dated` (`UomConversionDated`), `settlement_documents` (`Invoice` 不可变结算投影) |
| **B. 保留 FieldTwin 油田行业核心扩展** | OFBiz 通用 ERP 未覆盖的油田经销/质保硬核规则，作为一等公民叠加在 OFBiz 底座之上 | `warranty_policy_templates`（双维质保基线模板）、`asset_warranty_coverages`（交付/自持租赁启保双维时钟快照）、`annual_quotas`（阶梯配额与悬崖预警）、`sales_transactions`（追加式 ERP 销售/退货净额账本）、`rule_evaluation_logs`（确定性 JSON 规则求值审计日志）、`warranty_claims` & `claim_line_items`（L0→L3 降级与 `catalog_match_status` + `client_submission_id` 离线幂等）、`claim_adjudication_overrides`（四眼原则人工覆写不可变账本）、PostgreSQL 3-Tier 读写分离无环 `FORCE RLS` |
| **C. 明确 Non-Goals（本阶段不引入）** | 避免照搬 OFBiz 1,200+ 表造成过度设计 | 不引入 OFBiz 全套总账科目/分录表（`GlAccount`/`AcctgTrans`/`AcctgTransEntry`，Phase 1 结算凭证通过 ERP 连接器同步）；不引入 `Facility`/`InventoryItem` 复杂仓位管理；不引入 AWS S3 或外部对象存储（100% PG-First）；不改 `dddml-web-studio/` 等平行目录 |

### 2.2 V4.0 全库 31 张表（`tenants` + 30 张租户表）与 30/30 无环 `FORCE RLS` 矩阵

| 模块 | 表清单（共 30 张租户表） | 读隔离层级 | 写权限归属 | 不可变触发器 |
| --- | --- | --- | --- | --- |
| **1. 身份与组织（OFBiz Party）** | `parties` (Tier A), `party_relationships` (Tier A), `party_roles` (Tier B), `user_logins` (Tier B) | 2A + 2B | 4 OEM 独占写 | — |
| **2. 协议与规则（OFBiz Agreement）** | `agreements` (Tier A), `agreement_versions` (Tier B), `agreement_terms` (Tier B), `agreement_geographical_appls` (Tier B), `warranty_policy_templates` (Tier C) | 1A + 3B + 1C | 5 OEM 独占写 | — |
| **3. 交易与配额账本** | `annual_quotas` (Tier A), `sales_transactions` (Tier A) | 2A | 2 OEM 独占写 | `sales_transactions` |
| **4. 统一产品、PG 媒体与 FixedAsset** | `data_resources` (Tier B), `data_resource_blobs` (Tier B), `products` (Tier C), `product_contents` (Tier C), `product_assocs` (Tier C), `standard_repair_times` (Tier C), `fixed_assets` (Tier A), `fixed_asset_idents` (Tier B), `asset_warranty_coverages` (Tier B), `fixed_asset_meters` (Tier B) | 1A + 5B + 4C | 7 OEM + 2 维修商(`CLAIM_SCOPED`) + 1 现场追加(`fixed_asset_meters`) | — |
| **5. 质保、证据、覆写与 OFBiz RMA** | `rule_evaluation_logs` (Tier B), `warranty_claims` (Tier A), `claim_line_items` (Tier B), `claim_contents` (Tier B), `claim_adjudication_overrides` (Tier B), `return_headers` (Tier B), `return_items` (Tier B) | 1A + 6B | 3 OEM(`rule_evaluation_logs`, `claim_adjudication_overrides`, `return_items`) + 4 维修商(`warranty_claims`, `claim_line_items`, `claim_contents`, `return_headers[CUSTOMER_RETURN]`) | `rule_evaluation_logs`, `claim_adjudication_overrides` |
| **6. 财务结算与时态汇率** | `uom_conversions_dated` (Tier C), `settlement_documents` (Tier A) | 1A + 1C | 2 OEM 独占写 | `settlement_documents` |
| **合计** | **30 / 30 租户表**（+ 根表 `tenants` = 31 张 `CREATE TABLE`） | **8 Tier A + 16 Tier B + 6 Tier C = 30** | **23 OEM 独占写 + 6 维修商受控写 + 1 现场追加 = 30** | **4 张不可变账本** |

**无环 RLS DAG 关键防线（防 `infinite recursion`）**：
- `parties` 的 SELECT 策略直接基于本表 `party_id = app.dealer_id OR party_class IN ('OEM_TENANT', 'COMPONENT_OEM')`（**零子查询**），`party_roles` 单向子查询 `parties`，杜绝 `parties <-> party_roles` 互查死循环。
- `fixed_assets` 的 SELECT 策略直接基于 `selling_dealer_party_id` / `current_custodian_dealer_party_id`（**零子查询**）；`warranty_claims` 单向子查询 `fixed_assets`；`fixed_asset_idents` / `asset_warranty_coverages` / `fixed_asset_meters` 单向子查询 `fixed_assets` OR `warranty_claims`（支持跨商维保只读与追加工时）。
- `data_resources` 按 `resource_scope` 分流：`CATALOG_SHARED` 全租户只读（`PG_BYTEA <= 50 MiB`）、`AGREEMENT_SCOPED` 仅 `owner_dealer_party_id = app.dealer_id` 可读（`<= 20 MiB`）、`CLAIM_SCOPED` 归属经销商或通过 `claim_contents → warranty_claims` 放行（`<= 20 MiB`）；且经销商写入严格限定 `resource_scope = 'CLAIM_SCOPED' AND owner_dealer_party_id = app.dealer_id`；`data_resource_blobs` 单向继承 `data_resources`。
- `return_headers` 仅允许经销商针对本人作为 `from_party_id` 的 `CUSTOMER_RETURN` 且（`claim_id IS NULL` 或对应 `warranty_claims.servicing_dealer_party_id = app.dealer_id`）维护物流退件，`return_items` 为 OEM 独占写（杜绝经销商篡改 `inspection_status` 伪造验真通过或挂载他人索赔单）。

---

## 3. UI 原型同步与细节打磨（`fieldtwin-prototype` 桌面端 + 移动端）

从资深产品经理 + 全栈视角审视当前原型，本轮集中“拾掇细节”并对齐 V4.0 OFBiz 模型：

1. **`src/pages/RoleWorkspaces.tsx`**：
   - **P4 工程与 BOM 工作台（`EngineeringBomView`）**：PostgreSQL 媒体注册卡片标题与契约标签升级为 OFBiz 统一存储 **`ProductContent × DataResource / OtherDataResource (PG BYTEA)`**，并在 12 组 BOM 列表顶栏标注 `Product` × `ProductAssoc` × `WorkEffort (SRT)` 对齐标签。
   - **P9 租户 IT 控制台（`ItAdminConsoleView`）与 OPS 平台运维台（`PlatformOpsView`）**：将 RLS 状态行升级为 **`30 / 30`（23 OEM 独占写 · 6 维修商受控写 · 1 现场追加，OFBiz V4.0 无环 DAG）**，并新增 `ofbiz_canonical_core` 治理项，清晰展示 `Party / Agreement / DataResource / FixedAsset / ReturnHeader` 对齐状态。
   - **P10 售后总监工作台（`WarrantyDirectorView`）**：将约束引用同步为 `V4.0 DDL`（`second_approved_by_user_login_id <> approved_by_user_login_id`）。
   - **P11 RMA 旧件质检工作台（`RmaInspectorView`）**：为每条退件单补充 OFBiz `ReturnHeader` 类型标签（`CUSTOMER_RETURN` 经销商退件 / 触发 `VENDOR_RETURN` 穿透原厂追偿），清晰呈现 `ReturnItem` 验真三态（`VERIFIED_DEFECTIVE` / `NO_FAULT_FOUND` / `NON_OEM_PART`）与 `return_headers` 独立单据语义。
2. **`src/components/warranty/AdjudicationVerdictPanel.tsx`**：
   - 将 `lighttower_3d:CHK-03` 中关于 PG 媒体绑定的中英文说明统一对齐 `ProductContent → DataResource (PG BYTEA)`，保持与 DDL 零术语漂移。
3. **移动端 `mobile-app/src/App.tsx`**：
   - 保持现有 12 部件原生 Three.js 3D 选件与离线暂存体验 100% 不退化，在同步队列/离线状态提示中对齐 `FixedAssetMeter (MOTOR_TIME)` 与 `DataResource (PG BYTEA)` 术语（保留简洁易懂的现场技师中文表达，避免生硬英文堆砌）。

---

## 4. 文件级实施清单与顺序

1. **文档与 DDL（`/Users/yangjiefeng/Documents/wubuku/dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`）**：
   - `04-postgresql-ddl-draft.sql`：一次性升级为 **V4.0（OFBiz 对齐，31 张 `CREATE TABLE` = `tenants` + 30 张租户表，30/30 `FORCE RLS`，4 张不可变账本触发器）**。
   - `02-phase1-mvp-domain-model.md`：更新核心实体关系图与 V4.0 OFBiz 对齐表映射节。
   - `05-user-personas-and-domain-model-reflection.md`：同步 Phase 1 模型汇总至 V4.0（OFBiz 对齐 + 30/30 `FORCE RLS`）。
   - `GLOSSARY.md`：新增/对齐 `Party`、`PartyRole`、`PartyRelationship`、`UserLogin`、`AgreementTerm`、`DataResource`/`OtherDataResource`、`FixedAsset`/`FixedAssetIdent`/`FixedAssetMeter`、`ReturnHeader`/`ReturnItem`、`UomConversionDated` 等标准术语。
   - `README.md`：登记 R20 规划文档与 V4.0 状态。
   - `archify/fieldtwin-domain-model.erd.json` & `archify/candidate.archify.md` → 经由宿主机重新编译 `archify/fieldtwin-big-picture.html`（0 warning / 0 error）。
2. **原型 UI（`/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/`）**：
   - `src/pages/RoleWorkspaces.tsx`（P4、P9、P10、P11、OPS 对齐 V4.0 OFBiz 语义与 30/30 RLS）。
   - `src/components/warranty/AdjudicationVerdictPanel.tsx`（同步 `DataResource` 绑定描述）。
   - `mobile-app/src/App.tsx`（保持 3D 体验零退化并轻量对齐 OFBiz 离线同步/工时表语义）。

---

## 5. 可执行验收标准

1. **DDL 静态与结构核验**：`04-postgresql-ddl-draft.sql` 精确包含 **31 张 `CREATE TABLE`**（`tenants` + 30 张租户表）、**30/30 租户表启用 `FORCE ROW LEVEL SECURITY`**、4 张账本表挂载 `prevent_ledger_mutation()`、括号配平为 0、RLS DAG 无自引用/互引用环。
2. **Archify 全景图编译**：`candidate.archify.md` → `fieldtwin-big-picture.html` 0 warning / 0 error，`quality=showcase` 全门禁通过。
3. **双端构建**：`fieldtwin-prototype` 桌面端与 `mobile-app` 移动端 `npm run build` 均为 0 error。
4. **Playwright 真浏览器回归**：
   - 桌面端 `/`（12 部件 BOM 选件 + 3D 三联动零退化）、`/warranty?scenario=lighttower_3d`、`/role/engineering`（`ProductContent × DataResource` + `12 / 12 Groups`）、`/role/it-admin`（`30 / 30` FORCE RLS + `ofbiz_canonical_core`）、`/role/rma-inspector`（`CUSTOMER_RETURN` / `VENDOR_RETURN` 标签）、`/role/platform-ops`（`30 / 30`）。
   - 移动端 `390×844`：12 部件 3D 选件与离线提交正常。
   - 全路由 0 `console.error`、0 `pageerror`、0 HTTP ≥ 400。
5. **双仓库干净提交与推送**：
   - `dddml-dotnet-tools`（`master`）仅提交 `docs/drafts/oilfield-equipment-distribution-saas/`，推送并确认该目录 `git status` 为空。
   - `fieldtwin-prototype`（`main`）清理自动生成的 `*.tsbuildinfo` 后提交源码并推送，确认 `git status` 完全为空。
