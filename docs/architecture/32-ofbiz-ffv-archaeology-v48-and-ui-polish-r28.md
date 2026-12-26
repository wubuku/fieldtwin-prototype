# FieldTwin R28 深度考古与改进规划（V4.8 · Apache OFBiz × FFV 规范收口、RLS 契约修复与桌面端 Swiss UI 精修）

> **规划版本**：R28（对应领域模型版本 **V4.8**，仓库单仓自包含基线：`fieldtwin-prototype@main`）
> **规划方法**：参照 `PLANNING.md` 与 `.agents/skills/project-docs/SKILL.md`——先对 `~/Documents/apache/ofbiz-framework`、`~/Documents/apache/ofbiz-plugins`、`/Users/yangjiefeng/Documents/wubuku/FreshFruitAndVegetableTraceability`（FFV）以及本仓 `docs/` + `src/` 做全量实证考古，形成冷读者自包含的问题清单与解决蓝图并立即落盘；完成连续 **3 轮零修改审校（`cleanPasses === 3`）** 后按波次实施并及时落档。
> **本轮范围边界（全量闭环收口）**：
> - **包含**：`docs/architecture/` 领域模型、DDL、规则样例、术语表与 **Archify 全景页（`archify/candidate.archify.md`、`fieldtwin-domain-model.erd.json`、`fieldtwin-big-picture.html`）**；仓库级导航与索引文档（`AGENTS.md`、`docs/`、`.agents/skills/project-docs/`）；**桌面端 Web 原型（`src/`）与移动端离线原型（`mobile-app/`）** 全量同步与双端 Playwright 真实浏览器验收。

---

## 1. 背景、核心反思与成功判据

### 1.1 资深架构师与产品经理视角的根本追问：「当前设计真的解决问题了吗？」

围绕「**凡 Apache OFBiz 已有的成熟模型绝不重复造轮子**」与「**Industrial Swiss Edition 桌面端臻于生产级专业度**」两条主线，回溯审视现有 V4.7 设计与桌面端实现，识别出 4 个尚未真正闭环的核心问题：

1. **数据库多租户 RLS 会话契约断裂（阻断级生产隐患）**：
   - `04-postgresql-ddl-draft.sql` 前 44 张租户表统一使用网关注入的 `app.tenant_id` 与 `NULLIF(current_setting('app.dealer_id', true), '')::uuid`（空串表示 OEM / 平台提权会话）。
   - 但 V4.7 新增的 5 张表（`contact_mechs`、`party_contact_mechs`、`facility_locations`、`product_facilities`、`return_statuses`，L2248–2354）误用了不存在的 `app.current_tenant_id`、`app.current_party_class`、`app.current_party_id`，且对 `current_setting(..., true)::uuid` 未包裹 `NULLIF(..., '')`——在真实 PostgreSQL 会话中一旦 GUC 为空字符串将直接抛出 `ERROR: invalid input syntax for type uuid: ""`；同时 `contact_mechs` 未放行经销商可见仓库（如原厂 RMA 退件中心 `FAC-OEM-RMA-EDM`）的收货地址查询，导致经销商无法打印 RMA 退货面单。
2. **配件定价、一级供应商追偿、备件领用与索赔状态审计仍存在「半自造/扁平化」缺口**：
   - **定价缺口**：`products` 仅有一个无币种、无生效期、无价格类型区分的 `standard_unit_cost NUMERIC(14,4)`，既无法在质保裁决时按 `failure_date` 确定性回溯经销商净价（`DEALER_NET`）与质保赔付价（`WARRANTY_REIMB`），也无法在 RLS 层把原厂内部制造标准成本（`DEFAULT_COST`）对经销商物理隔离。OFBiz 已有久经考验的 **`ProductPrice`**。
   - **供应商缺口**：`products` 仅靠单一外键 `pass_through_oem_party_id` 指向一级配套商（Kubota / Kohler / ComAp / Leroy-Somer），无法表达跨年度供应商切换、供应商物料号（`supplier_product_id`）、采购提前期（`standard_lead_time_days`）、最小起订量与原厂追偿基线价（`last_price`）。OFBiz × FFV 已有标准 **`SupplierProduct`**。
   - **场地多用途联系机制缺口**：`facilities` 仅有单列 `primary_contact_mech_id`，无法像 `PartyContactMech` 那样为一个油田井场或经销商大院同时绑定收货码头、RMA 退件仓口、24×7 值班调度电话与分机/电台频道（`extension`）。OFBiz × FFV 已有标准 **`FacilityContactMech`**。
   - **维保领料与库存流水断链**：`fixed_asset_maints`（现场维保/抢修）与 `inventory_items` / `inventory_item_details`（经销商备件库存及流水）之间缺少标准发料单据桥接表。OFBiz `assetmaint` 插件与 FFV 均通过 **`ItemIssuance`**（并在 `InventoryItemDetail` 上挂接 `item_issuance_id`）实现「备件出库 → 维保工单 → 质保索赔」可追溯闭环。
   - **索赔主单状态变迁缺不可变流水**：V4.7 已为退件补齐 `return_statuses`，但核心裁决聚合 `warranty_claims`（对应 OFBiz `CustRequest`）仍只有当前 `status_id`，缺少 OFBiz 标准 **`CustRequestStatus`** 只追加审计表来固化 `DRAFT → SUBMITTED → AI_PRE_SCREENING → RULE_EVALUATED → ... → SETTLED` 的每一次状态跃迁。
3. **规则引擎样例与 Schema 契约失配 + 架构文档口径漂移**：
   - `03-sample-agreement-rule.json:119` 中 ComAp 的 `component_group` 写为 `"CONTROLLER"`，违反 `03-rule-engine-agreement-schema.json:274` 枚举值 `"CONTROLLER_ECU"`，导致样例无法通过自身 JSON Schema 校验。
   - `04-postgresql-ddl-draft.sql` 头部仍写 `V4.6 (R26)` / `41/41` / `5 Ledger Tables`；`02-phase1-mvp-domain-model.md`、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md` 仍残留 `OperationalNotification`、错误的表数算式以及尚未落文档的 `product-twin-poc` `.zip` 资产包 → OFBiz 标准表映射契约。
4. **桌面端 Web UI（`src/`）距离「臻于完美」的设计系统违例与细节瑕疵**：
   - 存在 `DESIGN.md` 明令禁止的 `violet-*` / `sky-*` / `emerald-*` 霓虹色徽章及纯黑/冷蓝遮罩（`bg-black/80`、`bg-[#121720]`）。
   - P12 备件库存卡片将 110 字符的元数据串塞入 `font-display text-3xl` 大号金额 `<p>` 标签内部，导致折行失真。
   - 返利页 `Rule JSON` 抽屉展示 `Kohler (24m/2000h)` 与 `03-sample-agreement-rule.json`（`36m/3000h`）自相矛盾；P11 角色切换器写 `Calgary Core Return Dock`，页面正文却写 `Edmonton RMA Inspection Center`。
   - 中文（`zh`）模式下首页 3D 顶栏、返利阶梯与台账明细、P4 BOM 零件表、P8 追偿零件描述、P11 退件描述等多处仍残留英文硬编码。

### 1.2 成功判据（Success Criteria）

1. **DDL 零自造轮子与零契约裂痕**：`04-postgresql-ddl-draft.sql` 升级至 **V4.8（55 张表 = `tenants` + 54 张租户表）**；**54/54** 张租户表全部启用 `FORCE ROW LEVEL SECURITY` 且 100% 统一使用 `app.tenant_id` / `app.dealer_id` 会话 GUC，每张租户表显式具备 `SELECT` / `INSERT` / `UPDATE`（含 `WITH CHECK`）/ `DELETE` 四类策略（共 `216` 条策略，零 `FOR ALL`，零 `app.current_*`，严格无环 DAG）；**7** 张只追加不可变账本表触发器；全部显式 B-Tree 索引 100% 以 `tenant_id` 开头；单趟自顶向下 SQL 静态校验（及本机 PostgreSQL 语法/执行校验，如环境具备）零错误。
2. **JSON Schema 100% 校验通过**：`03-sample-agreement-rule.json` 对照 `03-rule-engine-agreement-schema.json` 校验 100% 通过。
3. **文档真相源零漂移**：`02`、`04`、`05`、`GLOSSARY.md`、`docs/architecture/README.md` 及仓库 `AGENTS.md`（≤120 行）、`docs/README.md`（≤100 行）、`docs/项目概览.md`、`docs/文档索引.md`、`docs/缺口清单.md`、`.agents/skills/project-docs/` 指标与链接 100% 同步对齐，且补齐 `product-twin-poc` `.zip` → OFBiz 映射章节。
4. **桌面端 Swiss UI 与双语打磨达标**：`npm run typecheck && npm run build` 零错误；独立端口 Playwright 真实浏览器巡检覆盖核心路由与角色工作台（中英文双语），WebGL 3D 画布就绪，P4/P11/P6/EU 零价格泄露，全仓中文文案零「车队」误译，`console.error` / `pageerror` / HTTP ≥400 全为 `0`。

---

## 2. 考古实证与问题清单

### 2.1 架构、OFBiz × FFV 领域模型与 DDL 问题清单

| 编号 | 考古真相源（OFBiz / FFV / 本仓实证） | 现状问题与风险 | V4.8 规范化方案（直接借鉴 OFBiz × FFV） |
| :--- | :--- | :--- | :--- |
| **A1** | `04-postgresql-ddl-draft.sql:1258-1261` vs `L2248-2354` & `L2380-2405`；`FFV/docs/多租户与鉴权口径.md` | V4.7 新增的 5 张表使用未定义的 `app.current_tenant_id` / `app.current_party_class` / `app.current_party_id`，未做 `NULLIF(..., '')` 即强转 `::uuid`；`contact_mechs` 未授权读取可见 `facilities`（如原厂 RMA 仓）关联地址；4 张 OEM 独占写表使用 `FOR ALL` 而未纳入 8.8 节统一写守卫；`rls_return_statuses_insert` 未限制经销商可写入的 `status_id`（可伪造不可变 `RETURN_COMPLETED` 记录），且 `rls_return_statuses_oem_update` 漏写 `WITH CHECK`。 | 全面重构 V4.7 5 张表的 RLS 为统一的 `app.tenant_id` + `NULLIF(current_setting('app.dealer_id', true), '')` 契约；移除 `FOR ALL`，将 `contact_mechs`、`party_contact_mechs`、`facility_locations`、`product_facilities` 并入 8.8 节 OEM 独占写数组；扩展 `rls_contact_mechs_select` 支持可见 `facilities`（`primary_contact_mech_id` 与 `facility_contact_mechs`）无环穿透；`rls_return_statuses_select` 直接继承 `return_headers` 可见性，`rls_return_statuses_insert` 严格限制经销商仅在自有 `CUSTOMER_RETURN` 处于 `RETURN_REQUESTED`/`RETURN_ACCEPTED` 时追加同名初始状态，并补齐 `UPDATE` 的 `WITH CHECK`。 |
| **A2** | `ofbiz-framework/.../product-entitymodel.xml:2506`（`ProductPrice`） | `products.standard_unit_cost` 单列无法表达多价格类型（目录价/经销商净价/质保赔付价/原厂标准成本）、区域渠道价格组（`productStoreGroupId`）、多币种（`CAD`/`USD`）与时间有效区间，且 `products` 为 Tier C 表，若直接放成本列易向经销商暴露原厂毛利。 | 在模块 4 新增 **`product_prices`**（完整对齐 OFBiz 6 元业务键：`product_id`、`product_price_type_id` [`LIST_PRICE` / `DEALER_NET` / `WARRANTY_REIMB` / `DEFAULT_COST` / `AVERAGE_COST`]、`product_price_purpose_id`、`currency_uom_id`、`product_store_group_id` [默认 `'_NA_'`]、`from_date`，含 `thru_date`、`price`、`tax_in_price`）；RLS 设为 **Tier B 作用域过滤读**（OEM 读全量；经销商仅可读 `LIST_PRICE` / `DEALER_NET` / `WARRANTY_REIMB`，数据库内核级屏蔽 `DEFAULT_COST` / `AVERAGE_COST`），OEM 独占写。保留 `products.standard_unit_cost` 可空兼容并标注由 `product_prices` 接管。 |
| **A3** | `ofbiz-framework/.../product-entitymodel.xml:4832`（`SupplierProduct`）× `FFV/dddml/SupplierProduct.yaml` | `products.pass_through_oem_party_id` 无法记录一级配套原厂（Kubota / Kohler / ComAp / Nidec）的供货有效期、供应商零件号（`supplier_product_id`）、主备优先级（`10_MAIN_SUPPL`）、提前期、MOQ 及原厂采购/追偿单价（`last_price`）。 | 在模块 4 新增 **`supplier_products`**，采用 OFBiz 标准 5 元业务唯一键 `UNIQUE (tenant_id, product_id, party_id, currency_uom_id, minimum_order_quantity, available_from_date)`，复合外键关联 `products`、`parties`、`agreements`；RLS 设为 **Tier B**（OEM 全量可读；普通经销商仅在 `party_id = app.dealer_id` 时可见，严防原厂上游采购底价外泄），OEM 独占写。 |
| **A4** | `ofbiz-framework/.../product-entitymodel.xml:1158-1208`（`FacilityContactMech` + `FacilityContactMechPurpose`）× `FFV/dddml/FacilityContactMech.yaml` | `facilities` 仅有单列 `primary_contact_mech_id`，无法为一个井场、RMA 检验中心或经销商仓库绑定多用途带时效联系方式及电台/分机号（`extension`）。 | 在模块 4 新增 **`facility_contact_mechs`**（支持 `SHIPPING_LOCATION` / `RMA_RETURN_DOCK` / `BILLING_LOCATION` / `PRIMARY_PHONE` / `DISPATCH_24X7_PHONE` / `PRIMARY_EMAIL` + `extension` + `from_date`/`thru_date`）；RLS 设为 **Tier B**（继承 `facilities` 可见性），OEM 独占写。 |
| **A5** | `ofbiz-framework/.../shipment-entitymodel.xml:44`（`ItemIssuance`）× `ofbiz-plugins/assetmaint/entitydef/entitymodel.xml:95` × `FFV/dddml/ItemIssuance.yaml` & `InventoryItem.yaml:138` | 现场维保/抢修（`fixed_asset_maints`）消耗经销商库存（`inventory_items`）时缺少 OFBiz `assetmaint` 标准领料单据表，`inventory_item_details` 也缺少 `item_issuance_id` 关联。 | 在模块 4 `fixed_asset_maints` 之后新增 **`item_issuances`**（关联 `inventory_items`、`fixed_assets`、可选 `(fixed_asset_id, maint_hist_seq_id) -> fixed_asset_maints`，含 `issued_date_time`、`issued_by_user_login_id`、`quantity`、`cancel_quantity`），并将 `inventory_item_details` 移至其后补齐 `item_issuance_id` 与 `(fixed_asset_id, maint_hist_seq_id)` 复合外键；`item_issuances` 设为 Tier B 读 + 经销商自有库存受控 `INSERT`/`UPDATE`（`DELETE` OEM-only）。 |
| **A6** | `ofbiz-framework/.../order-entitymodel.xml:2032`（`CustRequestStatus`） | `warranty_claims`（OFBiz `CustRequest`）缺少与 `return_statuses` 对称的不可变状态变迁审计流水。 | 在模块 5 新增 **`cust_request_statuses`**（关联 `warranty_claims` 及可选 `claim_line_items`，含 `status_id`、`status_date`、`change_by_user_login_id`、`reason_code`、`notes`），挂载 `prevent_ledger_mutation()`（**第 7 张只追加不可变账本表**）；Tier B 读 + 维修经销商仅在父单与新行状态均为 `DRAFT`/`SUBMITTED` 时受控 `INSERT`（严防伪造已审批状态，`UPDATE`/`DELETE` OEM-only 且由触发器阻断）。 |
| **A7** | `03-sample-agreement-rule.json:119` vs `03-rule-engine-agreement-schema.json:274-283` | `"component_group": "CONTROLLER"` 不在 Schema 枚举 `["DIESEL_ENGINE", "ALTERNATOR", "AIR_END", "HYDRAULIC_PUMP", "AXLE_BRAKE", "CONTROLLER_ECU", "HEATER_BURNER", "OTHER_TIER1_COMPONENT"]` 中。 | 修正 `03-sample-agreement-rule.json:119` 为 `"CONTROLLER_ECU"`，编写校验脚本做完整 JSON Schema 验证。 |
| **A8** | `02-phase1-mvp-domain-model.md`、`04-postgresql-ddl-draft.sql` 注释、`05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`docs/architecture/README.md:19`、`docs/drafts/product-twin-poc/README.md` | `04` 头部/分节注释停留在 V4.6；`02`/`05`/`GLOSSARY` 残留 `OperationalNotification`、错误表数算式及过期的「Phase 2 延后」清单；`docs/architecture/README.md:19` 摘要含违规词「租赁车队启保」且缺 R26/R27 条目；缺少 `product-twin-poc` `.zip` 契约到 OFBiz `Product` / `ProductAssoc` / `ProductContent` / `DataResource` 的正式映射说明。 | 全面校准架构文档族至 **V4.8（55 表 / 54 FORCE RLS / 7 不可变触发器）**；在 `02-phase1-mvp-domain-model.md` 补齐 V4.7–V4.8 实体、Mermaid ER 图以及 **`product-twin-poc` `.zip` 孪生包 → OFBiz 标准表映射章节**；清理 `05`、`GLOSSARY.md` 与 `docs/architecture/README.md` 中的历史残留与「车队」表述。 |

### 2.2 桌面端 Web UI（`src/`）产品与设计系统打磨清单

| 编号 | 文件与行号 | 现状缺陷（产品体验 / `DESIGN.md` 规范 / RBAC） | R28 精细化打磨方案 |
| :--- | :--- | :--- | :--- |
| **U1** | `src/data/personas.ts:74-75, 198-199, 252-253`；`src/pages/RoleWorkspaces.tsx:755-756` | `personas.ts` 使用了 `DESIGN.md` §2/§7 禁用的 `bg-violet-500`、`text-violet-400`、`bg-sky-500`、`text-sky-400`、`bg-emerald-500`；P4 3D 全屏弹窗使用了纯黑 `bg-black/80` 与冷海军蓝 `bg-[#121720]`。 | 统一替换为 Industrial Swiss 校准色板（`bg-amber-signal` / `text-amber-400`、`bg-moss` / `text-emerald-300` 改为 `bg-moss` / `text-[#6EE7B7]` 或暖灰琥珀石色语义组合：石板暖灰 `bg-zinc-400`/`text-zinc-300`、琥珀 `bg-amber-signal`/`text-amber-400`、苔绿 `bg-moss`），完全消除 `violet-*` / `sky-*`；P4 全屏遮罩与容器改为 `bg-rail/85` 与 `bg-rail`（`#141416`）。 |
| **U2** | `src/pages/RoleWorkspaces.tsx:1589-1603`（P12 经销商财务与备件库存） | 110 字符元数据文本直接嵌在 `font-display text-3xl` KPI 金额 `<p>` 内，造成巨幅行高折行；`CMP-CTRL-IG200`（`ATP 6 <= Min 6`，库龄 `134d`）缺少醒目的安全库存临界标识与 V4.8 `ItemIssuance` / `ProductPrice (DEALER_NET)` 台账口径标签。 | 将底部合规与联系元数据从 `text-3xl` 段落剥离，在进度条下方渲染紧凑的 `JetBrains Mono` 结构化徽章条（`inventory_item_details` + `item_issuances` · `CRA BN` · `AP` · `24×7 Dispatch`）；在库存表中为 `ATP <= minStock` 行标注琥珀色 `AT MIN / REORDER` 徽章，并标注 `DEALER_NET` 计价基准。 |
| **U3** | `src/pages/RebatesQuotaPage.tsx:317-323`；`src/data/personas.ts:289-290` vs `src/pages/RoleWorkspaces.tsx:1420,1434` | `RebatesQuotaPage` Rule JSON 预览将 Kohler 写成 `24m/2000h`、ComAp 写成 `24m`（与 `03-sample-agreement-rule.json` 的 `Kohler 36m/3000h`、`ComAp 24m/2000h` 冲突）；P11 角色切换器写 `Calgary Core Return Dock`，工作台正文却是 `FAC-OEM-RMA-EDM · Edmonton RMA Inspection Center`。 | 校准 `RebatesQuotaPage.tsx` Rule JSON 预览为 `Kohler (36m/3000h)` 与 `ComAp (24m/2000h)`；将 `personas.ts` P11 的 `org` / `orgZh` / `scopeNote` / `scopeNoteZh` 统一校准为 `NorthStar · Edmonton RMA Inspection Center (FAC-OEM-RMA-EDM)`（埃德蒙顿 RMA 退件检验中心）。 |
| **U4** | `src/components/home/HeroDigitalTwin.tsx:333,426`；`src/components/home/AlbertaFieldPulse.tsx:53,186`；`src/pages/RebatesQuotaPage.tsx`；`src/data/mockData.ts`；`src/hooks/useRebateSimulator.ts`；`src/pages/RoleWorkspaces.tsx`（P2/P4/P5/P6/P8/P11/EU） | 切换到 `中文` 时：首页 3D 顶栏机型名与 `RED DEER PAD #14 (-28°C)`、`AlbertaFieldPulse` 井场标签与当前档位缩写、返利页阶梯名/发票机型/状态徽章（`POSTED`/`REVERSED`/`SIMULATED`）及 `(calcMode)`、P2 悬崖档位前缀、P4 `g100Parts`/责任归属徽章/全屏标题、P5 工单卡标题、P6 离线顶栏与机型、P8 追偿零件描述、P11 退件描述、EU 机型与井场字幕仍显示英文。 | 为 `REBATE_TIERS`、`INITIAL_LEDGER_ENTRIES`（含模拟新增发票）、`HeroDigitalTwin` 与 `AlbertaFieldPulse`、`RoleWorkspaces`（P2/P4/P5/P6/P8/P11/EU）补齐地道专业中文（严守 `Fleet` 不译为「车队」红线）。 |
| **U5** | `src/components/warranty/AdjudicationVerdictPanel.tsx:228-230`；`src/pages/RoleWorkspaces.tsx`（P4/P8/P9/P10/P11/OPS/AGT） | `AdjudicationVerdictPanel` 的 `scenario.checklist` 详情未经过 `redactMonetaryText` 过滤，导致 `P11`（`canSeePricing === false`）在 `heater_l0`（`$250 @ $125/hr`）与 `lighttower_3d`（`$427.50`）场景下发生金额泄露；P9/P10/OPS 仍显示 V4.7（`49 / 49`、`50 表`、`6 触发器`）；裁决面板与 P11/P4 尚未直观呈现 V4.8 `CustRequestStatus`、`ProductPrice (DEALER_NET)`、`ReturnStatus` 与 `SupplierProduct` 规范语义。 | 1) 修复 `AdjudicationVerdictPanel` 中 `checklist.detail`（及结案提示 `settledMessage`）在 `!canSeePricing` 下的 `redactMonetaryText` 脱敏，彻底封堵 `P11` 价格泄露；2) P9/P10/OPS 全面升级为 **V4.8** 精确指标（`54 / 54 FORCE RLS`、`55 表 = tenants + 54 租户表：38 OEM 独占写 + 13 经销商/收件方受控写 + 3 现场追加`、`7 只追加账本触发器`、`app.tenant_id` / `app.dealer_id` 统一 GUC）；3) `AdjudicationVerdictPanel` 增加紧凑 `CustRequestStatus` 状态跃迁时间轴条及受 `canSeePricing` 保护的 `ProductPrice (DEALER_NET)` 规则引用；4) P11 增加随结论实时联动的 `return_statuses` 只追加流水预览（零价格字段）；5) P4 增加无价格的 `SupplierProduct`（`supplier_product_id` + 提前期）只读元数据（严守 `P4.canSeePricing === false`）；6) AGT 工具契约说明同步 V4.8 表名。 |

---

## 3. V4.8 领域模型与 PostgreSQL DDL 精确技术规格

### 3.1 55 张表分模块全景与复合唯一键拓扑

- **总表数**：**55 张表** = `tenants`（1 张平台根表）+ **54 张租户业务表**
  - **Module 1 · Party & ContactMech（7 张租户表）**：`parties`、`party_roles`、`party_relationships`、`user_logins`、`party_identifications`、`contact_mechs`、`party_contact_mechs`
  - **Module 2 · Agreement × Geo（8 张租户表）**：`geos`、`geo_assocs`、`geo_points`、`agreements`、`agreement_versions`、`agreement_terms`、`agreement_geographical_appls`、`warranty_policy_templates`
  - **Module 3 · Quota & Sales Ledger（2 张租户表）**：`annual_quotas`、`sales_transactions`
  - **Module 4 · Content × Product × Price × Supplier × Facility × Inventory × FixedAsset × Maint × Issuance（24 张租户表）**：`data_resources`、`data_resource_blobs`、`products`、`good_identifications`、`product_contents`、`product_assocs`、**`product_prices`**（NEW）、**`supplier_products`**（NEW）、`standard_repair_times`、`product_maints`、`facilities`、**`facility_contact_mechs`**（NEW）、`facility_locations`、`product_facilities`、`fixed_assets`、`inventory_items`、`fixed_asset_idents`、`fixed_asset_registrations`、`asset_warranty_coverages`、`fixed_asset_meters`、`fixed_asset_geo_points`、`fixed_asset_maints`、**`item_issuances`**（NEW）、`inventory_item_details`（移至 `item_issuances` 之后并新增 `item_issuance_id` 复合外键）
  - **Module 5 · Warranty × CustRequestStatus × Return × ReturnStatus（9 张租户表）**：`rule_evaluation_logs`、`warranty_claims`、`claim_line_items`、`claim_contents`、`claim_adjudication_overrides`、**`cust_request_statuses`**（NEW）、`return_headers`、`return_items`、`return_statuses`
  - **Module 6 · Settlement × Dated FX × Sequence × CommunicationEvent（4 张租户表）**：`uom_conversions_dated`、`document_number_generators`、`settlement_documents`、`communication_events`
  - **算术恒等式**：`1 + 7 + 8 + 2 + 24 + 9 + 4 = 55`（租户表 `7 + 8 + 2 + 24 + 9 + 4 = 54`）。

- **父表复合唯一键补强（保障跨表 `(tenant_id, <fk>)` 100% 合法且单趟自顶向下建表零前向引用）**：
  - `agreements`：新增 `UNIQUE (tenant_id, agreement_id)`（供 `supplier_products` 复合外键引用）。
  - `warranty_claims`：新增 `UNIQUE (tenant_id, claim_id)`（供 `cust_request_statuses`、`return_headers` 复合外键引用）。
  - `claim_line_items`：新增 `UNIQUE (tenant_id, line_id)`（供 `cust_request_statuses`、`return_items` 复合外键引用）。
  - `item_issuances`：内置 `UNIQUE (tenant_id, item_issuance_id)`（供紧随其后的 `inventory_item_details` 复合外键引用）。
  - `fixed_asset_maints`：已有 `UNIQUE (tenant_id, fixed_asset_id, maint_hist_seq_id)`（供 `item_issuances` 与 `inventory_item_details` 通过 PostgreSQL 默认 `MATCH SIMPLE` 复合外键引用；同时保留 `(tenant_id, fixed_asset_id) -> fixed_assets` 双列外键确保即使 `maint_hist_seq_id IS NULL` 时资产归属亦受强约束）。

### 3.2 54 / 54 读写分离 FORCE RLS 与无环 DAG 精确核算

1. **统一会话 GUC 契约（零例外）**：
   - `current_setting('app.tenant_id', true)::uuid`（也可安全写为 `NULLIF(current_setting('app.tenant_id', true), '')::uuid` 以防未初始化会话报语法错；保持与全文件一致并确保 `app.dealer_id` 100% 通过 `NULLIF(current_setting('app.dealer_id', true), '')::uuid` 解析）。
   - 全文件 **0 处** `app.current_tenant_id` / `app.current_party_class` / `app.current_party_id`。
2. **读隔离（54 张租户表 = `11 Tier A + 31 Tier B + 12 Tier C`）**：
   - **Tier A（11 表）**：`parties`、`party_relationships`、`fixed_assets`、`warranty_claims`、`agreements`、`settlement_documents`、`annual_quotas`、`sales_transactions`、`inventory_items`、`fixed_asset_maints`、`communication_events`。
   - **Tier B（31 表）**：`facilities`、`party_roles`、`party_identifications`、`contact_mechs`、`party_contact_mechs`、**`facility_contact_mechs`**、`facility_locations`、`product_facilities`、**`product_prices`**、**`supplier_products`**、**`item_issuances`**、`inventory_item_details`、`user_logins`、`agreement_versions`、`agreement_terms`、`agreement_geographical_appls`、`rule_evaluation_logs`、`fixed_asset_idents`、`fixed_asset_registrations`、`asset_warranty_coverages`、`fixed_asset_meters`、`fixed_asset_geo_points`、`claim_line_items`、`claim_contents`、`claim_adjudication_overrides`、**`cust_request_statuses`**、`return_headers`、`return_items`、`return_statuses`、`data_resources`、`data_resource_blobs`。
   - **Tier C（12 表）**：`geos`、`geo_assocs`、`geo_points`、`warranty_policy_templates`、`products`、`product_maints`、`good_identifications`、`product_contents`、`product_assocs`、`standard_repair_times`、`uom_conversions_dated`、`document_number_generators`。
3. **写隔离（54 张租户表 = `38 OEM 独占写 + 13 经销商/收件方受控写 + 3 现场追加`，共计 `54 × 4 = 216` 条离散策略，零 `FOR ALL`）**：
   - **38 张 OEM 独占写表**（统一由 8.8 节 `FOREACH tbl IN ARRAY` 生成 `FOR INSERT` / `FOR UPDATE` / `FOR DELETE`）：
     `parties`、`party_roles`、`party_relationships`、`user_logins`、`party_identifications`、`contact_mechs`、`party_contact_mechs`、`geos`、`geo_assocs`、`agreements`、`agreement_versions`、`agreement_terms`、`agreement_geographical_appls`、`warranty_policy_templates`、`annual_quotas`、`sales_transactions`、`products`、`product_prices`、`supplier_products`、`product_maints`、`good_identifications`、`product_contents`、`product_assocs`、`standard_repair_times`、`facilities`、`facility_contact_mechs`、`facility_locations`、`product_facilities`、`fixed_assets`、`fixed_asset_idents`、`fixed_asset_registrations`、`asset_warranty_coverages`、`rule_evaluation_logs`、`claim_adjudication_overrides`、`return_items`、`uom_conversions_dated`、`document_number_generators`、`settlement_documents`。
   - **13 张经销商/收件方受控写表**：
     `warranty_claims`、`claim_line_items`、`claim_contents`、`cust_request_statuses`、`return_headers`、`return_statuses`、`data_resources`、`data_resource_blobs`、`inventory_items`、`item_issuances`、`inventory_item_details`、`fixed_asset_maints`、`communication_events`。
   - **3 张现场追加表**：
     `fixed_asset_meters`、`geo_points`、`fixed_asset_geo_points`。
4. **无环 RLS 子查询 DAG 拓扑证明**：
   - `parties`、`fixed_assets`、`agreements`、`inventory_items`、`product_prices`、`supplier_products`、`party_contact_mechs`：读策略 **0 子查询**。
   - `facilities -> fixed_assets`；`facility_contact_mechs / facility_locations / product_facilities -> facilities`；`contact_mechs -> facilities, facility_contact_mechs`（单向无环）。
   - `fixed_asset_maints -> fixed_assets`；`item_issuances -> inventory_items, fixed_asset_maints`；`inventory_item_details -> inventory_items`（单向无环）。
   - `warranty_claims -> fixed_assets`；`claim_line_items / claim_contents / claim_adjudication_overrides / cust_request_statuses -> warranty_claims`；`return_headers -> warranty_claims`；`return_items / return_statuses -> return_headers`（单向无环）。
   - `data_resources -> claim_contents`；`data_resource_blobs -> data_resources`（单向无环）。
   - 结论：**全图严格有向无环（DAG），PostgreSQL 执行计划零递归风险。**
5. **7 张只追加不可变账本触发器（`prevent_ledger_mutation()`）**：
   `sales_transactions`、`rule_evaluation_logs`、`settlement_documents`、`claim_adjudication_overrides`、`inventory_item_details`、`return_statuses`、**`cust_request_statuses`**。
6. **8 张 `row_version` 乐观锁可变核心聚合表**（保持稳定）：
   `agreements`、`agreement_versions`、`fixed_assets`、`inventory_items`、`fixed_asset_maints`、`warranty_claims`、`return_headers`、`return_items`。

### 3.3 `product-twin-poc` `.zip` 孪生资产包 → OFBiz 标准表落库映射（写入 `02-phase1-mvp-domain-model.md`）

| PoC `.zip` 包内文件 | 职责 | Phase 1 PostgreSQL（OFBiz 标准表）映射目标 |
| :--- | :--- | :--- |
| `manifest.json` | 包标识、版本、入口声明 | 校验导入幂等性，写入 `products.specs_json.packageManifest` 与 `data_resources` 导入审计元数据 |
| `product.json` | 产品编码、名称、规格属性、多码标识 | `products`（`product_code`、`product_name`、`specs_json`）+ `good_identifications`（`OEM_PART_NO` / `ERP_ITEM_NO`） |
| `model.glb`（及可选预览图/PDF） | WebGL 3D 模型二进制流 | `data_resources`（`resource_scope = 'CATALOG_SHARED'`、`storage_provider = 'PG_BYTEA'`、`content_sha256`）+ `data_resource_blobs`（`STORAGE EXTERNAL`）+ `product_contents`（`product_content_type_id = 'EXPLODED_3D_GLB'`，`is_primary = TRUE`） |
| `viewer-config.json` | 相机预设、爆炸系数、PBR 曝光参数 | `data_resources.viewer_config_json`（随主 GLB `DataResource` 版本化存储） |
| `bom.json` | 爆炸图热点号、Mesh 节点路径、子件配比 | 子件 `products`（按需幂等创建）+ `product_assocs`（`product_assoc_type_id = 'PRODUCT_COMPONENT'`、`callout_code`、`mesh_node_id`、`mesh_binding_json`、`data_resource_id` 指向特定修订版 GLB） |

---

## 4. 分波次实施步骤与及时落档计划

> **执行铁律**：每修改或新增一个文件后立即落盘并执行 `git diff` 核验；严禁把改动积攒到最后一次性写入。

### Wave 1：PostgreSQL DDL V4.8 升级与规则样例修复
1. 编辑 `docs/architecture/04-postgresql-ddl-draft.sql`：
   - 修复头部与全部分节注释至 V4.8（55 表 / 54 FORCE RLS / 7 不可变触发器）。
   - 为 `agreements`、`warranty_claims`、`claim_line_items` 补齐 `UNIQUE (tenant_id, <pk>)`。
   - 新增 `product_prices`、`supplier_products`、`facility_contact_mechs`、`item_issuances`、`cust_request_statuses` 5 张 OFBiz 标准表及 `tenant_id` 前缀索引；调整 `inventory_item_details` 拓扑位置并增加 `item_issuance_id` 与 `(fixed_asset_id, maint_hist_seq_id)` 复合外键。
   - 修复 V4.7 5 张表的 `app.current_*` RLS GUC Bug 并补齐 V4.8 5 张新表 RLS、8.8 节 38 表统一 OEM 写守卫及第 7 个只追加触发器 `trg_cust_request_statuses_append_only`。
2. 编辑 `docs/architecture/03-sample-agreement-rule.json`：修正 `"CONTROLLER"` → `"CONTROLLER_ECU"`。
3. 运行 Python 自动化静态审计脚本（验证 `55` 表、`54` `FORCE RLS`、`216` 条离散策略、`0` `FOR ALL`、`0` `app.current_*`、`7` 不可变触发器、`8` `row_version`、复合外键目标唯一键完整性、B-Tree 索引 100% `tenant_id` 前缀、JSON Schema 100% 校验通过）。

### Wave 2：架构与仓库级导航文档同步（跳过 Archify HTML）
1. 更新 `docs/architecture/02-phase1-mvp-domain-model.md`（校准 55 表分模块清单、Mermaid ER 图、RLS 矩阵，新增 `product-twin-poc` `.zip` → OFBiz 落库映射专节）。
2. 更新 `docs/architecture/05-user-personas-and-domain-model-reflection.md`（替换残留 `OperationalNotification`，校准 55 表矩阵与 Phase 1 已落地 OFBiz 实体状态）。
3. 更新 `docs/architecture/GLOSSARY.md` 与 `docs/architecture/README.md`（清退 `OperationalNotification`，正式收录 V4.6–V4.8 全部 OFBiz 实体术语，在 `README.md` 补齐缺失的 R26/R27 并登记 R28 规划文档）。
4. 同步更新 `AGENTS.md`（严控 `<= 120` 行）、`docs/README.md`（严控 `<= 100` 行）、`docs/项目概览.md`、`docs/文档索引.md`（补齐 R27 与 R28 索引行）、`docs/缺口清单.md`（如实记录本轮按用户指示跳过 `mobile-app/` 与 `archify/fieldtwin-big-picture.html` 的待同步项）、`.agents/skills/project-docs/SKILL.md` 与 `references/checklist.md`。

### Wave 3：桌面端 Web UI（`src/`）Swiss 设计系统与双语精修（跳过 `mobile-app/`）
1. 编辑 `src/data/personas.ts`：清退全部 `violet-*` / `sky-*` / `emerald-*` 类名，对齐 Industrial Swiss 色板；统一 P11 机构标签至 `Edmonton RMA Inspection Center (FAC-OEM-RMA-EDM)`。
2. 编辑 `src/data/mockData.ts`、`src/hooks/useRebateSimulator.ts`、`src/i18n/translations.ts`：补齐 `REBATE_TIERS`、`INITIAL_LEDGER_ENTRIES`、模拟发票、质保 `CustRequestStatus` 状态轨迹与 `ProductPrice (DEALER_NET)` 引用的双语结构。
3. 编辑 `src/components/home/HeroDigitalTwin.tsx` 与 `src/components/home/AlbertaFieldPulse.tsx`：补齐顶栏机型名、`RED DEER PAD #14 (-28°C)` 与当前返利档位胶囊的中文（`zh`）本地化。
4. 编辑 `src/pages/RebatesQuotaPage.tsx`：修正 `Kohler (36m/3000h)` 与 `ComAp (24m/2000h)` 规则预览，完成阶梯、台账机型、状态徽章与计算模式标签的中文本地化。
5. 编辑 `src/components/warranty/AdjudicationVerdictPanel.tsx`：修复 `!canSeePricing` 下 `checklist.detail` 脱敏，新增紧凑 `CustRequestStatus` 只追加状态流转条与受 `canSeePricing` 保护的 `ProductPrice (DEALER_NET)` 定价依据（`P11` 严格脱敏）。
6. 编辑 `src/pages/RoleWorkspaces.tsx`：
   - P2 / P5 / P6 / EU：补齐中文（`zh`）模式下悬崖档位前缀、工单卡标题、离线状态栏与井场机型标签。
   - P4：修正全屏 3D 弹窗 `bg-rail/85` / `bg-rail`；补齐 `g100Parts`、责任归属徽章与标题中文本地化；展示无价格的 `SupplierProduct`（供应商零件号与提前期，零价格泄露）。
   - P8：补齐零件行中文本地化与 `SupplierProduct` 供应商 SKU 标识。
   - P9 / P10 / OPS：同步至 **V4.8** 指标（`54 / 54`、`55 表`、`7 触发器`、`app.tenant_id`/`app.dealer_id`）。
   - P11：补齐退件描述中文本地化，增加随检验结论切换实时联动的 `return_statuses` 只追加状态审计预览。
   - P12：修复 `text-3xl` 内联长元数据排版缺陷为下方 `JetBrains Mono` 徽章栏，补齐 `ATP <= Min` 低库存预警徽章及 `item_issuances` / `DEALER_NET` 标签。
   - AGT：同步 V4.8 工具契约表名说明。

### Wave 4：构建、真实浏览器验收、三轮代码收敛与 Git 提交推送
1. 执行桌面端 `npm run typecheck && npm run build`。
2. 在独立临时端口（如 `5189`，绝不触碰 `5179`）启动静态/开发服务，使用 Playwright 真实无头浏览器巡检 `/`、`/warranty`、`/warranty?scenario=lighttower_3d`、`/rebates` 及 `/role/*`（P2/P3/P4/P8/P9/P10/P11/P12/EU/AGT/OPS）中英文双语状态，断言 WebGL 3D 画布就绪、RBAC 零价格泄露、零「车队」文本、0 `console.error` / `pageerror` / HTTP ≥400，验收后立即关闭临时服务并清理临时脚本。
3. 执行固定范围的 **连续 3 轮零修改实现代码收敛检查**。
4. `git add`、`git commit`、`git push`，确认 `git status -sb` 100% 干净。

---

## 5. 进度台账（Progress Ledger）

- [x] 完成 `ofbiz-framework` + `ofbiz-plugins` + `FreshFruitAndVegetableTraceability` + `fieldtwin-prototype` 全量考古
- [x] 落盘 R28（V4.8）规划文档 `docs/architecture/32-ofbiz-ffv-archaeology-v48-and-ui-polish-r28.md`
- [x] 完成规划文档连续 3 轮零修改收敛检查（`cleanPasses === 3`）
- [x] Wave 1：`04-postgresql-ddl-draft.sql` V4.8 升级 + `03-sample-agreement-rule.json` 修复与静态校验
- [x] Wave 2：架构文档族、仓库级导航/索引/缺口清单同步 + Archify 全景页（`candidate.archify.md` / `fieldtwin-domain-model.erd.json` / `fieldtwin-big-picture.html`）V4.8 升级重编译（`--quality showcase` pass）
- [x] Wave 3：桌面端 Web UI（`src/`）+ 移动端离线原型（`mobile-app/`）Industrial Swiss 设计系统、V4.8 语义、RBAC 与双语精修
- [x] Wave 4：双端 `typecheck` + `build` + Playwright 真实浏览器巡检 + 最终收敛校验 + `git commit && git push`
