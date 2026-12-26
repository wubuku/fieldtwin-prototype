# FieldTwin 第十五轮架构演进规划（R15：统一 `Product` × 可选多对多 BOM × 无 3D/无 BOM 全链路降级）

> **规划日期**：2026-12-25  
> **实施状态**：**已落地完成（DDL、规则 Schema/样例、领域模型、词汇表、Archify 与桌面/移动端原型已同步更新并验证）**  
> **核心目标**：借鉴 FFVT（承袭 Apache OFBiz / Len Silverston 通用数据模型）的 `Product` + `ProductAssoc` 建模范式，彻底解除 FieldTwin 对 3D 模型与 BOM 的强耦合，确保「一款产品既没有 3D、甚至连 BOM 和 SRT 都没有时，依然能够 100% 跑通经销、在保、报修、核赔与财务结算全流程」。

---

## 一、第一性原理反思：为什么必须推翻「整机表 vs 零件表」？

走查现有 V2 设计（`04-postgresql-ddl-draft.sql`、`03-rule-engine-agreement-schema.json`、桌面端 `5179` 与移动端 `5181`）后，发现三处结构性耦合：

1. **概念割裂与反模式分类**：
   - 现有 DDL 将 `equipment_models`（整机）和 `part_catalogs`（零件，且强外键 `model_id NOT NULL`）拆成两张孤立表。
   - **根本谬误**：「成品 / 总成 / 零件 / 部件」不是产品的固有属性，而是它在特定供应链或装配关系中的**相对位置**——同一台 `Kubota V3800` 柴油机，在 Kubota 处是成品，在主机厂处是采购件兼发电机 BOM 组件，在售后渠道又可作为独立备件售卖与报修。
   - 强绑 `model_id` 还会导致通用件（如 `ST-4420-12V` 启动马达、滤芯）在多机型下被迫重复建档，且无法直接对“没有 BOM 树”的独立产品发起规范化报修。
2. **规则引擎缺少「无 BOM / 无 SRT」显式兜底语义**：
   - `03-rule-engine-agreement-schema.json` 默认假设每条理赔行都能查到 `part_catalogs` 与 `standard_repair_times`；未定义当 `product_id` 未命中 BOM/目录或无 SRT 基线时的确定性路由策略，容易导致执行报错或静默放行欺诈风险。
3. **前端 UI 事实强绑 3D 剖面与固定热点**：
   - 桌面端首页（`HeroDigitalTwin`）、理赔工作台（`FieldEvidencePanel`）与移动端（`mobile-app` 的 `3D Twin` Tab）默认假设每台设备都有 3D 剖面图与 `pinX/pinY` 坐标，缺乏无 3D / 无 BOM 时的自动降级交互。

---

## 二、核心演进原则（L0 → L3 渐进增强模型）

把 **BOM** 和 **3D 数字孪生** 从「系统运行的必要前提」降级为「按需叠加的增强能力」：

| 数字化成熟度 | 数据完备度 | 业务流程可运行性 | 确定性规则引擎行为 |
| :--- | :--- | :--- | :--- |
| **L0（零配置冷启动）** | 仅 `Product` + 序列号 `EquipmentAsset`（**无 BOM、无 SRT、无 3D**） | **100% 跑通全链路**（签约、返利、配额、双维在保、直接报修该 `Product` 或自由录入配件/工时、核赔、贷项单） | 自动核验：双维在保时钟、库存宽限期、500h 保养、协议人工费率、出车费封顶、RMA 金额门槛；对无 BOM/无 SRT 行按 `fallback_policy` 路由 `PENDING_HUMAN_REVIEW` |
| **L1（目录化）** | 独立 `Product` 目录 + 分类标签 + 部分 SRT（尚无父子 BOM 树） | 100% 跑通，支持按料号检索配件 | 额外自动命中：易损件黑名单自动拒赔、标准零件净价、Tier-1 Component OEM 穿透路由 |
| **L2（多对多 BOM）** | 维护 `product_assocs`（`PRODUCT_COMPONENT` / 替代 / 迭代） | 100% 跑通，按机型自动过滤合法配件并防错选 | 额外自动命中：按生效日期匹配批次组件（替代硬编码 `model_revision`）、全自动 SRT 工时截断与大件穿透追偿 |
| **L3（3D 数字孪生）** | 在 `Product` 与 `product_assocs` 边上挂载可选 3D 资源与 `mesh_node_id` | 100% 跑通，交互效率最大化 | 与 L2 完全一致（规则引擎对 3D 零感知） |

---

## 三、数据库领域模型改造方案（严格控制 Phase 1 MVP 复杂度）

借鉴 FFVT 的 `Product`、`ProductAssoc`、`ProductCategory`、`SupplierProduct` 架构，但按 **「核心关系一步到位、外围扩展轻量化」** 原则取舍，防止 Phase 1 演变成重型 ERP：

### 3.1 合并与重构的表（Phase 1 必改，净增 0 张表：严格保持 21 / 21 张租户表）

| 变更动作 | 旧表（V2） | 新表（V3 / R15） | 核心字段与设计要点 |
| :--- | :--- | :--- | :--- |
| **合并替代** | `equipment_models` + `part_catalogs` | **`products`** | 统一承载所有整机、总成、零件、耗材与维修服务。**不设「成品/零件」静态枚举**；`product_type` 仅区分物理/服务本质形态（`GOOD` \| `SERVICE`，对齐 FFVT `ProductType.isPhysical`）。核心列：`product_id`、`tenant_id`、`product_code`（唯一 SKU/型号/料号）、`product_name`、`product_type`、`is_serialized`、`category_tags TEXT[]`（如 `WHOLEGOODS`、`WEAR_AND_TEAR`、`ELECTRICAL`）、`default_template_id`（可空）、`pass_through_oem_name`（可空）、`standard_unit_cost`（可空）、`media_assets_json`（可选 2D 图/图纸/3D glTF URL）。 |
| **新增核心关联** | 无（原强绑 `part_catalogs.model_id`） | **`product_assocs`** | 承袭 FFVT `ProductAssoc` 多对多时态有向边：`assoc_id`、`tenant_id`、`product_id`（源/父产品）、`product_id_to`（目标/子产品）、`assoc_type`（`PRODUCT_COMPONENT` \| `ENGINEER_COMPONENT` \| `MANUF_COMPONENT` \| `PRODUCT_SUBSTITUTE` \| `PRODUCT_OBSOLESCENCE` \| `PRODUCT_ACCESSORY` \| `PRODUCT_REPAIR_SRV`）、`from_date`、`thru_date`、`quantity`、`sequence_num`、`mesh_node_id`（**可选 3D 热点绑定放在 BOM 边上**，因为同一通用件在不同机型上的 3D 节点不同）、`instruction`。约束：`product_id <> product_id_to`、`thru_date IS NULL OR thru_date >= from_date`、复合唯一 `(tenant_id, product_id, product_id_to, assoc_type, from_date)`，应用层校验无环 DAG。 |
| **松绑改造** | `standard_repair_times`（强绑 `model_id`） | **`standard_repair_times`** | 将 `model_id NOT NULL` + `part_id` 改为 `product_id NOT NULL REFERENCES products(product_id)`（任何产品均可独立挂接 SRT）+ 可选 `context_parent_product_id REFERENCES products(product_id)`（仅当同一组件装在不同机型上标准工时不同时填写）；移除强制 `mesh_node_id`。无 SRT 记录的产品完全合法。 |
| **外键对齐** | `equipment_assets.model_id` | **`equipment_assets.product_id`** | 指向任意 `products(product_id)`（无论该产品有无 BOM/3D）；`model_revision` 语义弱化为可选 `build_revision`（或按 `manufactured_at` 自动匹配 `product_assocs` 的 `[from_date, thru_date]` 时态切片）。 |
| **行项目增强** | `claim_line_items.part_id` | **`claim_line_items.product_id`**（可空）+ 2 列 | `product_id` 可指向 BOM 子产品、直接指向被报修资产本身的 `product_id`（无 BOM 整机/单品报修），或为 `NULL`（未建档自由录入）；新增 `claimed_part_number VARCHAR(128)`（手工/OCR 料号文本）与 `catalog_match_status VARCHAR(24)`（`BOM_MATCHED` \| `CATALOG_MATCHED` \| `WHOLE_UNIT` \| `UNCATALOGED`）。 |

### 3.2 刻意保留轻量化、留待 Phase 2 的表（控住 MVP 复杂度）

| FFVT 完整模式 | Phase 1 轻量化实现 | 何时演进至 Phase 2 |
| :--- | :--- | :--- |
| `ProductCategory` + `ProductCategoryMember` + `ProductCategoryType`（3 表） | `products.category_tags TEXT[]` + GIN 索引（承载 `WHOLEGOODS`、`WEAR_AND_TEAR`、`FILTERS` 等多维分类） | 当多级树状品类报表或带生效期的动态分类促销成为刚需时 |
| `SupplierProduct`（多供应商 × 多币种 × 阶梯价） | `products.pass_through_oem_name` + `standard_unit_cost`（单主力穿透原厂与标准净价） | 当同一组件存在多供应商比价或对接 Kubota/Perkins EDI 自动核价时 |
| `GoodIdentification`（SKU/MPN/GTIN/HS Code 独立子表） | `products.product_code` + 可选 `alt_identifiers_json` | 当需要多标准条码（UPC/EAN/GTIN）跨境报关与仓储扫码时 |

### 3.3 PostgreSQL RLS 零退化保障

- 合并 `equipment_models` + `part_catalogs`（-2）为 `products`（+1），同时新增 `product_assocs`（+1），**全库租户表总数净增 0，严格保持 21 / 21 张不变**（Tier C 共享目录表保持 4 张：`warranty_policy_templates`、`products`、`product_assocs`、`standard_repair_times`）。
- 读写分离 `FORCE RLS` 分布保持极简稳定：**读隔离 8 Tier A + 9 Tier B + 4 Tier C = 21 表；写权限 17 OEM 独占写 + 3 维修商可写 + 1 现场追加 = 21 表；严格无环 DAG。**

---

## 四、规则引擎 Schema（`03-rule-engine-agreement-schema.json`）扩展设计

在 `warranty_policy` 下新增显式的 **`fallback_policy`** 配置块，让确定性引擎在 L0–L3 任何数据完备度下都有清晰、可审计的裁决路径：

```json
"fallback_policy": {
  "allow_whole_unit_claim": true,
  "unlisted_part_action": "ROUTE_TO_HUMAN_REVIEW",
  "missing_srt_action": "ROUTE_TO_HUMAN_REVIEW",
  "default_labor_cap_hours": 2.0,
  "ai_advisory_wear_check": true
}
```

- **L0 无 BOM / 无 SRT 时仍 100% 自动执行**：双维在保时钟（月数 + 小时数）、库存宽限期、500h 保养记录校验、协议人工费率（`approved_labor_rate`）、出车费封顶（`travel_fee_cap`）、RMA 金额门槛（`rma_required_above_part_cost`）。
- **命中 Fallback 时的确定性行为**：
  - `catalog_match_status = 'UNCATALOGED'` 或 `'WHOLE_UNIT'`：不报错、不静默自动放行；按 `unlisted_part_action` 标记 `PENDING_HUMAN_REVIEW`（若开启 `ai_advisory_wear_check`，AI 仅附加“疑似易损件/非原厂件”提示标签供 P1 参考）。
  - 缺少 SRT 基线：按 `missing_srt_action` 路由人工复核，或按 `default_labor_cap_hours`（如 `2.0h`）做兜底封顶后超额转人工。
  - 所有 Fallback 命中均写入 `rule_evaluation_logs`，保持完整财务可审计性。

---

## 五、前端 UI（桌面端 `5179` + 移动端 `5181`）无 3D / 无 BOM 降级交互设计

前端彻底消除“每台设备必有 3D 剖面”的隐性假设，按当前资产对应 `Product` 的实际数据能力自动渲染对应视图：

### 5.1 四级自动降级交互矩阵

| 产品数据状态 | 桌面端理赔工作台（`FieldEvidencePanel`） | 移动端现场采集（`mobile-app`） | 核赔裁决面板（`AdjudicationVerdictPanel`） |
| :--- | :--- | :--- | :--- |
| **L3：有 3D + 有 BOM**（例：`G100-T4F`） | 保持现有 3D 剖面热点交互视图 | `Capture` + `3D Twin` 热点选件 | 自动带出零件净价、SRT 截断与极寒覆写 |
| **L2：无 3D + 有 BOM**（例：`LT20-LED`） | 自动切换为「2D 设备档案卡片 + 可检索 BOM 配件清单（含 SRT/易损件徽标）」，不渲染空白 3D 画布 | 隐藏/弱化 `3D Twin` 热点图，点击选件直接打开「分组 BOM 列表选件」 | 确定性规则体验与 L3 完全一致 |
| **L0：无 3D + 无 BOM**（例：`LH-750K`） | 自动切换为「单品/整机报修头 + 自由录入/发票 OCR 行项目视图」，显式展示 `WHOLE_UNIT` / `UNCATALOGED` 状态徽标 | 采集页直接提供「整机故障 / 手填或拍发票识别配件与工时」表单，无需跳转 3D Tab | 自动展示通过的双维在保与费率校验，对无 SRT/未编目行高亮「按 `fallback_policy` 路由 P1 人工核定」，并支持核定后一键「建议 P4 沉淀进 BOM」 |

### 5.2 「边理赔、边沉淀 BOM」产品飞轮（Claim-Driven BOM Enrichment）

- 当 P1 核赔员手工审核通过一笔 `UNCATALOGED` 配件理赔后，在结案确认区提供轻量非阻断勾选：**「向 P4 工程管理员推送该料号与实测工时，沉淀为该机型 `ProductAssoc` / SRT 候选」**。
- 业务价值：客户上线第 1 天无需停工整理半年 BOM，直接用 L0 跑通真实理赔，3 个月内高频故障件的 BOM 与 SRT 自然沉淀成型。

---

## 六、如确认落地，R15 变更文件清单预览

1. **`dddml-dotnet-tools`（模型、规则与文档）**：
   - `04-postgresql-ddl-draft.sql`（合并 `equipment_models` + `part_catalogs` → `products`，新增 `product_assocs`，松绑 `standard_repair_times` / `equipment_assets` / `claim_line_items`，保持 21/21 读写分离 `FORCE RLS`）
   - `03-rule-engine-agreement-schema.json` & `03-sample-agreement-rule.json`（补全 `warranty_policy.fallback_policy`）
   - `02-phase1-mvp-domain-model.md`、`GLOSSARY.md`、`README.md`（同步统一 `Product` 与 `ProductAssoc` 术语，废弃「整机表/零件表」割裂表述）
   - `archify/fieldtwin-domain-model.erd.json` & `archify/candidate.archify.md` → 重新编译 `archify/fieldtwin-big-picture.html`（`--quality showcase`）
2. **`fieldtwin-prototype`（桌面端 + 移动端降级演示）**：
   - 在理赔工作台新增第 4 个对照场景（或基于 `LH-750K` 的 **L0 无 3D / 无 BOM 单品报修场景**），让桌面端与移动端均可实时切换体验「L3（3D+BOM）vs L2（无 3D 有 BOM）vs L0（无 3D 无 BOM 直接报修 Product）」。
