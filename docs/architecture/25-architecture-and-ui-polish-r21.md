# 第二十一轮（R21）架构安全加固、文档/Archify 全量对齐与 UI 细节打磨规划

> **状态**：已通过连续三次零修改复核（`cleanPasses === 3`），进入批量实施与全链路验证阶段  
> **基准提交**：`dddml-dotnet-tools@30e8c99a0`（`origin/master`） · `fieldtwin-prototype@b7befc5`（`origin/main`）  
> **规划依据**：遵循 `PLANNING-QUALITY.md`——完成全仓考古、落盘自包含规划文档，并通过 3 个独立视角连续三次零修改复核后一次性批量实施、验证并提交推送。

---

## 一、Why：本轮核心反思与要解决的问题

R20（V4.0）已成功将 FieldTwin 领域模型全面对齐 Apache OFBiz 规范（31 张表 = `tenants` + 30 张租户表、30/30 读写分离 `FORCE RLS`、统一 `DataResource` / `OtherDataResource` PG 原生存储、双向 `ReturnHeader` / `ReturnItem`、`FixedAsset` / `FixedAssetIdent` / `FixedAssetMeter`、`UomConversionDated`）。  
但在本轮从 **资深架构师 + 资深产品经理 + 全栈工程师** 三个视角对两个仓库进行穿透式考古后，发现 **3 类必须立即闭环的高价值缺口**：

1. **PostgreSQL DDL 安全纵深漏洞与热路径性能缺口（V4.0 → V4.1 安全加固）**
   - **高危 RLS 跨方向数据泄露（`rls_return_headers_select`）**：当前经销商读策略包含 `OR EXISTS (SELECT 1 FROM warranty_claims wc WHERE wc.claim_id = return_headers.claim_id)`，但未限定 `return_header_type_id = 'CUSTOMER_RETURN'`。当 OEM 针对某笔理赔向外购件原厂（Kubota/Kohler/ComAp）发起内部追偿退件 `VENDOR_RETURN` 并关联该 `claim_id` 时，经销商能够读取 OEM 的内部 `VENDOR_RETURN` 头（含 `supplier_rma_id`、`to_party_id`）及关联 `return_items`。
   - **高危 RLS 状态机越权篡改（`warranty_claims`、`claim_line_items`、`claim_contents`、`return_headers`、`data_resources`）**：当前维修经销商在 DB 层不仅可以在 `INSERT` 时直接伪造 `status_id = 'APPROVED'` / `'SETTLED'`，还可以在理赔进入 `APPROVED` / `SETTLED` / `AUTO_REJECTED` / `AWAITING_RMA` 后继续 `UPDATE` 或 `DELETE` 理赔单、明细、证据文件及退货单。
   - **时态 RLS 越权（`rls_user_logins_select`）**：检查 `party_relationships` 时未过滤 `pr.status_id = 'PARTYREL_ACTIVE' AND (pr.thru_date IS NULL OR pr.thru_date >= CURRENT_DATE)`，已离职/失效的经销商员工仍会被视为归属该经销商。
   - **领域与审计不变量缺失（4 条 `CHECK`）**：`agreements` 缺自签校验（`party_id_from <> party_id_to`）、`return_headers` 缺自退校验（`from_party_id <> to_party_id`）、`return_items` 缺 `received_quantity <= return_quantity` 以及验真归因校验（非 `PENDING_RECEIPT` 时 `inspected_by_user_login_id` 与 `inspected_at` 必须非空）。
   - **RLS `EXISTS` 子查询与高频审计路径缺少 9 个关键索引**：`party_relationships(tenant_id, party_id_from, party_id_to)`、`claim_line_items(claim_id)`、`claim_contents(data_resource_id)`（现有唯一约束以 `claim_id` 开头，反查 `data_resource_id` 触发全表扫描）、`claim_adjudication_overrides(claim_id)`、`return_headers(claim_id)`、`return_items(return_id)`、`rule_evaluation_logs(version_id)`、`rule_evaluation_logs(tenant_id, eval_domain, subject_id)`、`asset_warranty_coverages(fixed_asset_id)`。

2. **活文档、样例规则与 Archify 全景图存在 V3/V3.1 残留漂移**
   - `archify/fieldtwin-domain-model.erd.json` 仍残留 `ProductMediaAsset/MediaAssetBlob`、`dealer_id`、`asset_id`、`activated_by_principal`、`servicing_dealer_id`；
   - `archify/candidate.archify.md` 仍写「MVP 到 V3 蓝图」「按 `dealer_id` RLS 隔离」，且路线图表仍把 V4.0 已在 Phase 1 落地的「部件级追偿 (`fixed_asset_idents` + `parent_fixed_asset_id`)」和「RMA 旧件流转 (`return_headers` + `return_items`)」标为 `Phase 2`；
   - `05-user-personas-and-domain-model-reflection.md` 前半部分与内部 Mermaid ER 图仍使用 V3 命名（`principals`、`org_memberships`、`EquipmentAsset`、`AssetMajorComponent`、`MeterReading`、`product_media_assets`、`media_asset_blobs`、`selling_dealer_id`），与文末 V4.0 总结自相矛盾；
   - `GLOSSARY.md` 仍保留 V3 列名（`selling_dealer_id`、`current_custodian_dealer_id`、`servicing_dealer_id`、`principal_type`、`activated_by_principal`、`pass_through_oem_name`）；
   - `02-phase1-mvp-domain-model.md` 第 77 行状态机标题仍写 `EquipmentAsset`（应为 `FixedAsset`）；
   - `03-sample-agreement-rule.json` 的 `pass_through_oems` 仅列 `Kubota` 与 `Stamford`，遗漏前端与 BlueForce 4LTHB7+ 已实际使用的 `Kohler`、`Nidec Leroy-Somer`、`ComAp`。

3. **桌面端与移动端 UI 原型中的 Schema 文案漂移与交互细节缺口**
   - `src/data/mockData.ts`：`SEMANTIC_LAYERS` 仍显示 `equipment_assets.serial_number` 和 `products / product_media_assets / product_assocs`；`lighttower_3d` 场景英文 `CHK-03` 仍写旧的 `Live Three.js 3D Mesh → ProductAssoc Binding` / `PG BYTEA manifest`，未与中文 `ProductContent / ProductAssoc` 及 `ProductContent → DataResource (PG BYTEA)` 对齐；
   - `src/components/home/HeroDigitalTwin.tsx`：灯塔 `#04` 介绍文案写 `ProductAssoc.pass_through_oem_name`（V4.0 中穿透原厂外键在 `products.pass_through_oem_party_id`，不在 `product_assocs`）；
   - `src/data/personas.ts` 与 `src/pages/RoleWorkspaces.tsx`：AGT 系统主体仍展示 V2/V3 术语 `principal_type = SYSTEM_AGENT`（应为 V4.0 `party_class = SYSTEM_AGENT`）；P4 资产列表仍使用旧枚举 `'3D_MODEL_GLB'` / `'PREVIEW_PNG'`（应为 V4.0 `product_contents.product_content_type_id` 规范值 `'EXPLODED_3D_GLB'` / `'PREVIEW_IMAGE'`）；
   - `mobile-app/src/App.tsx`：设备台账搜索无结果时缺少空状态提示与一键清空搜索按钮；设备卡片工时数未使用 `.toLocaleString()`（与离线采集页千分位格式不一致）。

---

## 二、Explicit Non-Goals（本轮明确不做）

1. **不新增或删减数据库表数量**：保持 V4.0/V4.1 精确 **31 张表**（`tenants` + 30 张租户表）和 **30/30 `FORCE RLS`** 拓扑不变。
2. **不改动历史轮次规划文档**：`06-*` 至 `24-*` 作为历史演进记录保持只读；不触碰 `dddml-dotnet-tools` 中的 `dddml-web-studio/` 或 `docs/drafts/dddml-builder-web-studio/`。
3. **不改动 `public/assets/blueforce/4lthb7p-bom-manifest.json` 的 JSON 字段名**：前端 DTO 中读取已解析显示名 `grp.pass_through_oem_name` 属于 API 视图投影字段，保持运行契约稳定，仅修正面向用户的 Schema 解释文案。
4. **不引入 AWS S3、不引入 `iframe`、不将 `Fleet` 译为「车队」**。

---

## 三、文件级实施映射（Implementation Map）

### A. `dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`

| 文件 | 变更内容 | 验收标准 |
| --- | --- | --- |
| `04-postgresql-ddl-draft.sql` | 升级至 **V4.1 (R21)**：<br>1. **修复 `rls_return_headers_select`**：经销商分支外层强制 `return_header_type_id = 'CUSTOMER_RETURN' AND (from_party_id = ... OR EXISTS (...))`；<br>2. **加固写状态机 RLS**：`rls_claims_insert` / `rls_claims_update` 经销商分支限定 `status_id IN ('DRAFT', 'SUBMITTED')`，`rls_claims_delete` 限定 `status_id = 'DRAFT'`；`rls_claim_line_items_*` / `rls_claim_contents_*` 经销商写操作限定父级 `wc.status_id IN ('DRAFT', 'SUBMITTED')`；`rls_return_headers_insert` / `rls_return_headers_update` 经销商分支限定 `status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED')`，`rls_return_headers_delete` 限定 `status_id = 'RETURN_REQUESTED'`；`rls_data_resources_update` / `rls_data_resources_delete` 经销商分支增加 `NOT EXISTS` 防止篡改已进入审核/结案理赔单的证据；<br>3. **修复 `rls_user_logins_select`**：追加 `pr.status_id = 'PARTYREL_ACTIVE' AND (pr.thru_date IS NULL OR pr.thru_date >= CURRENT_DATE)`；<br>4. **新增 4 条 `CHECK`**：`agreements (party_id_from <> party_id_to)`、`return_headers (from_party_id <> to_party_id)`、`return_items (received_quantity <= return_quantity)`、`return_items (inspection_status = 'PENDING_RECEIPT' OR (inspected_by_user_login_id IS NOT NULL AND inspected_at IS NOT NULL))`；<br>5. **新增 9 个 RLS / 热路径索引**：`idx_party_relationships_rls`、`idx_claim_line_items_claim`、`idx_claim_contents_resource`、`idx_claim_overrides_claim`、`idx_return_headers_claim`、`idx_return_items_return`、`idx_rule_eval_logs_version`、`idx_rule_eval_logs_subject`、`idx_asset_warranty_coverages_asset`。 | 静态检查：31 `CREATE TABLE`、30/30 `FORCE RLS`、括号深度全局平衡为 0、无负深度行、4 个 `prevent_ledger_mutation` 触发器完整、所有新增策略与索引可命中。 |
| `02-phase1-mvp-domain-model.md` | 1. 头部版本说明升级至 V4.1 (R21)，补充状态机级写 RLS 与 4 条域约束说明；<br>2. 第 77 行状态机标题 `EquipmentAsset` → `FixedAsset`。 | 全文零 `EquipmentAsset` 残留。 |
| `03-sample-agreement-rule.json` | `pass_through_oems` 补全 `Kohler`、`Nidec Leroy-Somer`、`ComAp`（与 `Kubota`、`Stamford` 并列），与前端 BlueForce 4LTHB7+ 及 `RebatesQuotaPage.tsx` 保持一致。 | 合法 JSON；与 `03-rule-engine-agreement-schema.json` 兼容。 |
| `05-user-personas-and-domain-model-reflection.md` | 将前半部分与内部 Mermaid ER 图统一同步至 V4.0/V4.1 OFBiz 规范命名（`parties`/`party_roles`/`party_relationships`/`user_logins`、`security_group_code`、`fixed_assets`/`fixed_asset_idents`/`fixed_asset_meters`、`data_resources`/`data_resource_blobs`/`product_contents`/`claim_contents`、`return_headers`/`return_items`、`party_class = 'SYSTEM_AGENT'`、`selling_dealer_party_id`/`current_custodian_dealer_party_id`/`servicing_dealer_party_id`、`second_approved_by_user_login_id <> approved_by_user_login_id`），并在文末增补 R21 V4.1 安全加固记录。 | 全文零 V3 旧表名/旧列名自相矛盾。 |
| `GLOSSARY.md` | 将术语表中残留的 `role_code`、`DistributionAgreement`、`selling_dealer_id`、`current_custodian_dealer_id`、`servicing_dealer_id`、`principal_type`、`activated_by_principal`、`second_approved_by <> approved_by_principal`、`pass_through_oem_name` 全面更新为 V4.0/V4.1 规范列名，并补充 R21 状态机级写保护说明。 | 术语表与 `04-postgresql-ddl-draft.sql` 100% 一致。 |
| `README.md` | 增补 `25-architecture-and-ui-polish-r21.md` 索引条目，并同步 V4.1 (R21) 状态说明。 | 链接有效，版本口径一致。 |
| `archify/fieldtwin-domain-model.erd.json` | 将 `asset_twin` 视图说明与实体字段全面对齐 V4.0/V4.1：`DataResource / OtherDataResource (PG BYTEA) + ProductContent`、移除冗余 `dealer_id`/`asset_id` 别名并统一外键为 `party_id`/`fixed_asset_id`/`servicing_dealer_party_id`/`activated_by_user_login_id`/`second_approved_by_user_login_id`/`data_resources / product_contents`。 | JSON 合法，Archify 编译 0 error / 0 warning。 |
| `archify/candidate.archify.md` → `archify/fieldtwin-big-picture.html` | 更新标题/文案（V3 → V4.0/V4.1、`dealer_id` → `dealer party_id`）、更新路线图表（将已落地的部件级多序列号与双向 RMA 标记为 `Phase 1 MVP (V4.0 已落地)`），并用 Archify `finalize --quality showcase` 重新生成 `fieldtwin-big-picture.html`。 | `finalize --quality showcase` 退出码 0，0 error / 0 warning。 |

### B. `fieldtwin-prototype/`

| 文件 | 变更内容 | 验收标准 |
| --- | --- | --- |
| `src/data/mockData.ts` | 1. `SEMANTIC_LAYERS`：`equipment_assets.serial_number` → `fixed_assets.serial_number`；`products / product_media_assets / product_assocs` → `products / product_contents / data_resources / product_assocs`；<br>2. `lighttower_3d` EN `CHK-03` label/detail 对齐 ZH（`Live Three.js 3D Mesh → ProductContent / ProductAssoc` & `ProductContent → DataResource (PG BYTEA)`）。 | `tsc --noEmit` 通过；中英文术语完全对齐。 |
| `src/components/home/HeroDigitalTwin.tsx` | `BF_FEATURED_OVERLAYS['#04']` 中英文说明里的 `ProductAssoc.pass_through_oem_name` 修正为 `products.pass_through_oem_party_id`。 | 文案准确，运行时 DTO 不受影响。 |
| `src/data/personas.ts` | L472–473 `principal_type = SYSTEM_AGENT` → `party_class = SYSTEM_AGENT`。 | AGT 角色卡片展示 V4.0 规范列名。 |
| `src/pages/RoleWorkspaces.tsx` | 1. P4 `pgMediaAssets` 枚举 `'3D_MODEL_GLB'` / `'PREVIEW_PNG'` → `'EXPLODED_3D_GLB'` / `'PREVIEW_IMAGE'`（含 Badge 判定）；<br>2. AGT 视图 eyebrow 与 badge 中的 `principal_type = SYSTEM_AGENT` → `party_class = SYSTEM_AGENT`。 | P4 与 AGT 工作台与 V4.1 DDL 100% 对齐。 |
| `mobile-app/src/App.tsx` | 1. `assets` 页签搜索无结果时展示清晰空状态卡片与「清除搜索 / Clear Search」按钮；<br>2. 设备台账卡片工时展示统一使用 `.toLocaleString()`（千分位格式与采集页一致）。 | Mobile `tsc --noEmit && vite build` 通过，Playwright 实测搜索空状态交互正常。 |

---

## 四、验证与收口清单（Verification Checklist）

1. **DDL 静态核验**：脚本校验 `04-postgresql-ddl-draft.sql` 满足 31 `CREATE TABLE`、30/30 `FORCE RLS`、全局括号平衡为 0、无负深度行、4 个 `prevent_ledger_mutation` 触发器、9 个新增索引及新增 RLS 策略存在。
2. **活文档与源码旧术语零残留扫描**：复跑正则扫描脚本，确认非历史活文档（不含 DDL 变更历史注释与合法 `app.dealer_id` / `fixed_asset_id`）及前端文案中不再出现 V3/V3.1 漂移术语。
3. **Archify 重新编译**：通过宿主机 `w45:p1` 运行 Archify `finalize --quality showcase` 重新生成 `archify/fieldtwin-big-picture.html`（0 warning / 0 error）。
4. **Desktop & Mobile 编译检查**：运行 `npx tsc --noEmit && npx vite build`（两端均 0 error，确保 `tsconfig.tsbuildinfo` 不脏）。
5. **Playwright 真实浏览器巡检**：通过 `w45:p1` 启动临时静态预览并巡检桌面端（首页总览、质保理赔工作台含灯塔 3D、P4 产品工程、AGT 系统主体）与移动端（离线采集、3D 选件、同步队列、设备台账空搜索态），确认 0 console error / 0 pageerror / 0 HTTP ≥400，随后彻底清理临时预览进程。
6. **Git 提交与推送**：分别在 `dddml-dotnet-tools`（严格仅含 `docs/drafts/oilfield-equipment-distribution-saas/`）与 `fieldtwin-prototype` 执行 `git commit && git push`，并确认两仓 `git status` 完全干净。

---

## 五、三连零修改自审记录（3-Consecutive-Zero-Edit Clean Passes）

- **初始自审（考古校准）**：核对 `05`/`GLOSSARY`/`erd.json` 实际源码后，补充 `security_group_code`、`DistributionAgreement`、`second_approved_by_user_login_id` 与冗余别名清理项（`cleanPasses` 归零为 0）。
- **Clean Pass 1（DDL / RLS 架构师视角）**：逐条核验 5 类新增/收紧 RLS 策略的无环 DAG 拓扑、4 条 `CHECK` 语法与列名、9 个新增索引非重复性 → **0 修改**（`cleanPasses = 1`）。
- **Clean Pass 2（前后端编码 Agent 视角）**：核验桌面端 4 个文件与移动端 1 个文件的 TypeScript 契约、DTO 兼容性与双语一致性 → **0 修改**（`cleanPasses = 2`）。
- **Clean Pass 3（QA / 浏览器实测与发布工程师视角）**：核验 6 项验证门禁（DDL 静态、零漂移扫描、Archify showcase、双端构建、Playwright 巡检、双仓纯净提交）完备无遗漏 → **0 修改**（`cleanPasses = 3`，满足实施放行条件）。
