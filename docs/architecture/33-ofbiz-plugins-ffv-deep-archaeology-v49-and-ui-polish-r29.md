# FieldTwin R29 深度考古与改进规划（V4.9 · Apache OFBiz Framework + Plugins × FFV 全量对齐与双端 Swiss UI 精修）

> **状态**：Live 实施规划（R29 · 领域模型 **V4.9** · 基线提交 `fieldtwin-prototype@d4ed924`）
> **规划方法**：严格遵循 `PLANNING-QUALITY.md`——先完成 `~/Documents/apache/ofbiz-framework`、`~/Documents/apache/ofbiz-plugins`（重点 `assetmaint`）、`/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability`（FFV）与本仓 `docs/` + `src/` + `mobile-app/src/` 的源码实证考古，形成冷读者自包含的规划蓝图；经连续 **3 轮零修改审校（`cleanPasses === 3`）** 后一次性分波次实施并全量验收。
> **核心原则**：凡 Apache OFBiz Framework / Plugins 及 FFV 已久经考验的标准领域模型，**绝不重复发明轮子**，直接以多租户 `tenant_id` + Read/Write-Split `FORCE RLS` 方式规范化落地；同时保持 Phase 1 PostgreSQL-First（`PG_BYTEA`，零 S3）、Desktop/Mobile 零 `<iframe>`、移动端/P4/P11/EU 物理级 `NO PRICING` 隔离，以及 `Fleet` 永不译为「车队」。

---

## 1. 为什么改（架构与产品根本反思）

回溯审视 V4.8（55 张表 / 54 FORCE RLS / 7 不可变账本触发器）以及双端原型代码，在对照 `ofbiz-framework`、`ofbiz-plugins/assetmaint` 与 `FFV/dddml/` 逐表逐列实证后，识别出 **5 个实质性领域模型遗漏/悬空契约** 与 **3 组双端 UI/可访问性/设计系统细节缺口**：

1. **`inventory_items.lot_id` 存在悬空字符串列（无 `lots` 主表与外键）**：
   - V4.8 `04-postgresql-ddl-draft.sql` 中 `inventory_items` 已预留 `lot_id VARCHAR(64)`，但缺少 OFBiz `Lot`（`product-entitymodel.xml`）与 FFV `Lot.yaml` 标准批次主表。
   - 油田现场备件（极寒合成机油、防冻液、高压液压软管、弹性密封圈、ComAp 控制器固件批次）强依赖批次效期（`expiration_date`）与质量召回状态（`recall_status`），无 `lots` 表则无法建立外键与批次级召回追溯。
2. **场地责任人与角色委派缺失（缺 OFBiz `FacilityParty`）**：
   - `facilities` 仅支持单一 `owner_party_id`，无法表达「埃德蒙顿 RMA 检验中心 `FAC-OEM-RMA-EDM` 由 P11 Hector Alvarez 担任 `RMA_INSPECTOR`」「PowerHaus 卡尔加里大院与服务车 #04 由 P5/P6 担任 `SERVICE_MANAGER`/`FIELD_TECH`」「Red Deer 14 号井场由 EU 担任 `SITE_OPERATOR`」等带生效区间（`from_date`/`thru_date`）的多方场地协作关系。
3. **仓库 ↔ 服务车间调拨缺标准单据（缺 OFBiz `InventoryTransfer` × FFV `InventoryTransfer.yaml`）**：
   - 桌面端 P12 与移动端均呈现「PowerHaus 卡尔加里主仓 → 服务车 #04 备件箱 `TRK-04-BIN-B2`」补货链路，`inventory_item_details.reason_enum_id` 也已有 `'DEALER_TRANSFER'`，但缺少 OFBiz 标准 `inventory_transfers` 调拨单据表及 `inventory_item_details.inventory_transfer_id` 外键，导致仓间移库流水无父单可溯。
4. **RMA 退件物理收货质检与退件申请单耦合（缺 OFBiz `ShipmentReceipt` × FFV `ShipmentReceipt.yaml`）**：
   - V4.8 将经销商发起的退件明细（`return_items`）与 P11 在埃德蒙顿 RMA 码头实际执行的分批收货/三态质检结果混写在同一张可变表上，`inventory_item_details` 也缺少 `receipt_id` 关联。
   - OFBiz `shipment-entitymodel.xml` 与 FFV `ShipmentReceipt.yaml` 通过只追加的 `shipment_receipts` 记录每一次码头收货、验收/拒收数量（`quantity_accepted`/`quantity_rejected`）、拒收/扣回原因（`rejection_id`）与检验员（`received_by_user_login_id`），天然形成防篡改的 RMA 码头质检审计账本。
5. **质保索赔多方协作与分派缺失（缺 OFBiz `CustRequestParty`）**：
   - `warranty_claims`（OFBiz `CustRequest`）仅记录 `servicing_dealer_party_id`，缺少对理赔审核员（P1）、四眼复核总监（P10）、外购件追偿对接方（P8 Kubota/Kohler/ComAp）与现场技师（P6）的标准化多方分派与交接留痕表 `cust_request_parties`。
6. **双端 UI 与 Archify 细节缺口**：
   - **可访问性与设计令牌**：`HeroDigitalTwin.tsx` 与 `mobile-app/src/App.tsx` 各有 1 处 `<button>` 缺少显式 `type="button"`；`RoleWorkspaces.tsx`（P4 全屏 3D 弹窗）与 `mobile-app/src/App.tsx`（离线冲突弹窗）缺少 `role="dialog"` / `aria-modal="true"`；4 处文件残留硬编码浅灰 `#EAE8E2` / `#E8E6E0` 未统一为语义令牌 `bg-well` / `border-hairline`。
   - **V4.9 语义透出与指标对齐**：P9 / P10 / OPS / AGT 需同步至 **V4.9（60 表 / 59 FORCE RLS / 8 只追加触发器 / 9 `row_version`）**；P11 增加无价格的 `ShipmentReceipt` 码头质检账本预览；P12 增加 `Lot` 效期/召回与 `InventoryTransfer` 调拨单展示；`AdjudicationVerdictPanel` 增加紧凑 `CustRequestParty` 分派标签；移动端同步 `V4.9`、`Lot` 批次效期与 `InventoryTransfer` 领用来源（严格保持 `NO PRICING`）。
   - **Archify 全景页**：`candidate.archify.md`、`fieldtwin-domain-model.erd.json` 与 `fieldtwin-big-picture.html` 需同步至 V4.9 并通过 `--quality showcase` 门禁重编译。

---

## 2. 明确不改什么（Non-Goals 与 Phase 1 边界）

- **不引入重型 ERP 生产排程与总账子系统**：`ofbiz-framework` 中的 `WorkEffort` / `TimeEntry` / `Invoice` / `AcctgTrans` 完整总账集群在 Phase 1 仍由轻量的 `fixed_asset_maints`、`standard_repair_times` 与 `settlement_documents` 承接，不破坏已有 55 表核心契约与规则引擎 JSON Schema。
- **不触碰长期运行端口**：严禁占用或重启 `5179`（桌面 dev）与 `5181`（移动 dev）；Playwright E2E 统一使用隔离临时预览端口 `5189` / `5190` 并在 `finally` 中立即释放。
- **不引入外部对象存储或后端真实 API**：继续坚持 Phase 1 PostgreSQL-First（`PG_BYTEA`，零 S3）与前端确定性 Mock Runtime。
- **严守安全与术语红线**：零 `<iframe>`、零 `violet-*`/`sky-*`/`#0d131d`/`#121720`、移动端与 P4/P11/EU 零价格字段（`$\d` / `CAD` / `USD`）、全仓零「车队」误译。

---

## 3. V4.9 领域模型与 PostgreSQL DDL 精确规格

### 3.1 60 张表分模块全景与拓扑无前向引用设计

- **总表数**：**60 张表** = `tenants`（1 张平台根表）+ **59 张租户业务表**
  - **Module 1 · Party & ContactMech（7 张）**：`parties`, `party_roles`, `party_relationships`, `user_logins`, `party_identifications`, `contact_mechs`, `party_contact_mechs`
  - **Module 2 · Agreement × Geo（8 张）**：`geos`, `geo_assocs`, `geo_points`, `agreements`, `agreement_versions`, `agreement_terms`, `agreement_geographical_appls`, `warranty_policy_templates`
  - **Module 3 · Quota & Sales Ledger（2 张）**：`annual_quotas`, `sales_transactions`
  - **Module 4 · Content × Product × Price × Supplier × Facility × Lot × Inventory × FixedAsset × Maint × Issuance × Transfer（27 张，+3）**：
    - 既有 24 张 + **`lots`**（位于 `inventory_items` 之前，供 `inventory_items.lot_id` 复合外键引用）+ **`facility_parties`**（位于 `facility_contact_mechs` 之后）+ **`inventory_transfers`**（位于 `item_issuances` 之后、`inventory_item_details` 之前，供 `inventory_item_details.inventory_transfer_id` 复合外键引用）。
  - **Module 5 · Warranty × CustRequestParty × CustRequestStatus × Return × ReturnStatus × ShipmentReceipt（11 张，+2）**：
    - 既有 9 张 + **`cust_request_parties`**（位于 `warranty_claims` 之后）+ **`shipment_receipts`**（位于 `return_statuses` 之后，紧接以 `ALTER TABLE inventory_item_details ADD CONSTRAINT fk_inv_item_detail_receipt FOREIGN KEY (tenant_id, receipt_id) REFERENCES shipment_receipts(tenant_id, receipt_id)` 完成双向拓扑闭环，保证单趟自顶向下建表零前向引用）。
  - **Module 6 · Settlement × Dated FX × Sequence × CommunicationEvent（4 张）**：`uom_conversions_dated`, `document_number_generators`, `settlement_documents`, `communication_events`
- **算术恒等式**：`1 + 7 + 8 + 2 + 27 + 11 + 4 = 60`（租户表 `7 + 8 + 2 + 27 + 11 + 4 = 59`）。

### 3.2 5 张新增 OFBiz × FFV 标准表字段与约束摘要

| 新表名 | OFBiz / FFV 真相源 | 关键列与唯一/外键约束 | RLS 读写分级 | 不可变 / 乐观锁 |
| :--- | :--- | :--- | :--- | :--- |
| **`lots`** | OFBiz `Lot` × FFV `Lot.yaml` | `lot_id (PK)`, `tenant_id`, `lot_code`, `product_id`, `supplier_party_id`, `quantity`, `creation_date`, `expiration_date`, `recall_status` (`CLEAR`/`MONITOR`/`RECALLED`), `notes`; `UNIQUE (tenant_id, lot_id)`, `UNIQUE (tenant_id, lot_code)`; FK `(tenant_id, product_id) -> products`, `(tenant_id, supplier_party_id) -> parties` | **Tier C 读**（无价格共享批次/效期/召回主数据，0 子查询）· **OEM 独占写** | — |
| **`facility_parties`** | OFBiz `FacilityParty` | `facility_party_id (PK)`, `tenant_id`, `facility_id`, `party_id`, `role_type_id` (`FACILITY_MANAGER`/`RMA_INSPECTOR`/`SERVICE_MANAGER`/`FIELD_TECH`/`SITE_OPERATOR`), `from_date`, `thru_date`; `UNIQUE (tenant_id, facility_id, party_id, role_type_id, from_date)`; FK → `facilities`, `parties` | **Tier B 读**（继承 `facilities` 可见性）· **OEM 独占写** | — |
| **`inventory_transfers`** | OFBiz `InventoryTransfer` × FFV `InventoryTransfer.yaml` | `inventory_transfer_id (PK)`, `tenant_id`, `status_id` (`IXF_REQUESTED`/`IXF_SCHEDULED`/`IXF_EN_ROUTE`/`IXF_COMPLETE`/`IXF_CANCELLED`), `inventory_item_id`, `facility_id`, `location_seq_id`, `facility_id_to`, `location_seq_id_to`, `item_issuance_id`, `send_date`, `receive_date`, `comments`, `row_version`; `UNIQUE (tenant_id, inventory_transfer_id)`; FK → `inventory_items`, `facilities` (from/to), `item_issuances` | **Tier B 读**（继承 `inventory_items`）· **经销商受控写**（`INSERT`/`UPDATE` 校验自有 `inventory_items` 且 `facility_id`/`facility_id_to` 均归属本经销商或本租户可见；`DELETE` OEM-only） | **`row_version`**（第 9 张乐观锁表） |
| **`cust_request_parties`** | OFBiz `CustRequestParty` | `cust_request_party_id (PK)`, `tenant_id`, `claim_id`, `party_id`, `role_type_id` (`CLAIM_ADJUDICATOR`/`FOUR_EYES_DIRECTOR`/`SUBROGATION_CONTACT`/`FIELD_TECH`/`END_USER_WITNESS`), `from_date`, `thru_date`; `UNIQUE (tenant_id, claim_id, party_id, role_type_id, from_date)`; FK → `warranty_claims`, `parties` | **Tier B 读**（继承 `warranty_claims`）· **OEM 独占写** | — |
| **`shipment_receipts`** | OFBiz `ShipmentReceipt` × FFV `ShipmentReceipt.yaml` | `receipt_id (PK)`, `tenant_id`, `inventory_item_id`, `product_id`, `return_id`, `return_item_id`, `facility_id`, `lot_id`, `location_seq_id`, `rejection_id` (`VERIFIED_DEFECTIVE`/`NO_FAULT_FOUND`/`NON_OEM_PART`/`TRANSIT_DAMAGED`), `received_by_user_login_id`, `datetime_received`, `item_description`, `quantity_accepted`, `quantity_rejected`; `UNIQUE (tenant_id, receipt_id)`; FK → `inventory_items`, `products`, `return_headers`, `return_items`, `facilities`, `lots`, `user_logins(tenant_id, user_login_id)` | **Tier B 读**（继承 `return_headers`）· **OEM 独占写** | **`prevent_ledger_mutation()`**（第 8 张只追加不可变账本表） |

- **既有表协同升级**：
  - `user_logins`：补齐 `UNIQUE (tenant_id, user_login_id)`，供 `shipment_receipts` 通过复合外键 `(tenant_id, received_by_user_login_id)` 防止跨租户用户引用。
  - `inventory_items`：将 `lot_id` 由无外键 `VARCHAR(64)` 升级为 `UUID` 并建立 `FOREIGN KEY (tenant_id, lot_id) REFERENCES lots(tenant_id, lot_id)`，同时补充 `tenant_id` 前缀索引 `idx_inventory_items_lot`。
  - `inventory_item_details`：新增 `inventory_transfer_id UUID`（立即建立 `FOREIGN KEY (tenant_id, inventory_transfer_id) REFERENCES inventory_transfers(tenant_id, inventory_transfer_id)`）与 `receipt_id UUID`（紧接 `shipment_receipts` 建表后通过 `ALTER TABLE` 绑定 `FOREIGN KEY (tenant_id, receipt_id) REFERENCES shipment_receipts(tenant_id, receipt_id)`），同步新增 `tenant_id` 前缀索引。
  - `return_items`：已具备 `UNIQUE (tenant_id, return_item_id)`，可直接供 `shipment_receipts` 复合外键引用。

### 3.3 59 / 59 FORCE RLS 精确核算与无环 DAG 证明

- **会话 GUC**：100% 统一使用 `current_setting('app.tenant_id', true)::uuid` 与 `NULLIF(current_setting('app.dealer_id', true), '')::uuid`（零 `app.current_*`）。
- **读隔离（59 表）**：`11 Tier A` + `35 Tier B`（原 31 + `facility_parties`, `inventory_transfers`, `cust_request_parties`, `shipment_receipts`）+ `13 Tier C`（原 12 + `lots`）= `59`。
- **写隔离（59 表，共 `59 × 4 = 236` 条离散策略，零 `FOR ALL`）**：
  - **42 张 OEM 独占写表**（8.8 节数组：原 38 + `lots`, `facility_parties`, `cust_request_parties`, `shipment_receipts`）。
  - **14 张经销商/收件方受控写表**（原 13 + `inventory_transfers`）。
  - **3 张现场追加表**（`fixed_asset_meters`, `geo_points`, `fixed_asset_geo_points`）。
- **无环 DAG 验证**：`lots`（0 子查询）→ `facility_parties -> facilities -> fixed_assets` → `inventory_transfers -> inventory_items` → `cust_request_parties -> warranty_claims` → `shipment_receipts -> return_headers -> warranty_claims`，全图严格有向无环。

---

## 4. 分波次实施路径与文件级导航

### Wave 1：PostgreSQL DDL V4.9 升级与静态契约审计
- 修改 `docs/architecture/04-postgresql-ddl-draft.sql`：落盘 5 张新表、复合外键、索引、59/59 FORCE RLS（236 离散策略）、第 8 个只追加触发器 `trg_shipment_receipts_append_only`、第 9 个 `row_version` 与头部分节注释。
- 运行 Python DDL 静态审计脚本验证：`60` 表、`59/59` `FORCE RLS`、`236` 条策略、`0` `FOR ALL`、`0` `app.current_*`、`8` 只追加触发器、`9` `row_version`、全部显式索引 `tenant_id` 前缀、所有复合外键目标均在父表具备匹配 `UNIQUE`/`PRIMARY KEY` 且单趟无前向引用。

### Wave 2：架构文档族、仓库级导航索引与 Archify 全景页 V4.9 同步
- 更新 `docs/architecture/02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`docs/architecture/README.md`。
- 更新仓库导航与索引：`AGENTS.md`（≤120 行）、`docs/README.md`（≤100 行）、`docs/项目概览.md`、`docs/文档索引.md`、`.agents/skills/project-docs/SKILL.md`、`references/checklist.md`。
- 更新 `docs/architecture/archify/candidate.archify.md` 与 `fieldtwin-domain-model.erd.json` 至 V4.9（`@source r29plan`），运行 `archify.mjs finalize explainer ... --quality showcase --repo-root /Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype` 重编译 `fieldtwin-big-picture.html` 并确认 `validate:pass deliver:pass check:pass`。

### Wave 3：桌面端（`src/`）与移动端（`mobile-app/src/`）V4.9 语义与 Swiss UI 精修
- **可访问性与令牌清理**：
  - `src/components/home/HeroDigitalTwin.tsx`：补齐 `<button type="button">`，将 `#EAE8E2` 替换为 `border-hairline` / `bg-well`。
  - `src/components/warranty/FieldEvidencePanel.tsx`：将 `#EAE8E2` 替换为 `bg-well`。
  - `src/pages/RoleWorkspaces.tsx`：P4 全屏 3D 弹窗补齐 `role="dialog" aria-modal="true"`，清理 `#EAE8E2`。
  - `mobile-app/src/App.tsx`：补齐 `<button type="button">`，冲突弹窗补齐 `role="dialog" aria-modal="true"`，将 `#E8E6E0` 替换为 `border-hairline`。
- **V4.9 OFBiz 领域深度与双语呈现**：
  - `src/pages/RoleWorkspaces.tsx`：P9/P10/OPS 升级 V4.9 精确治理指标（`60 表 / 59 FORCE RLS (42+14+3) / 8 触发器 / 9 row_version`）；P11 增设随三态检验联动的无价格 `ShipmentReceipt` 码头质检账本预览及 `FacilityParty` 驻点徽章；P12 增设 `Lot` 效期/召回与 `InventoryTransfer` 调拨单状态条；AGT 同步 V4.9 表名。
  - `src/components/warranty/AdjudicationVerdictPanel.tsx`：增设紧凑 `CustRequestParty` 多方分派标签（P1 / P10 / P8）。
  - `mobile-app/src/data/mobileData.ts` & `mobile-app/src/App.tsx`：离线包与提示升级 V4.9，服务车领料区增设无价格 `Lot` 批次/效期与 `InventoryTransfer` 调拨溯源标签。

### Wave 4：全量门禁、Playwright 双端 + Archify 真浏览器 E2E 与 Git 推送
- 执行桌面端 `npm run typecheck && npm run build` 与移动端 `(cd mobile-app && npm run build)`。
- 静态全仓巡检：0 死链、0 禁用色值/禁用词（`车队`、`violet-*`、`sky-*`、`iframe`、`#0d131d`、`#121720`）、0 缺失 `type="button"`。
- 在隔离临时端口 `5189` / `5190` 执行 Playwright 真浏览器 E2E：验证桌面端 3D Canvas、PersonaSwitcher 切换（`P4`/`P9`/`P11`/`P12`/`EU`/`OPS`，断言 V4.9 `59`/`60` 指标、`ShipmentReceipt`、`Lot`/`InventoryTransfer`、`CustRequestParty` 且 `P4`/`P11`/`EU` 零价格泄露）、移动端 4 Tab + 中英切换（`NO PRICING`、`Lot`、`InventoryTransfer`、`ItemIssuance`、`DRAFT -> SUBMITTED`、3D Canvas）及 Archify HTML V4.9（`60 张表`、`59 / 59`）零报错。
- 清理临时脚本与 Herdr 临时终端，`git commit && git push origin main`，确认工作区 100% 干净。

---

## 5. 进度台账（Progress Ledger）

- [x] 完成 `ofbiz-framework` + `ofbiz-plugins` + `FreshFruitAndVegetableTraceability` + `fieldtwin-prototype` 实证考古
- [x] 落盘 R29（V4.9）自包含规划文档 `docs/architecture/33-ofbiz-plugins-ffv-deep-archaeology-v49-and-ui-polish-r29.md`
- [x] 完成规划文档连续 3 轮零修改审校（`cleanPasses === 3`）
- [x] Wave 1：`04-postgresql-ddl-draft.sql` V4.9 升级与静态契约审计
- [x] Wave 2：架构文档族、仓库导航索引与 Archify HTML V4.9 重编译（`--quality showcase`）
- [x] Wave 3：桌面端（`src/`）与移动端（`mobile-app/src/`）V4.9 语义与可访问性/令牌精修
- [x] Wave 4：双端构建 + 静态审计 + Playwright 真浏览器 E2E + `git commit && git push`
