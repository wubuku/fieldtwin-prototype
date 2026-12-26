# Product Twin PoC — 前后端分离动态 3D 数字孪生原型

这是一个完全独立、零第三方依赖（仅需 Node.js `>= 18`）的**前后端分离 PoC 应用**，用于验证：

1. **后端（Node.js REST API）**：接收前端上传的「产品数字孪生包（`.zip`）」，在内存中解压校验结构化 JSON（产品主数据、BOM / Product Association、视口配置）与 Three.js `.glb` 三维模型，并持久化到可插拔存储层（当前默认本地文件系统，结构可直接平移至 PostgreSQL + 对象存储 / BYTEA）。
2. **前端（独立静态 SPA）**：初始打开为**完全空状态**（无任何硬编码产品或 BOM），提供上传入口；上传 1 个或多个产品包后，页面动态渲染为完整的「方案三（Three.js）」响应式 3D 数字孪生工作台，并支持在多个已上传产品模型之间自由切换、检视 BOM、拖动爆炸动画滑块以及移动端自适应交互。

---

## 架构设计（面向开发者）

本 PoC 的核心设计目标是验证**「包契约驱动（Package-Driven）的前后端分离 3D 数字孪生架构」**：前端彻底剥离业务数据与硬编码模型，退化为一个通用的声明式渲染壳；所有产品主数据、BOM 关联、3D 视口配置与二进制模型资产均通过标准化 `.zip` 包注入后端，再由 REST API 动态驱动前端状态与 WebGL 渲染管线。

### 1. 系统拓扑与解耦边界

```mermaid
flowchart LR
    subgraph Browser["浏览器（独立前端 SPA · 端口 18702）"]
        UI["响应式 UI 壳<br/>Empty Studio / Desktop Rail / Mobile Sheet"]
        State["应用状态机<br/>products[] / activeProductId / activeGroup"]
        Three["Three.js 渲染管线<br/>GLTFLoader / AnimationMixer / Raycaster"]
    end

    subgraph Backend["Node.js REST API（零依赖 · 端口 18701）"]
        Router["HTTP Router + CORS<br/>backend/server.mjs"]
        Zip["纯 Node ZIP 解析器<br/>backend/zip-parser.mjs"]
        Store["Storage Adapter 接口<br/>backend/storage.mjs"]
    end

    subgraph Storage["持久化层（可插拔）"]
        FS["当前：LocalFileSystemStorage<br/>catalog.json + products/&lt;id&gt;/"]
        PG["生产演进：PostgreSQL + S3 / BYTEA<br/>product / product_assoc / data_resource"]
    end

    UI -->|"上传 .zip (multipart / raw)"| Router
    Router --> Zip
    Zip -->|"校验 JSON + 防 Zip Slip"| Store
    Store --> FS
    Store -. "替换适配器即可迁移" .-> PG
    State -->|"GET /api/products, /detail, /bom"| Router
    Three -->|"GET /api/products/:id/assets/*.glb"| Router
    State <-->|"meshPrefixes 双向联动"| Three
    State <--> UI
```

- **物理进程隔离**：`frontend/serve.mjs`（`18702`）仅充当纯静态资源服务器，`backend/server.mjs`（`18701`）提供带 CORS 头的无状态 REST API；两者可独立部署，前端通过 `?api=<后端API根路径>` 运行时注入后端地址。
- **零第三方运行时依赖**：后端仅使用 Node.js 内置模块（`node:http`、`node:fs`、`node:path`、`node:zlib`），前端通过原生 ES Modules + `importmap` 加载 Three.js `0.170.0`，规避了构建链路与 `node_modules` 噪音，使 PoC 的控制流与数据契约一览无余。

### 2. 核心数据流（上传 → 持久化 → 渲染 → 切换回收）

1. **Ingest（包上传与解析）**：前端以 `FormData`（或 `curl` 以 `multipart/form-data` / 原始 `application/zip`）提交至 `POST /api/packages/upload`。`server.mjs` 限制单包上限 100 MB，提取二进制载荷后交给 `zip-parser.mjs`：
   - 从尾部逆向扫描 EOCD（`0x06054b50`）读取 Central Directory，支持 Stored（`0`）与 Deflate（`8`，`zlib.inflateRawSync`）；
   - 自动忽略 `__MACOSX/` 与 `._*`，自动剥离单层顶层目录（`normalizeZipRoot`），并对所有条目执行 Zip Slip 路径穿越拦截；
   - 强校验 `product.json`、`bom.json` 以及 `manifest.entrypoints.model` 指向的模型文件是否存在。
2. **Persist（仓储抽象与幂等覆盖）**：`LocalFileSystemStorage.savePackage()` 将 `productId` 规范化后写入 `backend/data/products/<safeId>/`（结构化 JSON 与 `assets/` 分离存放），并原子更新 `catalog.json` 摘要索引。重复上传同一 `productId` 时按幂等覆盖语义更新。
3. **Hydrate（并发拉取与声明式绑定）**：前端启动或切换模型时，先拉取 `GET /api/products` 决定进入 `Empty Studio` 还是 `Active Viewer`；选中某个 `productId` 后并发请求 `/api/products/:id` 与 `/api/products/:id/bom`，用返回数据动态填充顶栏标题、规格徽章、相机预设、环境曝光与 BOM 列表，再由 `GLTFLoader` 流式加载 `/api/products/:id/assets/<modelAsset>`。
4. **Interact（数据驱动的 3D ↔ BOM 双向联动）**：
   - **语义绑定**：`bom.json` 中每条 `associations` 记录通过 `meshPrefixes` 声明其对应的 3D 网格命名前缀；
   - **正向联动（BOM → 3D）**：点击 BOM 项遍历 `allMeshes`，克隆材质并点亮 `emissive` 高亮对应子网格；
   - **反向联动（3D → BOM）**：`THREE.Raycaster` 命中网格后通过 `matchBomItem(mesh.name)` 反查对应 BOM 总成并同步桌面 Inspector / 移动端 Bottom Sheet；
   - **动画解耦**：若 `.glb` 包含 `AnimationClip`，自动挂载 `AnimationMixer` 并接管底部爆炸滑块（`0%–100%` 时间轴插值）；若无动画则自动隐藏滑块。
5. **Dispose（多模型切换的显式 GPU 资源回收）**：每次切换或删除模型前，调用 `disposeCurrentModel()` 停止动画混合器、从场景移除根节点并递归 `dispose()` 所有 Mesh 的 `geometry` 与 `material`，防止多模型反复切换造成 WebGL 显存泄漏。

### 3. 响应式 UI 架构

前端采用**单状态源 + 双端视图投影**模式（无 iframe、无两套业务代码）：

- **Desktop（`> 900px`）**：左侧可折叠 BOM 树（`#bomRail`）+ 右侧属性检视器（`#desktopInspector`）+ 顶栏分段视角/图层工具条。
- **Mobile / Tablet（`<= 900px`）**：通过 `@media (max-width: 900px)` 切换为全屏 WebGL 触控视口 + 紧凑顶栏（仅保留模型选择器、上传按钮与视角/图层 Popover 图标）+ 底部可手势拖拉展开的 `Bottom Sheet`（部件详情 / BOM 双标签），展开时自动隐去底部滑块避免遮挡。

### 4. PoC 边界与生产化演进清单

当前实现刻意保持轻量以验证架构闭环；若将该 PoC 升级为生产模块，可按以下明确边界逐项替换：

| 关注点 | 当前 PoC 实现 | 生产化演进方向 |
| :--- | :--- | :--- |
| **存储与索引** | `LocalFileSystemStorage`（本地 JSON + 文件） | 替换 `storage.mjs` 为 PostgreSQL（`product` / `product_assoc` / `data_resource`）+ 对象存储或 PG `BYTEA` |
| **并发与事务** | 单进程同步读写 `catalog.json` | 数据库事务 + 乐观锁，异步队列处理大包解压校验 |
| **上传与分发** | 100 MB 内存缓冲上传、单次整包流式下载 | 分片/预签名直传、HTTP `Range` / `ETag` 缓存、Draco / KTX2 模型压缩 |
| **安全与多租户** | 开放 CORS、无鉴权 | JWT/OIDC 鉴权、租户隔离（PostgreSQL `FORCE RLS`）、MIME 与 glTF 结构深度校验 |

---

## 目录结构

```text
product-twin-poc/
├── README.md                                  # 本架构、运行与验收说明
├── start-poc.command                          # macOS 双击一键启动脚本（含端口冲突检测）
├── backend/
│   ├── package.json                           # ESM 清单（零 npm 依赖，Node >= 18）
│   ├── server.mjs                             # Node.js HTTP REST API 服务（默认端口 18701，开启 CORS）
│   ├── storage.mjs                            # 可插拔存储层实现（LocalFileSystemStorage）
│   ├── zip-parser.mjs                         # 纯 Node 内置 zlib 的 ZIP 解压与 Zip Slip 安全校验器
│   └── data/                                  # 运行时持久化目录（.gitignore 忽略运行时数据，初始为空）
├── frontend/
│   ├── serve.mjs                              # 独立前端静态服务（默认端口 18702，模拟跨域前后端分离）
│   ├── index.html                             # 响应式 UI 页面（Desktop / Tablet / Mobile）
│   └── app.js                                 # 动态 API 拉取、模型生命周期释放、Three.js 交互逻辑
└── sample-packages/                           # 内置 2 个可直接上传测试的示例产品包
    ├── blueforce-4lthb7-standard.zip          # 包 1：BlueForce 4LTHB7+ 移动照明灯塔（12 组 BOM + 爆炸动画）
    └── gtl-solar-skid-demo.zip                # 包 2：GTL Solar Skid S4 光储一体橇块（5 组 BOM + 爆炸动画）
```

---

## 环境要求

- **Node.js**：`v18.0.0` 及以上（推荐 `v20+`），检查命令：`node -v`
- **浏览器**：Chrome / Safari / Edge / Firefox（需支持 WebGL 与 ES Modules；前端通过 CDN 加载 Three.js `0.170.0`，运行页面时浏览器需可访问公网 CDN）
- **无需执行 `npm install`**

---

## 快速启动

### 方式一：macOS 一键启动（最简单）

在 Finder 中双击 `start-poc.command`，或在终端运行：

```bash
cd /Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/docs/drafts/product-twin-poc
./start-poc.command
```

脚本会自动：
1. 在端口 `18701` 启动后端 API 服务；
2. 在端口 `18702` 启动独立前端静态服务；
3. 自动用默认浏览器打开前端地址 `localhost:18702`；
4. 按 `Ctrl+C` 即可同时优雅关闭前后端两个进程。

### 方式二：手动双终端启动（推荐用于观察前后端分离日志）

**终端 1 — 启动后端 API（端口 18701）：**

```bash
cd /Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/docs/drafts/product-twin-poc/backend
node server.mjs
```

看到 `Product Twin PoC Backend listening on 127.0.0.1:18701` 即表示就绪。

**终端 2 — 启动前端静态服务（端口 18702）：**

```bash
cd /Users/yangjiefeng/Documents/wubuku/fieldtwin-prototype/docs/drafts/product-twin-poc/frontend
node serve.mjs
```

看到 `Product Twin PoC Frontend listening on 127.0.0.1:18702` 后，在浏览器地址栏访问 `localhost:18702`。

> **自定义端口 / 远程后端**：后端支持通过 `PORT` 环境变量修改端口；前端支持在地址栏追加 `?api=<后端API根路径>` 参数指向任意后端实例。

---

## 端到端功能验证与验收清单

建议按以下 7 个步骤逐项验收：

### 步骤 1：验证初始空状态与后端连接
1. 打开前端页面 `localhost:18702`。
2. **预期结果**：
   - 页面不展示任何硬编码的产品名称、BOM 或 3D 模型；
   - 居中显示空状态卡片，支持点击选择文件或直接拖拽 `.zip` 文件上传；
   - 卡片内显示绿色连接状态，表明前端已成功连通后端 `/api/health` 与 `/api/products`（此时产品列表为空）。

### 步骤 2：上传第 1 个产品包（BlueForce 4LTHB7+）
1. 点击上传按钮（或直接拖入），选择 `sample-packages/blueforce-4lthb7-standard.zip`。
2. **预期结果**：
   - 上传完成后自动退出空状态，进入 3D 数字孪生主界面；
   - 顶部栏动态显示 `BlueForce 4LTHB7+` 及型号/规格摘要徽章（全部来自后端 `product.json`）；
   - 3D 视口渲染出灯塔完整爆炸图模型与 12 组编号标注；
   - 左侧 BOM 树（移动端为底部抽屉）动态加载 12 项装配件（`01–12`）。

### 步骤 3：验证方案三全量 3D / BOM / 动画交互
1. **爆炸动画**：拖动底部滑块从 `0%` 到 `100%`，或点击播放/暂停按钮，模型应在「合拢态」与「爆炸态」之间平滑插值过渡。
2. **双向联动**：
   - 在左侧 BOM 列表中点击任意总成（或通过搜索框过滤），右侧 Inspector 展示该部件的型号、BOM 编码、数量、材质与技术参数，3D 模型对应组件高亮显示；
   - 直接在 3D 视口中点击模型的某一部分，左侧 BOM 列表与右侧 Inspector 同步选中对应总成。
3. **视图控制**：切换预设视角（等轴测、前视、顶视等）、重置镜头、切换标注显示/隐藏，交互流畅无报错。

### 步骤 4：上传第 2 个产品包并验证多模型动态切换
1. 点击顶部栏的 `+ 上传包` 按钮，选择 `sample-packages/gtl-solar-skid-demo.zip`。
2. **预期结果**：
   - 顶部栏下拉选择器中出现第 2 个产品：`GTL Solar Skid S4`；
   - 视口自动释放上一个模型的几何体/材质/动画混合器，并无缝切换渲染光储一体橇块 3D 模型；
   - BOM 列表更新为该产品的 5 项装配件，拖动底部爆炸滑块可验证其独立的 `Skid_Explode` 爆炸动画；
   - 在下拉框中来回切换 `BlueForce 4LTHB7+` 与 `GTL Solar Skid S4`，每次切换模型、BOM、参数与预设镜头均完全同步，无残留模型或内存泄漏。

### 步骤 5：验证持久化（刷新页面不丢失）
1. 在浏览器中按 `Cmd+R` / `F5` 强制刷新页面。
2. **预期结果**：前端重新请求 `GET /api/products`，两个已上传产品依然存在并自动恢复展示；检查 `backend/data/catalog.json` 与 `backend/data/products/` 可看到持久化后的结构化 JSON 与 `.glb` 文件。

### 步骤 6：验证移动端 / 平板响应式适配
1. 在桌面浏览器打开开发者工具（`Cmd+Option+I`），切换设备模拟器为 `iPhone 14 Pro`（390×844）或 `iPad Air`（820×1180）；或在同一局域网手机浏览器访问 `<本机局域网IP>:18702`。
2. **预期结果**：
   - 移动端顶部栏紧凑排布，支持模型切换与上传；
   - 3D 视口全屏触控友好（单指旋转、双指缩放）；
   - BOM 列表与部件详情自动收起为可滑动的底部 Bottom Sheet，不遮挡 3D 操作区。

### 步骤 7：验证删除模型与回到空状态
1. 点击顶部栏的删除按钮，依次删除已上传的两个模型。
2. **预期结果**：
   - 每删除一个模型，后端同步清理 `backend/data/products/<productId>/` 并更新 `catalog.json`；
   - 当最后一个模型被删除后，前端自动优雅回退到步骤 1 的初始空状态上传界面。

---

## 后端 REST API 契约与命令行自测

后端默认监听 `127.0.0.1:18701`，支持通过 `curl` 直接做接口级验证（在 `product-twin-poc/` 目录下执行）：

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/api/health` | 健康检查与存储适配器信息 |
| `GET` | `/api/products` | 查询已上传产品目录列表 |
| `POST` | `/api/packages/upload` | 上传 `.zip` 产品包（支持 `multipart/form-data` 或原始 `application/zip`） |
| `GET` | `/api/products/:productId` | 获取单个产品的 `product.json`、`viewer-config.json` 与 `manifest.json` |
| `GET` | `/api/products/:productId/bom` | 获取单个产品的 `bom.json`（Product Association 结构） |
| `GET` | `/api/products/:productId/assets/*` | 拉取产品包内静态资源（如 `.glb` 模型文件） |
| `DELETE` | `/api/products/:productId` | 删除产品记录与存储资产 |

**命令行 `curl` 快速自测示例**（后端启动后执行）：

```bash
# 1. 健康检查
curl -s 127.0.0.1:18701/api/health

# 2. 查看空目录
curl -s 127.0.0.1:18701/api/products

# 3. 上传示例包 1
curl -s -X POST -F "package=@sample-packages/blueforce-4lthb7-standard.zip" \
  127.0.0.1:18701/api/packages/upload

# 4. 查询已上传产品 BOM
curl -s 127.0.0.1:18701/api/products/blueforce-4lthb7-plus/bom | head -c 400

# 5. 清理测试数据（可选）
curl -s -X DELETE 127.0.0.1:18701/api/products/blueforce-4lthb7-plus
```

---

## 产品包（`.zip`）规范说明

如果你想自行打包新的 3D 产品上传测试，只需将以下 5 个文件压缩为标准 `.zip`（支持 Stored 与 Deflate 压缩方式，根目录直接包含以下文件或外包一层顶层文件夹均可）：

```text
my-product-package.zip
├── manifest.json          # 包元信息：schemaVersion, packageId, entrypoints.model
├── product.json           # 产品主数据：productId, productName, modelNumber, brand, category, subtitle, summaryPills
├── bom.json               # BOM 关联：parentProductId, assocTypeId, associations[]（含 calloutNum, meshPrefixes, specs 等）
├── viewer-config.json     # 视口配置：defaultExplosionPct, defaultSelectedCallout, calloutPrefix, environmentExposure, cameraPresets
└── assets/
    └── model.glb          # glTF 2.0 二进制三维模型（建议将爆炸动画合并为单条主 AnimationClip）
```

具体字段示例可直接解压 `sample-packages/gtl-solar-skid-demo.zip` 查看参考。

---

## 存储演进说明

当前 PoC 的 `backend/storage.mjs` 封装了清晰的仓储接口（`listProducts` / `savePackage` / `getProductDetail` / `getProductBom` / `getAssetPath` / `deleteProduct`），默认落地为本地文件系统（`backend/data/`）。向生产架构演进时，仅需替换该适配器即可对接：

- **PostgreSQL**：将 `product.json`、`bom.json`、`viewer-config.json` 映射至 `product`、`product_assoc`、`data_resource` 表；
- **对象存储 / PG BYTEA**：将 `assets/model.glb` 存入 S3 / MinIO 或 PostgreSQL `data_resource` 二进制存储。

前端与 REST API 契约无需任何改动。
