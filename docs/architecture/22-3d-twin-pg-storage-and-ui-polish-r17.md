# FieldTwin 第十七轮深度审计与架构/原型演进规划（R17）

> **规划触发背景**：基于真实工业级三维爆炸图案例 `fieldtwin-prototype/docs/drafts/gtl-2026/blueforce-4lthb7-exploded/`（`BlueForce 4LTHB7+` 移动液压 LED 照明灯塔，含 1.37 MiB `.glb`、1.75 MiB 预览图、`.step`/`.fbx`/`.blend` 工程资产、12 大总成 / 50+ 底层 SKU BOM 与硬编码 `viewer_threejs.html`）及最近两次提交（`f1964b790`、`92f980307`），从**资深架构师 + 资深产品经理 + 全栈开发工程师**三重视角，全面反省 V3（R15/R16）领域模型、PostgreSQL DDL、Archify 全景图与桌面端原型，并遵循「**Phase 1 优先使用 PostgreSQL 原生存储三维模型与媒体二进制，暂不引入 AWS S3 等外部对象存储**」的核心约束。

---

## 一、核心诊断：真实 3D 爆炸图案例暴露出的 6 项架构与产品缺口

### A. 架构师视角（数据模型、PostgreSQL 存储与动态 API）

| 编号 | 缺口 / 问题 | 真实案例证据（`BlueForce 4LTHB7+`） | 根因分析 | R17 解决方案 |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | **缺少 PostgreSQL 原生 3D/媒体二进制存储模型** | `BlueForce_4LTHB7+_Exploded.glb`（1,438,556 B ≈ 1.37 MiB）、`Preview.png`（1.75 MiB）、`.step`（0.98 MiB）、`.fbx`（1.21 MiB）、`.blend`（372 KiB）均需持久化并按需下发 | 当前 `products.media_assets_json` 仅存外部 URI，无法在无 S3 的 Phase 1 环境中直接用 PostgreSQL 保存与流式下发 3D 模型 | 新增 **`product_media_assets`（元数据 + `viewer_config_json` + `storage_provider` + `content_sha256`）** 与 **`media_asset_blobs`（1:1 隔离 `BYTEA` + `STORAGE EXTERNAL`）**；元数据与大对象物理分表，确保列表查询不触碰 TOAST 页，复合外键 `(media_asset_id, tenant_id)` 杜绝跨租户错配，全库租户表由 `21` 增至 **`23 / 23`** 全量覆盖读写分离 `FORCE RLS` |
| **A2** | **单字段 `mesh_node_id` 无法表达真实多 Mesh 前缀组与爆炸图标注** | `viewer_threejs.html` 中总成 `#04 Kohler 发动机` 绑定 `["Engine_","ColdStart_","Exhaust_","Gantry_"]` 4 个前缀；`#12 拖车底盘` 绑定 **13 个 Mesh 前缀**；且每条 BOM 边带有 `callout_code`（`"01"`–`"12"`）与计量单位 `EA/SET/KIT` | R15 的 `product_assocs.mesh_node_id VARCHAR(128)` 仅能 1:1 匹配单个节点名，强迫 CAD 工程师合并 Mesh 会破坏 Blender/STEP 原始层级 | 在 `product_assocs` 保留 `mesh_node_id` 兼容的同时，新增 **`uom_code VARCHAR(16)`**、**`callout_code VARCHAR(16)`**、**`media_asset_id UUID`** 与 **`mesh_binding_json JSONB`**（支持 `match_mode: "PREFIX" | "EXACT"`、`patterns[]`、`callout_mesh`、`guide_mesh`） |
| **A3** | **`products` 缺少结构化工程规格字段（`specs_json`）** | `BlueForce_4LTHB7+_BOM.md` 与 3D 卡片均展示型号标识（`KDI1903TCR/G18C`）、材质工艺、参数摘要、亮点标签 Chips（`37 kW`/`水冷三缸`/`涡轮增压`）、整机尺寸/干重与降容曲线 | `products` 表仅有名称、标签与成本，无结构化工程参数承载位 | 在 `products` 表新增 **`specs_json JSONB NOT NULL DEFAULT '{}'::jsonb`**，统一服务于整机、总成与底层零件，不破坏 R15 无静态成品/零件枚举的统一抽象 |
| **A4** | **缺少面向前端 3D 交互的动态按需 API 契约** | `viewer_threejs.html` 将 `BOM_GROUPS`、`CAMERA_PRESETS` 与 `./BlueForce_4LTHB7+_Exploded.glb` 全部硬编码在 HTML 内 | 若不定义「轻量清单 JSON + 可缓存二进制流」两段式 API，前端无法动态加载任意机型的 3D 模型与 BOM | 在 `02-phase1-mvp-domain-model.md` 与规划中固化 **2 端点 API 契约**：`GET /api/v1/products/{productCode}/twin-manifest`（纯 JSON，不碰 TOAST）+ `GET /api/v1/media-assets/{mediaAssetId}/content`（流式输出 `BYTEA`，带 `ETag: "<sha256>"`、`304 Not Modified`、`Cache-Control: private, max-age=31536000, immutable`） |

### B. 产品经理与全栈工程师视角（UI 原型与交互体验）

| 编号 | 缺口 / 问题 | 现状核查 | R17 解决方案 |
| :--- | :--- | :--- | :--- |
| **U1** | **`viewer_threejs.html` 硬编码数据与模型路径** | `BOM_GROUPS`（12 组）与 GLB 路径写死在 `<script>` 内，不支持动态数据源、嵌入模式或外部联动 | 新增符合后端 API 契约的 **`blueforce-4lthb7-twin-manifest.json`**（含全部 12 总成、50+ 底层 SKU、Kohler/Leroy-Somer/ComAp 穿透原厂标记、PG `BYTEA` 元数据与 `viewer_config_json`）；重构 `viewer_threejs.html` 通过 `?manifest=...` 动态加载（`file://` 离线打开时优雅回退内置快照），支持 `?embed=1` 精简嵌入模式及 `postMessage` 双向高亮同步 |
| **U2** | **React 桌面端原型未接入真实交互式 3D 爆炸图与 PG 存储透视** | `fieldtwin-prototype` 仅展示静态 JPG（`hero-generator-twin.jpg`）；P4 工程工作台未展示 `BlueForce 4LTHB7+` 真实 L3 资产与 PostgreSQL `BYTEA` 存储元数据；P9/OPS 仍显示旧表数 `21 / 21`；`mockData.ts` 示例片段仍为旧单字段 | 将运行时资源复制到 `fieldtwin-prototype/public/twins/blueforce-4lthb7/`（零额外 npm 依赖、按需懒加载）；在 P4 `EngineeringBomView` 中新增 **`BF-4LTHB7P`（BlueForce 4LTHB7+）** 真实 L3 资产切换、**交互式 3D 爆炸图实时嵌入（`?embed=1`）+ 全屏展开**、**PostgreSQL `BYTEA` 媒体注册表**（显示 `PG_BYTEA`、`1.37 MiB`、`STORAGE EXTERNAL`、`ETag`）及 12 总成 `ProductAssoc` 多前缀绑定明细；同步 `mockData.ts` 示例片段与 P9/OPS 的 `FORCE RLS` 计数为 **`23 / 23`** |

---

## 二、PostgreSQL 原生存储 3D 模型架构决策记录（ADR-R17）

### 为什么 Phase 1 选择「元信息表 + 独立 `BYTEA` 表（`STORAGE EXTERNAL`）」而非 `pg_largeobject` 或 S3？
1. **严格满足无外部设施约束**：Phase 1 仅需一套 PostgreSQL 16+ 即可完整保存 `.glb`（1–15 MiB）、预览图、规格书 PDF 与 CAD 源件，零 S3/MinIO 运维与 IAM 密钥成本。
2. **原生 `FORCE RLS` 多租户隔离**：PostgreSQL 的 `pg_largeobject` 是全局系统表，无法直接挂载租户 RLS；独立的 `media_asset_blobs(media_asset_id, tenant_id, blob_data)` 通过复合外键 `(media_asset_id, tenant_id)` 原生支持 `FORCE RLS` 与 `ON DELETE CASCADE`，杜绝孤儿大对象与跨租户错配。
3. **TOAST 性能优化**：
   - 物理拆分为 `product_media_assets`（高频查询元数据）与 `media_asset_blobs`（低频下载二进制），常规产品目录 / Manifest 查询**完全不触碰 TOAST 页**；
   - 对 `media_asset_blobs.blob_data` 设置 **`ALTER TABLE ... ALTER COLUMN blob_data SET STORAGE EXTERNAL`**，跳过对已压缩 `.glb`/`.png` 的无效 LZ4/pglz 二次压缩 CPU 开销；
   - `PG_BYTEA` 约束上限 `50 MiB`（`52428800` 字节），防止超大原始工程文件撑爆单行；
   - HTTP 下载端点按 `content_sha256` 返回强 `ETag` 与 `Cache-Control: private, max-age=31536000, immutable`，浏览器缓存命中直接 `304`，大幅降低 PG I/O。
4. **平滑演进到 Phase 2 对象存储（零前端改动）**：`product_media_assets.storage_provider` 原生支持 `'PG_BYTEA' | 'EXTERNAL_URI'`。日后若单文件超过 50 MiB 或租户数激增，只需后台异步迁移至 S3/R2、回填 `external_uri` 并清理 `media_asset_blobs` 行，后端 `/api/v1/media-assets/{id}/content` 端点契约保持 100% 不变。

---

## 三、动态 3D Twin 两段式 API 契约（Phase 1 标准）

1. **`GET /api/v1/products/{productCode}/twin-manifest?asOfDate=YYYY-MM-DD`**
   - **职责**：聚合 `products` + `product_media_assets`（不含 `blob_data`）+ 时态切片后的 `product_assocs`（含 2 级总成→底层 SKU、可选 `standard_repair_times`）。
   - **降级保证**：若无 `EXPLODED_3D_GLB` 则 `maturity_level` 返回 `L2`/`L1`/`L0`，前端按成熟度无缝降级，绝不阻塞报修。
2. **`GET /api/v1/media-assets/{mediaAssetId}/content`**
   - **职责**：校验当前会话 `app.tenant_id` 的 `FORCE RLS` 权限；若 `If-None-Match` 匹配 `content_sha256` 返回 `304 Not Modified`；否则流式返回 `media_asset_blobs.blob_data`（或 `storage_provider = 'EXTERNAL_URI'` 时 `302` 至预签名地址）。

---

## 四、一次性实施清单（跨双仓库对齐）

### 仓库 1：`dddml-dotnet-tools/docs/drafts/oilfield-equipment-distribution-saas/`
1. **`04-postgresql-ddl-draft.sql`（升级为 V3.1 / R17）**：
   - `products` 新增 `specs_json JSONB NOT NULL DEFAULT '{}'::jsonb`；
   - **在 `product_assocs` 之前**新增 `product_media_assets`（含 `storage_provider`、`content_sha256 ~ '^[0-9a-f]{64}$'`、PG `BYTEA` `<= 50 MiB` 保护约束、`viewer_config_json`、`UNIQUE (media_asset_id, tenant_id)` 与主资源部分唯一索引）与 `media_asset_blobs`（复合外键 `(media_asset_id, tenant_id)` 保证租户强一致、`BYTEA` + `STORAGE EXTERNAL`）；
   - `product_assocs` 新增 `uom_code`、`callout_code`、`media_asset_id REFERENCES product_media_assets(media_asset_id) ON DELETE SET NULL`、`mesh_binding_json`；
   - 更新第 7 节 `FORCE RLS`：Tier C 增至 **6 张**（+`product_media_assets`、+`media_asset_blobs`），OEM 独占写增至 **19 张**，全库租户表 **`23 / 23`** 无死角覆盖（仍保持无环 DAG）。
2. **`02-phase1-mvp-domain-model.md`**：更新模块 4 说明、Mermaid ER 图（补充 `ProductMediaAsset` 与 `MediaAssetBlob`）、`23 / 23` RLS 计数及动态 3D Twin 两段式 API 契约章节。
3. **`05-user-personas-and-domain-model-reflection.md`**：同步反思 8（补充 R17 PG 原生 3D 存储与多前缀绑定演进）及 `23 / 23` RLS 口径。
4. **`GLOSSARY.md`**：补充 `ProductMediaAsset` / `MediaAssetBlob`、`mesh_binding_json`、`Twin Manifest API` 词条并更新 `23 / 23` RLS 定义。
5. **`README.md`**：登记 `22-3d-twin-pg-storage-and-ui-polish-r17.md` 及 V3.1 DDL 说明。
6. **`archify/fieldtwin-domain-model.erd.json` & `archify/candidate.archify.md` → 重编译 `archify/fieldtwin-big-picture.html`**：同步模块 4 卡片/ERD 属性、`23 / 23` RLS 与 PG 3D 存储设计，通过 `--quality showcase` 零告警验证。

### 仓库 2：`fieldtwin-prototype/`
1. **`docs/drafts/gtl-2026/blueforce-4lthb7-exploded/blueforce-4lthb7-twin-manifest.json`**：按两段式 API 契约结构化 12 大总成、50+ 底层 SKU、Mesh 前缀数组、工程规格 Chips 与 PG `BYTEA` 元数据。
2. **`docs/drafts/gtl-2026/blueforce-4lthb7-exploded/viewer_threejs.html`**：重构为 Manifest 驱动（支持 `?manifest=...`、`?embed=1` 精简嵌入、`postMessage` 双向联动、子件清单展开与 `file://` 回退），消除硬编码。
3. **`public/twins/blueforce-4lthb7/`**：部署 `BlueForce_4LTHB7+_Exploded.glb`、`blueforce-4lthb7-twin-manifest.json`、`viewer_threejs.html`，供 React 原型按需动态加载。
4. **`src/data/mockData.ts`**：同步 `SEMANTIC_LAYERS` 第 2 层示例片段，体现 `mesh_binding_json` 与 `PG_BYTEA`。
5. **`src/pages/RoleWorkspaces.tsx`**：
   - P4 `EngineeringBomView`：升级为支持 **`BF-4LTHB7P`（BlueForce 4LTHB7+）** 与 `G100-T4F` 双 L3 机型切换，内置实时交互式 3D 爆炸图视口（支持点击右侧 12 总成列表联动高亮 3D 模型与全屏查看）、PostgreSQL `BYTEA` 媒体存储注册表卡片（`PG_BYTEA` / `STORAGE EXTERNAL` / `ETag` / `content_sha256`）与多前缀 `mesh_binding_json` 明细；
   - P9 `ItAdminConsoleView` & OPS `PlatformOpsView`：同步 `FORCE RLS` 计数为 `23 / 23`（`19 OEM 独占写 + 3 维修商可写 + 1 现场追加`）。

---

## 五、收敛审计记录（连续 3 轮考古走查零修改）

- **初始成稿**：2026-12-25（基于 `blueforce-4lthb7-exploded/` 全量走查、最近 2 次 commit、`04-postgresql-ddl-draft.sql`、`fieldtwin-domain-model.erd.json` 与 `fieldtwin-prototype` 源码）。
- **审计轮次 1（发现并补全 4 处细节 — 计数重置为 0/3）**：
  1. 补充 `product_media_assets(media_asset_id, tenant_id)` 唯一键与 `media_asset_blobs` 复合外键，数据库层杜绝跨租户错配；
  2. 补充 `PG_BYTEA` `<= 50 MiB` 上限与 `content_sha256` 小写十六进制正则 `CHECK`；
  3. 明确 `product_media_assets` / `media_asset_blobs` 建表顺序位于 `product_assocs` 之前；
  4. 同步更新 `src/data/mockData.ts` 中 `SEMANTIC_LAYERS` 示例片段。
- **审计轮次 2（发现并补全 1 处体验细节 — 计数重置为 0/3）**：
  1. 核查 `mobile-app/src` 确认无旧表数或 `mesh_node_id` 残留引用；为 `viewer_threejs.html` 增加 `?embed=1` 精简嵌入模式，避免在 P4 桌面卡片内嵌时侧栏拥挤，全屏/独立访问时完整显示侧栏与子件树。
- **审计轮次 3（连续无修改 1/3）**：复核 DDL 建表依赖拓扑（`products` → `product_media_assets` → `media_asset_blobs` → `product_assocs`）、23 张租户表读写分离 `FORCE RLS` 无环 DAG（8 Tier A + 9 Tier B + 6 Tier C；19 OEM 独占写 + 3 维修商可写 + 1 现场追加），无遗漏、无修改。
- **审计轮次 4（连续无修改 2/3）**：复核两段式 Twin Manifest API 契约与 `BlueForce_4LTHB7+_BOM.md` 12 总成 / 50+ 底层 SKU、Kohler / Leroy-Somer / ComAp 穿透原厂标记及 L0→L3 渐进降级兼容性，无遗漏、无修改。
- **审计轮次 5（连续无修改 3/3 — 规划收口，进入一次性实施）**：复核 `dddml-dotnet-tools` 与 `fieldtwin-prototype` 待改动文件边界（严守不碰 `dddml-web-studio/`）、统一词汇表与 Archify 展示质量要求，连续三次走查无修改，正式锁定 R17 实施清单。
