# FieldTwin R19 架构反思、V3.2 DDL 演进与桌面/移动端 3D 交互精修规划

> **规划方法论**：严格遵循 `PLANNING-QUALITY.md`「先考古收敛、连续 3 轮零修改审查后再一次性实施」原则。本规划覆盖 `dddml-dotnet-tools`（架构文档、V3.2 DDL、词汇表、Archify 全景 HTML）与 `fieldtwin-prototype`（桌面端 Web + 移动端 `mobile-app`）两个仓库。
> **基准提交**：`dddml-dotnet-tools` (`master` @ `9fa19bfe2`) · `fieldtwin-prototype` (`main` @ `549d6e0`)。

---

## 一、初心对照与问题考古（Why）

回到最初的北美业务需求：**通过 AI Agent + 确定性引擎管理油田与工地移动设备（柴油发电机、LED 照明灯塔、无焰加热器等）经销、租赁、质保理赔与 3D 资产孪生**（以 PowerHaus Rentals、G100-T4F、BlueForce 4LTHB7+ 为典型场景），并坚持 Phase 1 **PostgreSQL-First（零 AWS S3 外部存储依赖）**与**零 `iframe` 原生 Three.js WebGL** 架构底线。

从**资深架构师 + 资深产品经理 + 全栈工程师**三重视角，对两仓代码、V3.1 DDL、Archify 与双端 UI 进行全量考古（结合用户在桌面端「总览首页」实测反馈的 3D 选件错位与选中状态漂移 Bug），梳理出以下 **5 项架构/数据模型缺陷（ARCH-1 ~ ARCH-5）** 与 **5 项全栈/UI 体验缺陷（UI-1 ~ UI-5）**：

### A. 架构与数据模型问题（`dddml-dotnet-tools` · V3.1 → V3.2）

1. **【ARCH-1 · 阻断级】跨商联保场景的 RLS 盲区（Servicing Dealer ≠ Selling/Custodian Dealer）**
   - **现状**：`04-postgresql-ddl-draft.sql` 中 `rls_asset_warranty_coverages_select` 与 `rls_meter_readings_select/insert` 仅放行 `selling_dealer_id = app.dealer_id OR current_custodian_dealer_id = app.dealer_id`。
   - **业务后果**：当 PowerHaus 出租的设备在异地由另一授权维修商（Dealer B，作为 `servicing_dealer_id`）抢修时，Dealer B 无法查询 `asset_warranty_coverages` 核对在保时钟，也无法向 `meter_readings` 追加现场小时表读数，与业务设计中的「异地跨商联保」直接冲突。
   - **解决方案**：
     - 在保持 RLS 无环 DAG（`equipment_assets` 永不反向子查询 `warranty_claims` / `meter_readings`）的前提下，为 `asset_warranty_coverages`（SELECT）和 `meter_readings`（SELECT + INSERT）追加 `OR EXISTS (SELECT 1 FROM warranty_claims wc WHERE wc.asset_id = <tbl>.asset_id AND wc.servicing_dealer_id = NULLIF(current_setting('app.dealer_id', true), '')::uuid)`。
     - 增补 `SECURITY DEFINER` 脱敏扫码核保契约说明（`lookup_asset_warranty_by_serial(p_serial TEXT)`）：用于建单前现场扫码只读查询序列号、机型、在保剩余时钟与最新小时表，严禁返回销售归属商价格、返利或协议条款。

2. **【ARCH-2 · 阻断级】`claim_evidences` 仍假设外部 URI/S3，违背 Phase 1 PG-First 原则**
   - **现状**：R17 已将 3D 模型与图纸迁移至 `product_media_assets` + `media_asset_blobs`（PG `BYTEA` + `STORAGE EXTERNAL`），但理赔现场证据表 `claim_evidences` 仍只有 `file_uri TEXT NOT NULL`，无法在无 S3 环境下保存技师上传的铭牌、小时表与故障部件照片。
   - **解决方案**：
     - 升级 `claim_evidences`：新增 `storage_provider VARCHAR(24) NOT NULL DEFAULT 'PG_BYTEA' CHECK (storage_provider IN ('PG_BYTEA', 'EXTERNAL_URI'))`、`file_name VARCHAR(255)`、`mime_type VARCHAR(128)`、`byte_size BIGINT CHECK (byte_size IS NULL OR byte_size >= 0)`、`content_sha256 CHAR(64)`，将 `file_uri` 放宽为可空，并增加一致性约束 `chk_claim_evidence_storage`（`PG_BYTEA` 时 `byte_size <= 20 MiB` 且 `content_sha256` 非空；`EXTERNAL_URI` 时 `file_uri` 非空）及 `UNIQUE (evidence_id, tenant_id)`。
     - 新增 1:1 冷二进制分表 `claim_evidence_blobs (evidence_id UUID PRIMARY KEY, tenant_id UUID NOT NULL, blob_data BYTEA NOT NULL, FOREIGN KEY (evidence_id, tenant_id) REFERENCES claim_evidences (evidence_id, tenant_id) ON DELETE CASCADE)`，执行 `ALTER TABLE claim_evidence_blobs ALTER COLUMN blob_data SET STORAGE EXTERNAL`。
     - **权限边界隔离**：不复用 OEM 独占写的 `media_asset_blobs`，为 `claim_evidence_blobs` 配置独立 Tier B 读 + Servicing-Dealer 可写 `FORCE RLS`（因 `claim_evidence_blobs` 仅含 `(evidence_id, tenant_id)` 无 `claim_id`，SELECT 通过 `EXISTS (SELECT 1 FROM claim_evidences ce WHERE ce.evidence_id = claim_evidence_blobs.evidence_id)` 继承可读性；INSERT/UPDATE/DELETE 通过 `claim_evidences ce JOIN warranty_claims wc ON wc.claim_id = ce.claim_id` 校验 `wc.servicing_dealer_id = app.dealer_id`）。
     - **RLS 无环 DAG 验证**：`equipment_assets`（深度 0，无子查询）← `warranty_claims`（深度 1）← `asset_warranty_coverages` / `meter_readings` / `claim_line_items` / `claim_evidences` / `claim_adjudication_overrides`（深度 2）← `claim_evidence_blobs`（深度 3），严格有向无环。全库租户表由 **23/23 升级至 24/24 `FORCE RLS`**（读隔离：8 Tier A + 10 Tier B + 6 Tier C；写权限：19 OEM 独占写 + 4 维修商可写 + 1 现场追加）。

3. **【ARCH-3 · 高优先级】移动端弱网离线重传缺少数据库级幂等键**
   - **现状**：移动端 P6 在 `-28°C` 阿尔伯塔井场离线暂存并执行「重试全部（Retry All）」时，`warranty_claims`、`meter_readings`、`claim_evidences` 均无 `client_submission_id` 幂等键，网络抖动易产生重复工单或重复证据行。
   - **解决方案**：在 `warranty_claims`、`meter_readings`、`claim_evidences` 三表新增 `client_submission_id UUID` 与 `UNIQUE (tenant_id, client_submission_id)`（PostgreSQL 中 `NULL` 值互不冲突，不影响 Web 端直建，同时保障移动端离线队列 100% 幂等重放）。

4. **【ARCH-4 · 中优先级】同一 3D 模型下活跃 `callout_code` 缺少唯一约束**
   - **现状**：`product_assocs` 允许对同一 `(tenant_id, product_id, media_asset_id)` 写入重复的活跃 `callout_code`（例如两个 `#04`），会导致前端 3D 标注与 BOM 高亮冲突。
   - **解决方案**：新增部分唯一索引 `idx_product_assocs_callout_active ON product_assocs (tenant_id, product_id, media_asset_id, callout_code) WHERE thru_date IS NULL AND callout_code IS NOT NULL`。

5. **【ARCH-5 · 中优先级】文档与 Archify 全景页存在版本与表计数漂移**
   - **现状**：
     - `02-phase1-mvp-domain-model.md` 二级标题残留 `## 二、V3（R15）核心实体关系图`；
     - `05-user-personas-and-domain-model-reflection.md`、`GLOSSARY.md`、`README.md`、`archify/candidate.archify.md`、`archify/fieldtwin-domain-model.erd.json` 仍停留在 V3.1（23/23 表），尚未纳入 `claim_evidence_blobs`、`client_submission_id`、跨商联保 RLS DAG 与 R18/R19 原生 Three.js 零 `iframe` 架构。
   - **解决方案**：同步更新上述文档与 Archify 源码，并通过 `archify` CLI 重新编译 `archify/fieldtwin-big-picture.html`（0 warnings）。

---

### B. 桌面端与移动端 UI / 全栈交互问题（`fieldtwin-prototype`）

1. **【UI-1 · 阻断级 — 对应用户实测 Bug】桌面端 `BlueForceThreeViewer.tsx` 射线命中漂移与视觉/材质失真**
   - **根因定位**：
     1. `Callout_01_Dot_LED_Lamps` 等标注网格在 Manifest 中记录为 `callout_mesh: "Callout_01"`，但 `BlueForceThreeViewer.tsx` 第 330 行使用精确匹配 `n === grp.mesh_binding_json.callout_mesh`，导致点击标注点直接穿透命中背后的随机部件。
     2. 未将 `Guide_*` 引导线与结构件分离，也未在孤立模式（Isolate）下优先拾取孤立部件（导致穿透点击到被半透明隐藏的其他部件）。
     3. `onPointerDown` 未过滤非左键（`e.button !== 0`）及多指触控，导致右键平移/触控缩放结束时误触发 `onPointerUp` 随机选件。
     4. 取消孤立时硬编码 `std.transparent = false; std.opacity = 1.0;`，破坏控制柜透明亚克力视窗等原生透明材质，且缺少 `RoomEnvironment` 环境反射（金属质感偏暗）。
     5. `useEffect` 内硬编码本地化 `errorMsg`（切语言不刷新）。
   - **解决方案**：将桌面端 `BlueForceThreeViewer.tsx` 全面对齐至 R18.1+ 标准：
     - 引入 `RoomEnvironment` + `PMREMGenerator` 工业级环境光反射；
     - 为每个 Mesh 保存无损材质快照（`emissive`、`emissiveIntensity`、`transparent`、`opacity`、`depthWrite`），高亮与取消孤立时精确还原；
     - `Callout_*` 采用 `startsWith` 匹配，`Guide_*` 移出可拾取列表；孤立模式下优先命中当前孤立部件；
     - `onPointerDown` 仅响应主按键（`e.button === 0`）并维护 `activePointers` 防多指误触；
     - 改用 `errorCode` 在 JSX 按 `isZh` 渲染，并增加「当前选中部件」状态胶囊（悬浮时优先显示悬浮部件，非悬浮时清晰展示当前选中 `#XX` 部件名称与 SRT）。

2. **【UI-2 · 阻断级 — 对应用户实测 Bug】桌面端「总览首页」`HeroDigitalTwin.tsx` 下方部件条仅 4 项硬编码且双态撕裂**
   - **根因定位**：
     1. 3D 视口正下方的部件选择条硬编码仅渲染 4 个 `BF_QUICK_NODES`（`#07`、`#04`、`#01`、`#06`）；用户在 3D 画布点选其余 8 个部件（`#02`、`#03`、`#05`、`#08`、`#09`、`#10`、`#11`、`#12`）时，下方 4 个按钮无一匹配、全部失活，视觉上「下方部件完全不对」。
     2. 状态撕裂：点击 3D 画布设置 `selectedManifestGroup = group`，而点击下方按钮却执行 `setSelectedManifestGroup(null)`，导致同一部件（如 `#07`）从画布点选与从下方点选时，右侧详情卡片展示出**完全不同**的标题、徽章与指标，体感「选中状态随机」。
   - **解决方案**：
     - 监听 `BlueForceThreeViewer` 的 `onManifestLoaded`，获取全部 **12 个 BOM 总成（`#01` ~ `#12`）** 作为唯一事实源；
     - 将 3D 视口下方的选择条升级为**全量 12 组交互部件条**（`#01`–`#12` 紧凑横向/自适应芯片条，带当前选中琥珀高亮边框 + `scrollIntoView` 自动滚动定位 + 索赔/穿透状态圆点），保证无论点选哪个 3D 部件，下方都有且仅有对应唯一芯片精确亮起；
     - **彻底消除双态撕裂**：将右侧详情卡改为基于 `bfCallout` 的单一确定性派生逻辑——统一由 `manifestGroups.find(g => '#' + g.callout_code === bfCallout)` 驱动基础信息，再叠加可选的业务场景元数据（如 `#07` 的 `#WC-2026-0925` 索赔金额与跳转入口），保证从 3D 画布点选、从下方 12 芯片条点选或默认初始化，看到的右侧卡片、徽章、SRT 与子件清单 100% 确定一致！

3. **【UI-3 · 高优先级】`RoleWorkspaces.tsx` P4 12 组全量联动 + Esc 关全屏 + P9/OPS/P6/P10 V3.2 同步**
   - `P4`（`EngineeringBomView`）：将右侧 `blueForceParts` 从 8 项补全为全部 **12 / 12 项**（`#01`–`#12`），消除点选 `#03`/`#08`/`#09`/`#10` 时右侧无高亮行的问题，并与 manifest 数据保持口径一致（如 223L 油箱、7.0m 桅杆、Kohler KDI1903TCR、23kW Leroy-Somer）；为 `fullscreen3D` 全屏弹窗补齐 `Escape` 快捷键关闭。
   - `P9`（`ItAdminConsoleView`）与 `OPS`（`PlatformOpsView`）：将 `23 / 23` 同步为 `24 / 24`（19 OEM 独占写 + 4 维修商可写 + 1 现场追加，含 `claim_evidence_blobs`），并在 `P9` 策略卡片增加 `offline_sync_idempotency`（`client_submission_id`）状态展示。
   - `P6`（`FieldTechMobileView`）与 `P10`（`WarrantyDirectorView`）：同步移动端 12 组真实 Three.js 3D 选件 + 幂等离线同步说明，以及 `V3.2 DDL` 版本标注。

4. **【UI-4 · 中优先级】`RebatesQuotaPage.tsx` 规则 JSON 预览补齐灯塔穿透原厂**
   - `pass_through_oems` 当前仅有 `['Kubota (36m/3000h)', 'Stamford (24m/2000h)']`，补全 `'Kohler (24m/2000h)'`、`'Nidec Leroy-Somer'`、`'ComAp'`，与 `BF-4LTHB7P` 实景理赔单（`#WC-2026-0925`）保持全仓一致。

5. **【UI-5 · 中优先级】`FieldEvidencePanel.tsx` 3D 理赔工作台同步 `onManifestLoaded`**
   - 在 `FieldEvidencePanel.tsx` 为 `BlueForceThreeViewer` 绑定 `onManifestLoaded`，初始化匹配 `defaultCallout` 的 `selectedGroup`，消除初始渲染硬编码文案回退，并验证在 `?scenario=lighttower_3d` 场景下点击 3D 部件实时同步底部状态栏、无材质破损、无 `console.error` / `pageerror`。

---

## 二、明确不做清单（Non-Goals）

- 不引入 AWS S3 / MinIO / CDN 等外部对象存储设施（保持 Phase 1 100% PostgreSQL-First）。
- 不引入任何 `iframe` 嵌入 3D 视图。
- 不修改 `dddml-dotnet-tools` 仓库中并行的 `dddml-web-studio/` 或 `docs/drafts/dddml-builder-web-studio/`。
- 不引入后端真实数据库服务进程（原型仍保持纯前端静态可运行 + 契约对齐）。

---

## 三、文件级一次性实施清单

| 仓库 | 目标文件 | 改动摘要 |
| :--- | :--- | :--- |
| `dddml-dotnet-tools` | `docs/drafts/oilfield-equipment-distribution-saas/04-postgresql-ddl-draft.sql` | V3.1 → V3.2：`claim_evidences` PG-First 字段 + `claim_evidence_blobs`（`STORAGE EXTERNAL`）+ 24/24 `FORCE RLS` + 跨商联保无环 DAG RLS + `lookup_asset_warranty_by_serial` 脱敏 RPC 契约 + 3 表 `client_submission_id` 幂等键 + `idx_product_assocs_callout_active` |
| `dddml-dotnet-tools` | `docs/drafts/oilfield-equipment-distribution-saas/02-phase1-mvp-domain-model.md` | 修正 V3(R15) 残留标题 → V3.2（R19），补充 `claim_evidence_blobs`、`client_submission_id`、跨商联保 RLS DAG 与 24/24 汇总 |
| `dddml-dotnet-tools` | `docs/drafts/oilfield-equipment-distribution-saas/05-user-personas-and-domain-model-reflection.md` | 同步 24/24 `FORCE RLS` 与跨商联保/离线幂等闭环说明 |
| `dddml-dotnet-tools` | `docs/drafts/oilfield-equipment-distribution-saas/GLOSSARY.md` | 更新 24/24 `FORCE RLS`、补充 `ClaimEvidenceBlob` 与 `client_submission_id` 术语 |
| `dddml-dotnet-tools` | `docs/drafts/oilfield-equipment-distribution-saas/README.md` | 登记 R19 规划与 V3.2（24/24）架构状态，更新移动端真实 Three.js 3D 描述 |
| `dddml-dotnet-tools` | `docs/drafts/oilfield-equipment-distribution-saas/archify/candidate.archify.md` & `fieldtwin-domain-model.erd.json` & `fieldtwin-big-picture.html` | 同步 V3.2 ERD（含 `claim_evidence_blobs`、`client_submission_id`）、24/24 RLS、原生 Three.js 零 `iframe` 并重新编译 HTML |
| `fieldtwin-prototype` | `src/components/twin/BlueForceThreeViewer.tsx` | 全面升级：`RoomEnvironment`、无损材质快照/还原、`Callout_*` `startsWith`、`Guide_*` 分离、隔离模式拾取优先、主按键+防多指保护、`errorCode` i18n、选中状态胶囊 |
| `fieldtwin-prototype` | `src/components/home/HeroDigitalTwin.tsx` | 修复首页 3D 选件 Bug：全量 12 组 manifest 底部芯片条（带高亮与自动滚动）+ 单一确定性右侧详情卡状态合并（彻底消除双态漂移） |
| `fieldtwin-prototype` | `src/pages/RoleWorkspaces.tsx` | P4 补全 12/12 BlueForce BOM 行（统一真实规格参数）+ 全屏 Esc 关闭；P9/OPS 更新 24/24 RLS；P6/P10 文案同步 |
| `fieldtwin-prototype` | `src/pages/RebatesQuotaPage.tsx` | 规则 JSON 预览补齐 Kohler / Nidec Leroy-Somer / ComAp 穿透原厂 |
| `fieldtwin-prototype` | `src/components/warranty/FieldEvidencePanel.tsx` | 绑定 `onManifestLoaded` 初始化当前选中总成，消除硬编码文案回退 |

---

## 四、验收标准与验证计划

1. **DDL 与架构文档**：
   - `04-postgresql-ddl-draft.sql` 中 `ENABLE ROW LEVEL SECURITY` 与 `FORCE ROW LEVEL SECURITY` 计数均为 **24 / 24**；所有 `CREATE POLICY` 保持无环 DAG（`equipment_assets` 不引用 `warranty_claims`/`meter_readings`）；`claim_evidence_blobs` 使用 `STORAGE EXTERNAL`；`client_submission_id` 唯一约束覆盖 3 张现场写入表。
   - `archify/fieldtwin-big-picture.html` 编译成功且 `0 warnings`。
   - 全仓 `0` 处误译「车队」，原型代码 `0` 处 `iframe`。
2. **双端构建与实机浏览器验收（通过 `@http-loopback-ab06a7` / `w45:p1`）**：
   - `fieldtwin-prototype` 桌面端 `npm run build` 0 errors，`mobile-app` `npm run build` 0 errors。
   - 真实 Headless Chrome / Playwright 校验：
     - 桌面端首页 `/`：加载 GLB 成功，点击下方 `#01`、`#04`、`#07`、`#12` 及在 3D 画布点击真实网格，**下方高亮芯片、3D 选中态、右侧详情卡片三者 100% 同步一致**，无任何随机跳变；
     - 桌面端 `/warranty?scenario=lighttower_3d`、`/rebates`、`/role/engineering`（12/12 BOM 行同步）、`/role/it-admin`（24/24 RLS）；
     - 移动端 `mobile-app` 回归验证 0 errors；
     - 全程 `console.error = 0`、`pageerror = 0`、HTTP `>= 400 = 0`。
3. **Git 提交与推送**：
   - 两仓分别 `git commit` + `git push`，`git status` 均 100% 干净。

---

## 五、三轮连续零修改审查记录（PLANNING-QUALITY.md 门禁）

- **预审修订（2 轮）**：
  - 修订 1（Coding Agent / RLS 契约视角）：显式补全 `claim_evidence_blobs` 经 `claim_evidences` 联表继承 SELECT 及 `JOIN warranty_claims` 校验 `servicing_dealer_id` 写权限的无环 DAG 深度证明（3→2→1→0），并补充 `FieldEvidencePanel.tsx` `onManifestLoaded` 初始化。
  - 修订 2（文件映射核对）：在第三节文件级实施清单补齐 `src/components/warranty/FieldEvidencePanel.tsx`。
- **Clean Pass 1 / 3（首次接手 Coding Agent 视角）**：复核全部 11 项文件路径、表/列/索引/策略名与 React Props 契约——**零修改（cleanPasses = 1）**。
- **Clean Pass 2 / 3（PostgreSQL 16 / RLS / 运行时数据契约视角）**：复核 `claim_evidences` `CHECK` 约束、`claim_evidence_blobs` `STORAGE EXTERNAL`、24/24 表数分布（读 8+10+6 / 写 19+4+1）、`client_submission_id` 幂等唯一键与 `idx_product_assocs_callout_active` 局部索引——**零修改（cleanPasses = 2）**。
- **Clean Pass 3 / 3（浏览器 QA / UX 工程师视角）**：复核桌面端首页 12 组 3D↔芯片↔右侧卡确定性联动、`BlueForceThreeViewer` `Callout_*` `startsWith` + `Guide_*` 分离 + 孤立模式拾取优先 + 主键/防多指、P4 12/12 BOM 同步、零 `iframe`、零「车队」与 RBAC 价格脱敏——**零修改（cleanPasses = 3，收敛完成，进入一次性实施）**。
