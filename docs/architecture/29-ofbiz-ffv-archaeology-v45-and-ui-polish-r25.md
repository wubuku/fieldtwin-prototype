# R25（V4.5）Apache OFBiz × FFV 深度考古闭环与全栈 UI 收口规划

> **状态**：`implemented / completed`（R25 V4.5 全量已落地：Wave 1 DDL/文档/Archify 与 Wave 2 双端 UI/文档均已实施并通过全部验证门禁；本节保留三轮评审记录与实施规格作为可追溯依据）。
> **日期**：2026-12-26
> **规划质量标准**：`/Users/yangjiefeng/Documents/wubuku/AI-Native-Business-Operating-System/docs/PLANNING-QUALITY.md`
> **考古证据**：`R25_ARCHAEOLOGY_DONE` 实机只读考古报告（OFBiz `ofbiz-framework` + `ofbiz-plugins/assetmaint`、FFV `FreshFruitAndVegetableTraceability/dddml/*.yaml`、FieldTwin DDL 与 11,151 行前端/移动端源码）。
> **真相源**：Repo A `04-postgresql-ddl-draft.sql`（V4.4 基线）、`02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`archify/fieldtwin-domain-model.erd.json`；Repo B `src/data/mockData.ts`、`src/pages/RoleWorkspaces.tsx`、`mobile-app/src/App.tsx`、`AGENTS.md`。

---

## 1. 为什么改、现状取证与成功定义

### 1.1 问题与用户价值
V4.4（R24）已完成 39 表 / 38/38 `FORCE RLS` 对齐，但 R25 考古证实仍有三类“重复造轮子 / 数据口径不一致 / 交互与文案缺口”：

1. **OFBiz 规范缺口**：`facilities` 用内联 `latitude/longitude/elevation_m` 代替 OFBiz `GeoPoint`（`framework/common/entitydef/entitymodel.xml:283`）与 `FixedAssetGeoPoint`（`accounting-entitymodel.xml:735`）；`fixed_asset_maints` 的 `PREVENTIVE_500H/1000H` 硬编码在 CHECK 中而没有 `ProductMaint` 模板（`product-entitymodel.xml:3251`、`ofbiz-plugins/assetmaint/widget/forms/ProductForms.xml:116-145`），导致 250h/500h/1000h PM 计划无法由模型表达；`operational_notifications` 未对齐 OFBiz `CommunicationEvent`（`party-entitymodel.xml:732`）。
2. **RLS 索引与跨租户 FK 缺口**：考古发现 **8 个**非 `tenant_id` 前导索引（用户清单列出 6 个，另发现 `idx_fixed_asset_meters_time`:660、`idx_return_headers_claim`:860），以及 `fixed_asset_meters.evidence_data_resource_id`:658、`fixed_asset_maints.evidence_data_resource_id`:681、`claim_contents.data_resource_id`:799 为单列 FK（仅依赖 RLS 阻止跨租户引用）。
3. **UI/数据口径与双语缺口**：`DEALER_CONTEXT.partsStockCurrentCad = 82_400`（`src/data/mockData.ts:170`）与 P12 表行合计 `partsStockTotalCad = 84_200`（`src/pages/RoleWorkspaces.tsx:1593`）不一致；`RoleWorkspaces.tsx:530` `"4 Active Products"`、`:664` `"12 / 12 Groups"` 在 zh 下硬编码英文；`mobile-app/src/App.tsx:193-210` 的 `wifiOnly` 不区分 Wi-Fi/LTE 却提示 “paused over LTE”；`mobile-app/src/data/mobileData.ts:510` 将 1.37 MiB 写作 `1.37 MB`。

### 1.2 已验证的 V4.4 基线（零猜测）
- **DDL**：`39` 张 `CREATE TABLE` = `tenants`:64 + `38` 张租户表；读 RLS `11 Tier A + 17 Tier B + 10 Tier C = 38/38`（`:1015`, `:1326`, `:1814`, `:998`）；写 RLS `28 OEM 独占写 + 9 经销商/收件方受控写 + 1 现场追加（fixed_asset_meters）`（`:1009`, `:1834`, `:1776-1812`）；`8` 张 `row_version` 表（`:266,293,569,597,685,750,853,883`）；`4` 个不可变账本触发器（`:1903,1907,1911,1915`）。
- **现有 UNIQUE 复合键**：`data_resources` 已有 `UNIQUE (data_resource_id, tenant_id)`（`:188`，与 `UNIQUE (tenant_id, data_resource_id)` 等价，可直接支撑新增复合 FK）。
- **非 tenant_id 前导索引（全量 8 个）**：`:641 idx_asset_warranty_coverages_asset`、`:660 idx_fixed_asset_meters_time`、`:712 idx_rule_eval_logs_version`、`:793 idx_claim_line_items_claim`、`:814 idx_claim_contents_resource`、`:834 idx_claim_overrides_claim`、`:860 idx_return_headers_claim`、`:890 idx_return_items_return`。
- **双语校验**：`src/i18n/translations.ts` en(`:167`) / zh(`:452`) 键集合 100% 对齐；`AdjudicationVerdictPanel.tsx:29-95` `CHECKLIST_ZH` 16 项与 `mockData.ts` EN checklist 16 项一一对应；EN `mockData.ts:590` **已包含** `ProductContent → DataResource (PG BYTEA)`（R25 初报曾误判为 EN 缺失，已在评审中纠正）。
- **移动端**：`mobile-app/vite.config.ts:7` `port: 5181`；`mobile-app/src/App.tsx:52-53` `isOnline=false, wifiOnly=true`；`:193-210` `handleSyncAll`；`:898-915` Wi-Fi Only 开关；`mobile-app/src/data/mobileData.ts:510` `PG_BYTEA · 1.37 MB`。

### 1.3 成功定义（V4.5 精确不变量）
- Repo A：`42` 张表（`tenants` + `41` 张租户表）；读 FORCE RLS `41/41`（`11 Tier A + 18 Tier B + 12 Tier C`，无环 DAG）；写 FORCE RLS `41/41`（`29 OEM 独占写 + 9 经销商/收件方受控写 + 3 现场追加：fixed_asset_meters、geo_points、fixed_asset_geo_points`）；`8` 张 `row_version` 表；`4` 个不可变账本触发器；Archify `status=pass, quality=showcase, 0 warning/0 error`；双端 `npx tsc --noEmit && npx vite build` 0 error；Playwright 0 console/page/HTTP≥400。
- Repo B：P12 汇总 `$84,200 CAD` 与全部行项目及 `RebatesQuotaPage` 一致；EN/zh 无硬编码英文计数标签；移动端具备 Offline/LTE/Wi-Fi 三态网络模型并真实刷新队列；P9/OPS 显示 `41 / 41`、`V4.5 ALIGNED`；EU 展示 `ProductMaint` 250h/500h/1000h 与 `GeoPoint` 坐标 `54.41° N, 118.80° W`；Repo A/B 文档与 UI 全部同步到 V4.5，无 V4.4 残留。

---

## 2. R25（V4.5）完整实施范围

### Wave 1 — Repo A：`/Users/yangjiefeng/Documents/wubuku/dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`

#### 2.1 新增 `geo_points`（Module 2，OFBiz `GeoPoint`）
- **依据**：`ofbiz-framework/framework/common/entitydef/entitymodel.xml:283`（PK `geoPointId`，9 字段）+ FFV `dddml/GeoPoint.yaml:2`。
- **插入点**：`04-postgresql-ddl-draft.sql` 在 `geo_assocs`（`:236-246`）之后、Module 2 结束前（约 `:248`）。
- **精确定义**：
  ```sql
  CREATE TABLE geo_points (
      geo_point_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id              UUID NOT NULL REFERENCES tenants(tenant_id),
      geo_point_type_enum_id VARCHAR(32) NOT NULL,
      description            VARCHAR(255),
      data_source_id         VARCHAR(64),
      latitude               NUMERIC(10, 6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
      longitude              NUMERIC(10, 6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
      elevation              NUMERIC(10, 2) CHECK (elevation IS NULL OR elevation >= 0),
      elevation_uom_id       VARCHAR(16),
      information            TEXT,
      created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, geo_point_id),
      UNIQUE (tenant_id, latitude, longitude)
  );
  ```
- **RLS**：Read = Tier C（tenant-wide SELECT，加入 `8.7` 循环）；Write = Field-appendable（`INSERT` 对 OEM 与 dealer/field 开放且 `tenant_id = current_tenant_id`，`UPDATE`/`DELETE` OEM-only，并加入 `8.8` OEM 独占写守卫的 29 表之外——即不放进 29 OEM-only，而是作为 3 张 field-appendable 之一）。

#### 2.2 更新 `facilities`（`:517-541`）
- 新增 `geo_point_id UUID` + 复合 FK `FOREIGN KEY (tenant_id, geo_point_id) REFERENCES geo_points(tenant_id, geo_point_id)`；删除内联 `latitude NUMERIC(9,6)`（`:528`）、`longitude NUMERIC(9,6)`（`:529`）、`elevation_m NUMERIC(8,2)`（`:530`）与 `CHECK ((latitude IS NULL) = (longitude IS NULL))`（`:537`）；`idx_facilities_geo`（`:541`）保留并新增 `CREATE INDEX idx_facilities_geo_point ON facilities (tenant_id, geo_point_id) WHERE geo_point_id IS NOT NULL`。
- 语义对齐 OFBiz `Facility.geoPointId` / `PostalAddress.geoPointId`；`54.41° N, 118.80° W` 等井场坐标改由 `geo_points` 单行承载，避免主表冗余。

#### 2.3 新增 `product_maints`（Module 4，OFBiz `ProductMaint`）
- **依据**：`product-entitymodel.xml:3251`（PK `productId, productMaintSeqId`）+ `ofbiz-plugins/assetmaint/widget/forms/ProductForms.xml:116-145` + FFV `WorkEffort.yaml` 模板思想。
- **插入点**：`04-postgresql-ddl-draft.sql` 在 `standard_repair_times`（`:504-512`）之后、`:513` 前。
- **精确定义**：
  ```sql
  CREATE TABLE product_maints (
      product_maint_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
      product_id           UUID NOT NULL REFERENCES products(product_id),
      product_maint_seq_id VARCHAR(20) NOT NULL,
      product_maint_type_id VARCHAR(32) NOT NULL CHECK (product_maint_type_id IN (
          'PREVENTIVE_250H', 'PREVENTIVE_500H', 'PREVENTIVE_1000H',
          'PDI_INSPECTION', 'ANNUAL_CERTIFICATION'
      )),
      maint_name           VARCHAR(120) NOT NULL,
      interval_quantity    NUMERIC(10, 2) CHECK (interval_quantity IS NULL OR interval_quantity > 0),
      interval_uom_id      VARCHAR(16) NOT NULL DEFAULT 'TF_hr',
      interval_meter_type_id VARCHAR(32) NOT NULL DEFAULT 'MOTOR_TIME'
                           CHECK (interval_meter_type_id IN ('MOTOR_TIME','ODOMETER','USE_COUNT','TACHOMETER')),
      repeat_count         INTEGER CHECK (repeat_count IS NULL OR repeat_count >= 0),
      created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (tenant_id, product_id, product_maint_seq_id)
  );
  CREATE INDEX idx_product_maints_template ON product_maints (tenant_id, product_id, product_maint_type_id);
  ```
- **RLS**：Read = Tier C（tenant-wide，加入 `8.7` 循环）；Write = OEM-write-only（计入 `8.8` 29 表）。

#### 2.4 新增 `fixed_asset_geo_points`（Module 4，OFBiz `FixedAssetGeoPoint`）
- **依据**：`accounting-entitymodel.xml:735`（PK `fixedAssetId, geoPointId, fromDate`；关系 `FXDASTGEOPT_FXDAST` / `FXDASTGEOPT_GEOPT`）。
- **插入点**：`04-postgresql-ddl-draft.sql` 在 `fixed_asset_meters`（`:644-660`）之后、`:661` 前。
- **精确定义**：
  ```sql
  CREATE TABLE fixed_asset_geo_points (
      fixed_asset_geo_point_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id                UUID NOT NULL REFERENCES tenants(tenant_id),
      fixed_asset_id           UUID NOT NULL,
      geo_point_id             UUID NOT NULL,
      from_date                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      thru_date                TIMESTAMPTZ,
      recorded_by_party_id     UUID REFERENCES parties(party_id),
      created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
      FOREIGN KEY (tenant_id, geo_point_id) REFERENCES geo_points(tenant_id, geo_point_id),
      UNIQUE (tenant_id, fixed_asset_id, geo_point_id, from_date),
      CHECK (thru_date IS NULL OR thru_date >= from_date)
  );
  CREATE INDEX idx_fa_geo_points_history ON fixed_asset_geo_points (tenant_id, fixed_asset_id, from_date DESC);
  ```
- **RLS**：Read = Tier B（继承 `fixed_assets` 可见性，加入 `8.6`，无环 DAG：`fixed_assets` → `fixed_asset_geo_points` → `geo_points` Tier C）；Write = Field-appendable（`INSERT` 当父 `fixed_assets` 可见，`UPDATE`/`DELETE` OEM-only）。

#### 2.5 升级 `fixed_asset_maints`（`:663-694`）、`fixed_asset_meters`（`:644-660`）、`claim_contents`（`:796-814`）
- `fixed_asset_maints:670-672`：`product_maint_type_id` CHECK 增加 `'PREVENTIVE_250H'`；新增 `product_maint_seq_id VARCHAR(20)`（与 `product_maints(product_id, product_maint_seq_id)` 语义对应，可选，不建跨表强 FK 以兼容非模板化维修）；`evidence_data_resource_id:681` 升级为复合 FK `FOREIGN KEY (tenant_id, evidence_data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE SET NULL`。
- `fixed_asset_meters:644-660`：新增 `maint_hist_seq_id VARCHAR(20)`（OFBiz `FixedAssetMeter.maintHistSeqId`）；`evidence_data_resource_id:658` 升级为同形复合 FK `ON DELETE SET NULL`。
- `claim_contents:799`：`data_resource_id` 升级为复合 FK `FOREIGN KEY (tenant_id, data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE CASCADE`（`data_resources:188` 已有等价 `UNIQUE (data_resource_id, tenant_id)`，无需新增唯一约束）。
- 保留 `UNIQUE (tenant_id, client_submission_id)` 幂等键与 4 张不可变账本触发器不变。

#### 2.6 规范化 `operational_notifications` → `communication_events`（Module 6）
- **依据**：`party-entitymodel.xml:732` `CommunicationEvent`（27 字段、14 关系，核心 `partyIdFrom/To, statusId, subject, content, datetimeStarted`）+ FFV `BffNotifications.yaml:2`。
- **策略**：`CREATE TABLE communication_events` 替换 `operational_notifications`（重命名而非新增，保证表数 39+3=42）；`8.5d`（`:1282-1325`）— 注：`:1282` 为注释行 `8.5d Tier A (11/11): operational_notifications`改写为 `communication_events`：
  ```sql
  CREATE TABLE communication_events (
      communication_event_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
      communication_event_type_id VARCHAR(32) NOT NULL CHECK (communication_event_type_id IN (
          'TIER_CLIFF_WARNING','CURE_PERIOD_ALERT','OVERRIDE_ESCALATION',
          'RMA_CLAWBACK_QUEUED','PARTS_AGING_ALERT','MAINT_250H_OVERDUE','MAINT_500H_OVERDUE'
      )),
      status_id               VARCHAR(24) NOT NULL DEFAULT 'COM_ENTERED'
                              CHECK (status_id IN ('COM_ENTERED','COM_IN_PROGRESS','COM_COMPLETE','COM_CANCELLED')),
      party_id_from           UUID REFERENCES parties(party_id),
      party_id_to             UUID NOT NULL REFERENCES parties(party_id),
      subject                 VARCHAR(255) NOT NULL,
      content                 TEXT NOT NULL,
      related_entity_type     VARCHAR(32) NOT NULL,
      related_entity_id       UUID NOT NULL,
      datetime_started        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      read_at                 TIMESTAMPTZ,
      acknowledged_at         TIMESTAMPTZ,
      created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (party_id_from IS NULL OR party_id_from <> party_id_to)
  );
  CREATE INDEX idx_comm_events_recipient ON communication_events
      (tenant_id, party_id_to, status_id, datetime_started DESC);
  ```
- **RLS**：Read = Tier A（OEM 或 `party_id_to = NULLIF(current_setting('app.dealer_id', true), '')::uuid`）；Write = recipient-controlled（`UPDATE` 仅当 `party_id_to = current_dealer_id` 且 `status_id IN ('COM_ENTERED','COM_IN_PROGRESS','COM_COMPLETE')`；`INSERT`/`DELETE` OEM-only）。与 `StatusValidChange` 的 `COM_ENTERED→COM_IN_PROGRESS→COM_COMPLETE / COM_CANCELLED` 语义一致。

#### 2.7 RLS 索引硬化（全量 8 个，用户清单 6 个的超集）
全部改为 `tenant_id` 前导（不改变业务查询语义，贴合 RLS 策略）：
| 行号 | 索引 | 旧前导列 | 新定义 |
|---|---|---|---|
| `:641` | `idx_asset_warranty_coverages_asset` | `fixed_asset_id` | `(tenant_id, fixed_asset_id)` |
| `:660` | `idx_fixed_asset_meters_time` | `fixed_asset_id` *(考古新发现)* | `(tenant_id, fixed_asset_id, product_meter_type_id, reading_date DESC)` |
| `:712` | `idx_rule_eval_logs_version` | `version_id` | `(tenant_id, version_id)` |
| `:793` | `idx_claim_line_items_claim` | `claim_id` | `(tenant_id, claim_id)` |
| `:814` | `idx_claim_contents_resource` | `data_resource_id` | `(tenant_id, data_resource_id)` |
| `:834` | `idx_claim_overrides_claim` | `claim_id` | `(tenant_id, claim_id)` |
| `:860` | `idx_return_headers_claim` | `claim_id` *(考古新发现)* | `(tenant_id, claim_id)` |
| `:890` | `idx_return_items_return` | `return_id` | `(tenant_id, return_id)` |

#### 2.8 V4.5 精确计数与无环依赖校验
- **表**：`39 (V4.4) + 3 (geo_points, product_maints, fixed_asset_geo_points) = 42` = `tenants` + `41` 租户表（`communication_events` 替代 `operational_notifications`，净增 0）。
- **读 FORCE RLS**：`11 Tier A + 18 Tier B + 12 Tier C = 41/41`。Tier A `11` 不变（`operational_notifications` → `communication_events`）；Tier B `17 + 1 (fixed_asset_geo_points) = 18`；Tier C `10 + 2 (geo_points, product_maints) = 12`。无环 DAG：`tenants → geo_points (C) → facilities / fixed_asset_geo_points (B) → fixed_assets → fixed_asset_maints → …`，`products → product_maints (C) → fixed_asset_maints`。
- **写 FORCE RLS**：`29 OEM 独占写 + 9 经销商/收件方受控写 + 3 现场追加 = 41/41`。`29 = 28 + 1 (product_maints)`；`3 = fixed_asset_meters + geo_points + fixed_asset_geo_points`；其余 9 保持（含 `communication_events` 收件方受控写）。
- **乐观锁 / 触发器**：`8` 张 `row_version` 表与 `4` 个不可变账本触发器保持不变。

#### 2.9 Phase 2 OFBiz Deferral Registry（明确不进 V4.5）
| OFBiz / FFV 模型 | 证据 | 延后原因 |
|---|---|---|
| `WorkEffort` / `TimeEntry` | `workeffort-entitymodel.xml`、`assetmaint` `scheduleWorkEffortId` | 排程引擎与工时单属于 Phase 2 计划模块；V4.5 仅保留 `product_maints.maint_name` 模板语义 |
| `InventoryItemDetail` / `PhysicalInventory` / `Lot` | `product-entitymodel.xml:2125,1953`、FFV `InventoryItem.yaml:99` / `Lot.yaml:2` | 库存流水与批次溯源属 FFV 强项，Phase 2 引入 |
| `FacilityLocation` | `product-entitymodel.xml:1281`、FFV `FacilityLocation.yaml:2` | 箱位/库区 GIS 非 Phase 1 油田场景必要 |
| `ContactMech` / `PostalAddress` / `TelecomNumber` | `party-entitymodel.xml:992,1236,1309` | 地址/通信方式由 `communication_events.party_id_to` 简化承载 |
| `ProductPrice` / `ProductPriceRule` | `product-entitymodel.xml:2506,2667` | 价格红线：技师/终端用户屏蔽，Phase 1 仅规则 JSON |
| 运行时 `StatusItem` / `StatusValidChange` | `framework/common/entitydef/entitymodel.xml:437,464` | 用 CHECK + 前端状态机表达，避免运行时表膨胀 |
| `Invoice` / `InvoiceItem` / `ReturnAdjustment` | `accounting-entitymodel.xml:1159,1284`、`order-entitymodel.xml:2376` | `settlement_documents` 为 OFBiz Invoice 投影，财务二阶段深化 |

#### 2.10 Repo A 文档与 Archify 同步清单
- `04-postgresql-ddl-draft.sql`：文件头版本注释 `:2`、`:16`、`:49`、`:998`、`:1814`、`:1834` 全部改 V4.5 / 42 表 / 41/41 / 11+18+12；`8.8` OEM 守卫列表更新为 29 表；触发器注释 `:1877` 保持 4。
- `02-phase1-mvp-domain-model.md:1,3,19`：标题/ER 章节/一致性声明改 V4.5（42 表 = `tenants` + 41 租户表、41/41 RLS）。
- `05-user-personas-and-domain-model-reflection.md:123,190,201,202`：新增 V4.5 条目 9（`GeoPoint` + `ProductMaint` + `FixedAssetGeoPoint` + `CommunicationEvent`），改写条目 8 为 41/41 与 29+9+3 写权限。
- `GLOSSARY.md:33`：更新为 `Read/Write-Split 3-Tier RLS (41 Tables)`，Tier A 11 / Tier B 18 / Tier C 12，写权限 29+9+3。
- `README.md:10,13,37,42,44`：新增本规划 `29-...md` 索引行，更新 V4.5 / 42 表 / 41/41。
- `archify/fieldtwin-domain-model.erd.json`：新增 `geo_point`、`product_maint` 节点与关系；`meta.views[2].note` 长度须 ≤140 字符（V4.5 实际编译约束），各实体 `width` 须满足属性文本容量（当前 col1=265、col2=335 为已验证基线），视图注释句子 ≤50 阅读单位。
- `archify/candidate.archify.md:10,13,23,86,143`：V4.5 标签与 `@source r25plan`，重新编译 `archify/fieldtwin-big-picture.html`，硬门禁 `status=pass, quality=showcase, 0 warning/0 error`。

---

### Wave 2 — Repo B：`/Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/`

#### 2.11 P12 备件库存口径统一
- `src/data/mockData.ts:170`：`partsStockCurrentCad: 82_400` → `84_200`（与 `src/pages/RoleWorkspaces.tsx:1593` `partsStockTotalCad = partsStockItems.reduce(...)` 的 `84_200` 精确一致；`partsStockRequiredCad: 75_000` 保持 `:169`）。
- 联动效果：`RoleWorkspaces.tsx:1544` `partsRatioPct` 从 `109.9%` → `112.3%`，`:1545` `partsBufferCad` 从 `+7,400` → `+9,200`，`:1620` 显示 `$84,200 CAD / $75,000 CAD`，`:1657` 汇总 `$84,200 CAD`，三者一致。
- `src/pages/RebatesQuotaPage.tsx:279`：`formatCadCompact(84_200)` → `$84K CAD`（若需精确 `$84.2K CAD`，在 `formatCadCompact` 对 `>=1_000` 保留 1 位小数仅在千位非整时，或于本处格式化为 `$84.2K CAD`）；`:165` 硬编码 `'$0+'` → `'$0 CAD+'`，与 `$750K CAD+` 等其它档位一致。

#### 2.12 双语缺口修复
- `src/pages/RoleWorkspaces.tsx:530`：`"4 Active Products"` → `{isZh ? '4 个在册 Product' : '4 Active Products'}`。
- `src/pages/RoleWorkspaces.tsx:664`：`"12 / 12 Groups"` → `{isZh ? '12 / 12 组' : '12 / 12 Groups'}`。
- `src/components/warranty/AdjudicationVerdictPanel.tsx:29-95` `CHECKLIST_ZH` 与 `src/data/mockData.ts` EN checklist（`:574-596,660-682,734-744,796-818,+heater_l0`）双端对齐 V4.5 OFBiz 实体引用：保留已存在的 `ProductContent → DataResource (PG BYTEA)`（`mockData.ts:590`、`AdjudicationVerdictPanel.tsx:88`），在 `starter:CHK-04` / `heater_l0:CHK-01` 增补 `FixedAssetMaint` / `ProductMaint` 引用，在 `lighttower_3d:CHK-01` 增补 `GeoPoint` 井场坐标引用；EN 与 ZH 始终保持 16 项一一对应。

#### 2.13 移动端离线同步与单位修复
- `mobile-app/src/App.tsx:52-53`：将 `isOnline: boolean` + `wifiOnly: boolean` 升级为 `networkMode: 'offline' | 'lte' | 'wifi'`（默认 `'offline'`，保留离线优先演示基线），`wifiOnly` 派生为 `networkMode === 'wifi'`，新增三段式网络切换控件替换 `:898-915` 的 `role="switch"`（保持 48px 手套触控热区与 `aria-pressed`）。
- `mobile-app/src/App.tsx:193-210` `handleSyncAll`：
  - `networkMode === 'offline'` → 保持本地队列并 toast（保留原行为）；
  - `networkMode === 'lte' && wifiOnly` → 暂停同步并 toast “Wi-Fi Only is enabled — paused over LTE”；
  - `networkMode === 'wifi'` → 真正排空队列（`status !== 'conflict'` 全部置 `'synced'`，`pendingCount` 归零，`pendingSizeMb` 归零），toast “Synced all non-conflict drafts over Wi-Fi”；冲突项仍由 `handleResolveConflict`（`:225-235`）处理。
- 联动 `:179` 新建草稿 `status: isOnline ? 'ready' : 'waiting'` → `networkMode === 'offline' ? 'waiting' : 'ready'`；`:227` 冲突解决按同样口径；`:255,261,265,280,898,901` 全部改用 `networkMode` 派生布尔。
- `mobile-app/src/data/mobileData.ts:510`：`'PG_BYTEA · 1.37 MB'` → `'PG_BYTEA · 1.37 MiB'`（1,438,556 B = 1.37 MiB）。

#### 2.14 UI 与 Repo B 文档同步 V4.5
- `src/pages/RoleWorkspaces.tsx:1280,1281,1895`（P9/OPS）：`38 / 38` → `41 / 41`，`V4.4 ALIGNED` → `V4.5 ALIGNED`，描述列新增 `geo_points`、`product_maints`、`fixed_asset_geo_points`、`communication_events`，写权限描述更新 `29 OEM-only + 9 dealer/recipient + 3 field-appendable`，42 表。
- `src/pages/RoleWorkspaces.tsx`（EU `/role/end-user-qr`，`:1715-1775`）：维保时间线标题/行项目补 `ProductMaint` 250h/500h/1000h 模板上下文（`interval_quantity`、`interval_meter_type_id`、`repeat_count`），并在卡片头部新增 `GeoPoint` 井场 GPS 坐标 `54.41° N, 118.80° W`（`geo_points` 行 `Red Deer Pad #14`）。
- 文档精确落点：`AGENTS.md:7,46`、`docs/README.md:38`、`docs/项目概览.md:65,69`、`docs/文档索引.md:64,65,67`（新增 `29-...md` 索引行）、`.agents/skills/project-docs/SKILL.md:27,242`、`.agents/skills/project-docs/references/checklist.md:35`，全部由 V4.4 / 39 表 / 38/38 改为 V4.5 / 42 表 / 41/41，并说明 8 表 `row_version`、4 触发器保持不变。

---

## 3. 三轮考古校验评审记录（cleanPasses）

> 依据 `PLANNING-QUALITY.md` §4：`cleanPasses` 初始为 `0`；每轮从真实源码/DDL/文档取证；发现实质问题立即修订并重置为 `0`；连续三轮完整检查且零修改方可结束。仅记录评审元数据（不改变实施判断）的日志附写不触发重置。

### Pass A — 首次接手 coding agent 视角（2026-12-26，实质修订）
- **范围**：Wave 1/Wave 2 全部目标、文件路径、DDL 表数/RLS 分层算术、Wave 2 精确行号。
- **发现**：
  1. 用户清单列出 6 个非 tenant 前导索引，源码实查为 **8 个**（漏 `idx_fixed_asset_meters_time`:660、`idx_return_headers_claim`:860）→ 已扩充 §2.7 为全量 8 个并注明超出清单。
  2. R25 初版考古报告声称 EN checklist 缺失 `ProductContent → DataResource (PG BYTEA)`，实查 `src/data/mockData.ts:590` **已存在**；EN/ZH 均 16 项一一对应 → 已纠正 §1.2 与 §2.12，改为“双端共同补齐 V4.5 `FixedAssetMaint`/`GeoPoint` 引用”。
  3. `data_resources:188` 已有 `UNIQUE (data_resource_id, tenant_id)`，满足复合 FK 前置条件 → 已在 §2.5 明确无需新增唯一约束。
  4. `operational_notifications → communication_events` 为替换而非新增，才满足 `39 + 3 = 42` → 已在 §2.8 显式算术证明。
  5. `PLANNING-QUALITY.md` §5 要求规划已被索引，但本轮用户约束禁止修改其它文档 → 已在状态行声明 `draft` 且把索引动作放入 §2.10/§2.14 实施清单，避免实施时漏索引。
- **处理**：修订规划文档（上述 5 处）；`cleanPasses = 0`，继续检查。

### Pass B — 运行时合同 / DDL 工程师视角（2026-12-26，实质修订）
- **范围**：39 处源码/DDL 行号锚点逐行核验，表数/RLS 分层/写权限算术，OFBiz 实体路径与 FFV YAML 依据。
- **发现**：3 处行号锚点偏移（会导致实施定位错误）：`data_resources` 的 `UNIQUE (data_resource_id, tenant_id)` 实为 `:188` 非 `:187`；`fixed_asset_maints` 的 `product_maint_type_id` CHECK 值行实为 `:670-672` 非 `:669-671`；`RoleWorkspaces.tsx` `V4.4 ALIGNED` 实为 `:1281` 非 `:1282`（`:1282` 为 DDL 注释行）。其余 36 处锚点、表数 `39+3=42`、RLS `11+18+12=41`、写权限 `29+9+3=41` 全部吻合。
- **处理**：修订上述 3 类行号锚点；`cleanPasses = 0`，重新进入三轮干净检查。

### Pass 1 — 运行时合同 / DDL 工程师视角
- **检查时间**：2026-12-26 22:16:39 CST
- **范围**：46 处源码/DDL/OFBiz/FFV 行号锚点逐行核验；`CREATE TABLE`/`FORCE RLS`/`row_version`/`CREATE TRIGGER`/非 `tenant_id` 前导索引计数；42=39+3、41=11+18+12、41=29+9+3 算术。
- **发现**：未发现实质问题（46/46 锚点吻合，39 表 / 8 行版本 / 4 触发器 / 8 个非 tenant 前导索引与规划一致）。
- **处理**：未修改规划文档。
- **cleanPasses**：`1`（继续检查）。

### Pass 2 — 浏览器验收 / QA·UX 工程师视角
- **检查时间**：2026-12-26 22:16:48 CST
- **范围**：`translations.ts` en/zh 键集合、CHECKLIST_ZH 16 项与 EN checklist 16 项配对、P12 5 行 `qoh × unitCostCad` 精确求和、移动端 `isOnline`/`wifiOnly` 全部 14 处引用、EU 视图井场标签、Repo B 6 处文档 V4.4 引用。
- **发现**：未发现实质问题（i18n 键差集为空；P12 合计精确 `84,200`；移动端全部网络状态引用均被 §2.13 覆盖；文档 V4.4 引用全部被 §2.14 覆盖）。
- **处理**：未修改规划文档。
- **cleanPasses**：`2`（继续检查）。

### Pass 3 — 全局一致性与无矛盾终检
- **检查时间**：2026-12-26 22:17:04 CST
- **范围**：全文 295 行 / 30,895 B 的 V4.5 计数、8 个索引名、4 张新增/替换表、Wave 1↔Wave 2 依赖、验收选择器、延后注册表与 §3 结构一致性。
- **发现**：未发现实质问题（所有 V4.5 不变量一致；§2.1 field-appendable 措辞的精确含义由 §2.8 算术明确，属非实质措辞；V4.4 仅在基线/迁移对照语境出现）。
- **处理**：未修改规划文档；仅在三轮零修改检查结束后附写本评审日志元数据（按 `PLANNING-QUALITY.md` §4.2 不触发计数器重置）。
- **cleanPasses**：`3`（满足终止条件）。

---

## 4. 非目标、实施顺序、验收与风险

### 4.1 非目标（Non-goals）
- 不引入真实 PostgreSQL 连接、RLS 运行时执行、外部 API、认证凭证或部署；本规划仍是本地原型与 SQL 草案。
- 不新增 Phase 2 表（§2.9 延后注册表），不改动 `5179`/`5181` 端口与现有 14 角色路由。
- 不改动 `4` 个不可变账本触发器与 `8` 表 `row_version` 乐观锁契约（`412 vs 409`）。

### 4.2 实施顺序与依赖
1. **Wave 1a**：`04-postgresql-ddl-draft.sql` 新增 `geo_points`、`product_maints`、`fixed_asset_geo_points`，改 `facilities`、`fixed_asset_maints`、`fixed_asset_meters`、`claim_contents`，替换 `operational_notifications` → `communication_events`，硬化 8 个索引。
2. **Wave 1b**：RLS 分层与写权限重算至 41/41（11+18+12；29+9+3），静态校验表数/RLS/触发器/括号平衡。
3. **Wave 1c**：同步 Repo A 文档（`02`, `05`, `GLOSSARY`, `README` 含本规划索引）与 Archify ERD/candidate，编译 Big Picture HTML。
4. **Wave 2a**：`mockData.ts:170` + `RebatesQuotaPage.tsx:165,279` + `RoleWorkspaces.tsx:530,664` + `AdjudicationVerdictPanel.tsx`/`mockData.ts` checklist 双语。
5. **Wave 2b**：`mobile-app/src/App.tsx` 三态网络与 `mobileData.ts:510` 单位。
6. **Wave 2c**：`RoleWorkspaces.tsx` P9/OPS/EU V4.5 同步 + Repo B 6 处文档同步（含 `docs/文档索引.md` 新增本规划索引）。
7. **Gate**：Archify 0 warning/0 error、双端 `npx tsc --noEmit && npx vite build`、Playwright 全路由/移动端 0 console/page/HTTP 错误、双仓 commit & push。

### 4.3 验收路径
- **DDL 静态**：`CREATE TABLE`=42、`FORCE ROW LEVEL SECURITY` 覆盖=41/41、Tier 11/18/12、写权限 29+9+3、`row_version`=8、`CREATE TRIGGER`=4、括号平衡 0；`8` 个索引全部 `tenant_id` 前导；`geo_points`/`product_maints`/`fixed_asset_geo_points`/`communication_events` 的 FK/UNIQUE/CHECK 与 §2.1-2.6 逐字一致。
- **Archify**：`finalize explainer ... --quality showcase --json` → `status=pass, diagnostics=[]`；HTML 含 `V4.5`、`geo_points`、`product_maints`、`fixed_asset_geo_points`、`communication_events`、`GeoPoint`、`ProductMaint`、`FixedAssetGeoPoint`。
- **构建**：桌面端与 `mobile-app` 各自 `npx tsc --noEmit && npx vite build` 0 error。
- **Playwright（临时 preview 5189 / 5181，绝不触碰 5179）**：
  - `/`、`/warranty?scenario=lighttower_3d` WebGL canvas=1；全路由 0 console.error / 0 pageerror / 0 HTTP≥400 / 0 `CAD CAD`。
  - `/role/it-admin` 与 `/role/platform-ops` 含 `41 / 41`；`/role/it-admin` 含 `V4.5 ALIGNED` 且不含 `V4.4 ALIGNED`；`/role/end-user-qr` 含 `PREVENTIVE_250H`、`PREVENTIVE_500H`、`PREVENTIVE_1000H`、`ProductMaint`、`54.41° N, 118.80° W`。
  - `/role/dealer-finance` 汇总 `$84,200 CAD` 且 P12 行合计等于汇总；`/rebates` 含 `$84.2K CAD`（或 `$84K CAD` 与 `$84,200 CAD` 口径同源）与 `$0 CAD+`；zh 下无 `4 Active Products` / `12 / 12 Groups`。
  - 移动端切 Offline/LTE/Wi-Fi：LTE + Wi-Fi Only 暂停且队列不减；Wi-Fi 排空非冲突队列（`pendingCount` 归零）；`1.37 MiB` 文案正确；0 商业定价泄露。

### 4.4 风险与回滚
- **风险 1**：`facilities` 删除内联经纬度后，旧前端若直接读 `facilities.latitude` 会失配 → Wave 2 EU 与 `geo_points` 同步发布，Playwright 校验坐标渲染。
- **风险 2**：`communication_events` 替换 `operational_notifications` 破坏旧 RLS 策略名 → Wave 1b 整段替换 `8.5d` 并重新计算 41/41，禁止双表并存。
- **风险 3**：移动端三态网络改动可能影响 `handleResolveConflict` 与离线演示基线 → 保持默认 `'offline'`，所有 toast 双语，保留 48px 热区与 `aria-pressed`。
- **回滚**：按 Wave 1/2 各自独立提交；DDL 草案与 UI 分别可单独回退，不跨仓混合提交。

### 4.5 待产品确认（少量）
1. P12 与 Rebates 千位显示是否统一为 `$84.2K CAD`（一位小数）还是全站 `$84K CAD`；本规划默认 `$84.2K CAD` 与 `$84,200 CAD` 同源。
2. `geo_points` 的 `geo_point_type_enum_id` 是否初期仅用 `OILFIELD_PAD` / `FACILITY` 两值；本规划不设硬 CHECK 以便 Phase 2 扩展。
