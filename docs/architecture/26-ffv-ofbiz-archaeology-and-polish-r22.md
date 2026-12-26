# R22：`FreshFruitAndVegetableTraceability`（OFBiz + DDDML）考古启发与 FieldTwin V4.2 领域模型、文档、Archify 及双端原型全链路打磨规划

> **规划版本**：R22（V4.1 → V4.2）  
> **基准提交**：`dddml-dotnet-tools@cc37c7daa`（`origin/master`）· `fieldtwin-prototype@66b694f`（`origin/main`）  
> **规划规范**：严格遵循 `PLANNING-QUALITY.md`——先完整考古、成文规划、连续三次零修改审校（`cleanPasses === 3`），再一次性批处理落地、静态与真实浏览器回归验证，最后双仓干净 `git commit && git push`。

---

## 1. 考古来源与核心启发（`FreshFruitAndVegetableTraceability` × Apache OFBiz）

通过对 `/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability/`（83 份 DDDML YAML 与完整文档体系）的深度考古，重点比对 `Product.yaml`、`Party.yaml`、`Facility.yaml`、`GeoPoint.yaml`、`DocumentNumberGenerator.yaml`、`QaInspection.yaml`、`StatusItem.yaml`、`SupplierProduct.yaml`、`docs/requirements_analysis/ofbiz_party_userlogin_analysis.md` 与 `docs/单位换算.md`，得出 **3 项立即采纳（V4.2 Phase 1 落地）** 与 **4 项显式克制/延迟至 Phase 2** 的架构决策：

### 1.1 采纳项（纳入 FieldTwin V4.2 Phase 1 MVP DDL）

| # | 启发来源（FFV / OFBiz） | FieldTwin V4.1 现状缺口 | V4.2 精准改造方案 | 业务价值 |
| --- | --- | --- | --- | --- |
| **A1** | OFBiz `GoodIdentification`（FFV `Product.yaml`） | `fixed_assets` 已升级为规范化 `fixed_asset_idents`，但 `products` 仍残留无索引的 `alt_identifiers_json JSONB` | 移除 `products.alt_identifiers_json`，新增 `good_identifications`（`OEM_PART_NO` / `SUPPLIER_PART_NO` / `DEALER_SKU` / `ERP_ITEM_NO` / `GTIN` / `UPC` / `HS_CODE`）及反向查找 B-tree 索引 `idx_good_identifications_lookup` | 经销商报修单/ERP 料号/外购原厂料号跨码精确反查，消除 JSONB 全表扫描 |
| **A2** | OFBiz `Facility` + `GeoPoint`（FFV `Facility.yaml` / `GeoPoint.yaml`） | `fixed_assets` 仅有粗粒度省区代码 `jobsite_geo_id`（如 `CA-AB`），缺少真实油田井场/堆场/维修车间与 GPS 坐标；`return_headers` 仅有 `to_party_id`，缺少 RMA 物理收货检验仓 | 新增轻量 `facilities`（折叠 `latitude`/`longitude`/`elevation_m` 避免独立 `geo_points` 表冗余），支持 `OEM_WAREHOUSE` / `DEALER_YARD` / `SERVICE_SHOP` / `OILFIELD_PAD` / `RMA_INSPECTION_CENTER`；在 `fixed_assets` 新增 `current_facility_id`，在 `return_headers` 新增 `destination_facility_id` | 精准锚定 Red Deer Pad #14 等井场位置与 Edmonton RMA 检验收货仓，支撑出车里程与退件物流核验 |
| **A3** | FFV `DocumentNumberGenerator`（`DocumentNumberGenerator.yaml`） | 4 类核心单据号（`agreement_code`、`claim_number`、`return_number`、`doc_number`）虽有 `UNIQUE (tenant_id, ...)`，但缺少按租户隔离的并发安全流水号生成器表（PG 全局 `SEQUENCE` 会泄露跨租户单量） | 新增 `document_number_generators`（`AGREEMENT` / `WARRANTY_CLAIM` / `RETURN_HEADER` / `CREDIT_MEMO` / `DEBIT_MEMO` / `REBATE_ACCRUAL`，含 `prefix`、`date_format`、`time_zone_id`、`sequence_length`、`last_generated_date`、`current_sequence`），由事务内 `SELECT ... FOR UPDATE` 原子递增 | 多租户防单量泄露、支持北美本地时区（如 `America/Edmonton`）按年/日重置的审计单号 |

### 1.2 显式克制与延迟项（写入 `05-user-personas-and-domain-model-reflection.md`，Phase 1 绝不过度设计）

1. **`SupplierProduct`（多供应商采购价/MOQ/交期）**：FieldTwin Phase 1 是「设备原厂 → 经销商/租赁商」经销与质保系统，非多供应商进销存采购系统；外购核心件追偿已有 `products.pass_through_oem_party_id` + `good_identifications`（`SUPPLIER_PART_NO`）完整覆盖，留待 Phase 2 供应链采购扩展。
2. **`PartyIdentification`（税号 GST#/EIN/DUNS）**：Phase 1 已有 `parties.erp_external_id` 对接 NetSuite/SAP，待 Phase 2 多法域税务直连时拆分。
3. **完整 `ContactMech` / `PostalAddress` / `TelecomNumber` 子系统**：OFBiz 全套联系机制表多达 6+ 张，对 Phase 1 属于过度范式化；现有 `parties.email` + `parties.primary_geo_id` + `facilities` 物理地址已足够。
4. **运行期 `status_valid_changes` 状态跳转配置表**：借鉴 FFV `QaInspection.yaml` 与 `StatusItem.yaml` 的状态机严谨性，在 `02-phase1-mvp-domain-model.md` 与 `05-user-personas-and-domain-model-reflection.md` 中**显式落档 `warranty_claims.status_id`（13 态）与 `return_headers.status_id`（5 态）合法状态跳转矩阵**，Phase 1 由确定性应用层状态机校验（配合 PG RLS 写锁），不额外增加静态字典表。

---

## 2. FieldTwin V4.2 数据库与 RLS 拓扑变更清单

### 2.1 表规模与 RLS 权限矩阵（`04-postgresql-ddl-draft.sql`）

- **总表数**：**34 张表**（`tenants` 1 张 + **33 张租户表**，较 V4.1 的 31 张表净增 3 张）。
- **读隔离分层（33/33 租户表全部 `ENABLE + FORCE RLS`）**：
  - **Tier A（8 张）**：`parties`, `party_relationships`, `fixed_assets`, `warranty_claims`, `agreements`, `annual_quotas`, `sales_transactions`, `settlement_documents`（不变）。
  - **Tier B（17 张，+1 `facilities`）**：`party_roles`, `user_logins`, `agreement_versions`, `agreement_terms`, `agreement_geographical_appls`, `rule_evaluation_logs`, `facilities`, `fixed_asset_idents`, `asset_warranty_coverages`, `fixed_asset_meters`, `claim_line_items`, `claim_contents`, `claim_adjudication_overrides`, `return_headers`, `return_items`, `data_resources`, `data_resource_blobs`。
  - **Tier C（8 张，+2 `good_identifications`, `document_number_generators`）**：`warranty_policy_templates`, `products`, `good_identifications`, `product_contents`, `product_assocs`, `standard_repair_times`, `uom_conversions_dated`, `document_number_generators`。
- **写权限拆分（33/33 租户表）**：
  - **OEM 独占写（26 张，+3）**：新增 `good_identifications`, `facilities`, `document_number_generators` 均受 `app.dealer_id IS NULL` 保护（单据号递增由应用服务层以租户系统上下文在事务内执行 `SELECT ... FOR UPDATE`）。
  - **维修商可写（6 张）**：`warranty_claims`, `claim_line_items`, `claim_contents`, `return_headers`（仅 `CUSTOMER_RETURN` + 本店 + `RETURN_REQUESTED`/`RETURN_ACCEPTED`）, `data_resources`（仅 `CLAIM_SCOPED` + 未结案）, `data_resource_blobs`。
  - **现场追加（1 张）**：`fixed_asset_meters`（销售/托管/在修经销商可 `INSERT`，`UPDATE`/`DELETE` 仅 OEM）。
- **RLS 无环 DAG 证明（关键安全校核）**：
  - `fixed_assets` 的 `SELECT` 策略 **0 子查询**（仅检查 `tenant_id` / `selling_dealer_party_id` / `current_custodian_dealer_party_id`）。
  - `warranty_claims` 的 `SELECT` 策略仅引用 `fixed_assets`（不引用 `facilities`）。
  - 新增 `facilities` 的 `SELECT` 策略允许经销商查看：
    1. `facility_type_id IN ('OEM_WAREHOUSE', 'RMA_INSPECTION_CENTER')`（公开的 OEM 仓库与 RMA 收货检验中心，供退件发货选择）；
    2. `owner_party_id = app.dealer_id`（经销商自有堆场/维修车间）；
    3. `EXISTS (SELECT 1 FROM fixed_assets fa WHERE fa.current_facility_id = facilities.facility_id)`（当前存放本公司可见设备的井场/场所，复用 `rls_fixed_assets_select` 的零子查询隔离）。
  - 依赖方向：`facilities` → `fixed_assets`（0 子查询），**严格无环（Acyclic DAG）**，零递归与冗余子查询风险。
- **不可变账本触发器**：保持 **4 张**（`sales_transactions`, `rule_evaluation_logs`, `settlement_documents`, `claim_adjudication_overrides`）。

### 2.2 新增表、列、约束与索引精确定义

1. **`products` 表修改**：删除 `alt_identifiers_json JSONB NOT NULL DEFAULT '{}'::jsonb` 列。
2. **`good_identifications` 表（置于 `products` 之后）**：
   - `ident_id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `tenant_id UUID NOT NULL REFERENCES tenants(tenant_id)`
   - `product_id UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE`
   - `good_identification_type_id VARCHAR(32) NOT NULL CHECK (good_identification_type_id IN ('OEM_PART_NO', 'SUPPLIER_PART_NO', 'DEALER_SKU', 'ERP_ITEM_NO', 'GTIN', 'UPC', 'HS_CODE'))`
   - `id_value VARCHAR(128) NOT NULL CHECK (NULLIF(BTRIM(id_value), '') IS NOT NULL)`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `UNIQUE (tenant_id, product_id, good_identification_type_id, id_value)`（允许同一产品同时映射多个不同经销商的 `DEALER_SKU` 或多源 `SUPPLIER_PART_NO`，同时防重复写入）
   - 索引：`idx_good_identifications_lookup ON good_identifications (tenant_id, good_identification_type_id, id_value)`
3. **`facilities` 表（置于 `fixed_assets` 之前，确保 FK 声明顺序合法）**：
   - `facility_id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `tenant_id UUID NOT NULL REFERENCES tenants(tenant_id)`
   - `facility_code VARCHAR(64) NOT NULL`
   - `facility_type_id VARCHAR(32) NOT NULL CHECK (facility_type_id IN ('OEM_WAREHOUSE', 'DEALER_YARD', 'SERVICE_SHOP', 'OILFIELD_PAD', 'RMA_INSPECTION_CENTER'))`
   - `owner_party_id UUID NOT NULL REFERENCES parties(party_id)`
   - `facility_name VARCHAR(255) NOT NULL`
   - `geo_id VARCHAR(64)`
   - `latitude NUMERIC(9, 6) CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90))`
   - `longitude NUMERIC(9, 6) CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180))`
   - `elevation_m NUMERIC(8, 2)`
   - `status_id VARCHAR(32) NOT NULL DEFAULT 'FACILITY_ACTIVE' CHECK (status_id IN ('FACILITY_ACTIVE', 'FACILITY_INACTIVE'))`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `UNIQUE (tenant_id, facility_code)`
   - `CHECK ((latitude IS NULL) = (longitude IS NULL))`
   - 索引：`idx_facilities_owner_type ON facilities (tenant_id, owner_party_id, facility_type_id)`、`idx_facilities_geo ON facilities (tenant_id, geo_id)`
4. **既有表外键补齐**：
   - `fixed_assets` 新增 `current_facility_id UUID REFERENCES facilities(facility_id)` 及部分索引 `idx_fixed_assets_facility ON fixed_assets (tenant_id, current_facility_id) WHERE current_facility_id IS NOT NULL`。
   - `return_headers` 新增 `destination_facility_id UUID REFERENCES facilities(facility_id)` 及部分索引 `idx_return_headers_dest_facility ON return_headers (tenant_id, destination_facility_id) WHERE destination_facility_id IS NOT NULL`。
5. **`document_number_generators` 表（置于 Section 7 财务与基础设施模块）**：
   - `generator_id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `tenant_id UUID NOT NULL REFERENCES tenants(tenant_id)`
   - `generator_code VARCHAR(32) NOT NULL CHECK (generator_code IN ('AGREEMENT', 'WARRANTY_CLAIM', 'RETURN_HEADER', 'CREDIT_MEMO', 'DEBIT_MEMO', 'REBATE_ACCRUAL'))`
   - `prefix VARCHAR(32) NOT NULL CHECK (NULLIF(BTRIM(prefix), '') IS NOT NULL)`
   - `date_format VARCHAR(32) NOT NULL DEFAULT 'YYYY'`
   - `time_zone_id VARCHAR(64) NOT NULL DEFAULT 'America/Edmonton'`
   - `sequence_length INT NOT NULL DEFAULT 4 CHECK (sequence_length BETWEEN 3 AND 10)`
   - `last_generated_date VARCHAR(16)`
   - `current_sequence BIGINT NOT NULL DEFAULT 0 CHECK (current_sequence >= 0)`
   - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `UNIQUE (tenant_id, generator_code)`

---

## 3. 文档与 Archify 同步清单（`dddml-dotnet-tools`）

| 文件路径（相对 `oilfield-equipment-distribution-saas/`） | 更新要点 |
| --- | --- |
| `04-postgresql-ddl-draft.sql` | 升级至 V4.2（R22）：34 张表、33/33 读写分离无环 `FORCE RLS`（8A + 17B + 8C；26 OEM 独占写 + 6 维修商可写 + 1 追加）、4 张不可变触发器、新增 3 张表与 2 个 FK 及配套索引 |
| `02-phase1-mvp-domain-model.md` | 同步 V4.2 34 表全景、新增 `GoodIdentification` / `Facility` / `DocumentNumberGenerator` 说明、移除 `alt_identifiers_json`，新增 `warranty_claims`（13 态）与 `return_headers`（5 态）显式合法状态跳转矩阵 |
| `05-user-personas-and-domain-model-reflection.md` | 新增 R22 章节：记录 `FreshFruitAndVegetableTraceability`（OFBiz + DDDML）考古结果、3 项采纳与 4 项 Phase 2 克制决策，更新表数量（34 张表 / 33/33 RLS） |
| `GLOSSARY.md` | 补充 `GoodIdentification`（商品多口径编码）、`Facility`（物理场所/井场/RMA 检验仓）、`DocumentNumberGenerator`（按租户并发安全单据号生成器）词条；同步表数统计 |
| `README.md` | 索引 `26-ffv-ofbiz-archaeology-and-polish-r22.md`，更新 V4.2 摘要（34 张表、33/33 `FORCE RLS`） |
| `archify/fieldtwin-domain-model.erd.json` | 标题更新为 V4.2；在 `product` 实体体现 `good_identifications`，在 `asset` 实体体现 `current_facility_id / facilities`，在卡片与视图 note 同步 33/33 RLS 与 `DocumentNumberGenerator`（保持 note ≤ 140 字符与网格宽度不变） |
| `archify/candidate.archify.md` | 同步 V4.2 来源 `@source r22plan`、模块事实卡片（34 张表 / 33/33 `FORCE RLS` / `GoodIdentification` / `Facility` / `DocumentNumberGenerator`）与底部检查清单，由宿主机 `w45:p1` 重新执行 `archify finalize --quality showcase` 编译 `fieldtwin-big-picture.html` |

---

## 4. Web UI 与原型仓库打磨清单（`fieldtwin-prototype`）

### 4.1 关键工程缺陷修复：移动端端口漂移（`5180` → `5181`）

- **问题**：`mobile-app/vite.config.ts`、`src/pages/RoleWorkspaces.tsx:1030-1031` 及 `dddml-dotnet-tools` 全套文档均约定移动端端口为 **`5181`**（规避 `Toonflow-app` 占用的 `5180`），但 `mobile-app/package.json` 的 `dev` / `preview` 脚本及新建的 `fieldtwin-prototype` 文档体系仍写着 `5180`。
- **修复**：
  - `mobile-app/package.json`：`dev` 与 `preview` 端口改为 `--port 5181 --host 127.0.0.1`。
  - 同步更新 `AGENTS.md`、`docs/项目概览.md`、`docs/文档索引.md`、`docs/README.md`、`.agents/skills/project-docs/SKILL.md`、`.agents/skills/project-docs/references/checklist.md`、`.agents/skills/project-docs/references/templates.md` 中的移动端端口（`5181`）及跨仓库 V4.2 领域模型指标（34 张表、33/33 `FORCE RLS`）。

### 4.2 UI 专业化与 V4.2 语义同步

1. **`src/pages/RoleWorkspaces.tsx`**：
   - **P4 (`EngineeringBomView`)**：在 `catalogProducts` 列表行增加 `good_identifications` 多口径编码标签（如 `ERP_ITEM_NO` / `SUPPLIER_PART_NO`），直观展示 OFBiz `GoodIdentification` 跨系统料号反查能力。
   - **P9 (`ItAdminConsoleView`)**：将 `rw_split_force_rls` 更新为 `33 / 33`（`26 表 OEM 独占写 + 6 维修商可写 + 1 现场追加（无环 DAG）`）；将 `ofbiz_canonical_core` 更新为 `V4.2 ALIGNED`（补充 `GoodIdentification / Facility / DocumentNumberGenerator`）。
   - **P10 (`WarrantyDirectorView`)**：将 `V4.0 OFBiz DDL` 更新为 `V4.2 OFBiz DDL`。
   - **P11 (`RmaInspectorView`)**：在每条退件行展示物理收货检验场所 `destination_facility_id`（如 `FAC-OEM-RMA-EDM · Edmonton RMA Inspection Center` / `FAC-COEM-KB-ON · Kubota Canada Return Dock`），体现 OFBiz `Facility` 落地。
   - **OPS (`PlatformOpsView`)**：将 `读写分离 FORCE RLS` KPI 更新为 `33 / 33`（`26 OEM 独占写 · 6 维修商可写 · 1 追加`）。
2. **`src/data/mockData.ts`**：
   - `SEMANTIC_LAYERS` `layer-1`：`liveSnippet` 增加 `"current_facility_id": "FAC-AB-REDDEER-14"`。
   - `SEMANTIC_LAYERS` `layer-2`：`schemaKey` 更新为 `products / good_identifications / product_contents / data_resources / product_assocs`。

---

## 5. 验证门禁与交付标准

1. **DDL 静态与结构验证（Python）**：
   - 括号配平 `paren_depth == 0`；
   - `CREATE TABLE` 精确计数 **34 张**（`tenants` + 33 张租户表）；
   - `FORCE ROW LEVEL SECURITY` 覆盖全部 **33/33** 租户表；
   - `CREATE TRIGGER` 精确计数 **4 个**；
   - `alt_identifiers_json` 出现次数为 **0**。
2. **JSON 与零漂移扫描**：
   - `fieldtwin-domain-model.erd.json` 合法 JSON；
   - `fieldtwin-prototype` 中 `5180`、`30 / 30`、`V4.0 ALIGNED`、`V4.0 OFBiz`、`车队`、`iframe` 零残留；
   - `fieldtwin-prototype` 文档内所有相对链接 100% 可达。
3. **宿主机 `w45:p1` 编排验证与发布**：
   - `archify finalize --quality showcase` 重新编译 `fieldtwin-big-picture.html` 且 0 告警；
   - Desktop（根目录）与 Mobile（`mobile-app/`）均通过 `npx tsc --noEmit && npx vite build`；
   - Playwright 真实浏览器回归：桌面端 `/`、`/warranty?scenario=lighttower_3d`、`/role/engineering`、`/role/rma-inspector`、`/role/it-admin`、`/role/platform-ops` 与移动端 `390×844` 均 0 console/page/HTTP 错误，关键 V4.2 文本与 3D Canvas 渲染正常，随后清理临时 preview 进程；
   - 双仓 `git status` 核对范围后分别 `git commit && git push`，最终双仓工作区完全干净。

---

## 6. 三次独立审校记录（`PLANNING-QUALITY.md`）

- **预审修订（重置 `cleanPasses = 0`）**：修正 `good_identifications` 唯一键为 `(tenant_id, product_id, good_identification_type_id, id_value)` 以兼容多经销商 SKU 映射；精简 `facilities` SELECT RLS 策略，移除会被 `rls_fixed_assets_select` 拦截的冗余跨表子查询，保持严格无环 DAG `facilities -> fixed_assets`。
- **Clean Pass 1（架构师 / DDL & RLS 视角）**：零修改通过（确认 34 张表、33/33 FORCE RLS 分层计数 8A+17B+8C、写权限 26+6+1、FK 声明顺序、无环 DAG 与 4 个不可变触发器完全闭环）。
- **Clean Pass 2（全栈 / UI 工程师视角）**：零修改通过（确认 `mobile-app/package.json` 端口 5181、`RoleWorkspaces.tsx` P4/P9/P10/P11/OPS、`mockData.ts` `SEMANTIC_LAYERS` 及 `fieldtwin-prototype` 7 份文档同步项无遗漏）。
- **Clean Pass 3（QA / 发布工程师视角）**：零修改通过（确认 Archify showcase 约束、DDL/JSON/链接/零漂移静态门禁、Playwright 桌面+移动端回归路径与双仓提交范围完整）。
