# Product Twin PoC — 前后端分离动态 3D 数字孪生原型

这是一个完全独立、零第三方依赖（仅需 Node.js `>= 18`）的**前后端分离 PoC 应用**，用于验证：

1. **后端（Node.js REST API）**：接收前端上传的「产品数字孪生包（`.zip`）」，在内存中解压校验结构化 JSON（产品主数据、BOM / Product Association、视口配置）与 Three.js `.glb` 三维模型，并持久化到可插拔存储层（当前默认本地文件系统，结构可直接平移至 PostgreSQL + 对象存储 / BYTEA）。
2. **前端（独立静态 SPA）**：初始打开为**完全空状态**（无任何硬编码产品或 BOM），提供上传入口；上传 1 个或多个产品包后，页面动态渲染为完整的「方案三（Three.js）」响应式 3D 数字孪生工作台，并支持在多个已上传产品模型之间自由切换、检视 BOM、拖动爆炸动画滑块以及移动端自适应交互。

---

## 目录结构

```text
product-twin-poc/
├── README.md                                  # 本运行与验收说明
├── start-poc.command                          # macOS 双击一键启动脚本（同时拉起前后端并打开浏览器）
├── backend/
│   ├── package.json                           # ESM 清单（零 npm 依赖，Node >= 18）
│   ├── server.mjs                             # Node.js HTTP REST API 服务（默认端口 18701，开启 CORS）
│   ├── storage.mjs                            # 可插拔存储层实现（LocalFileSystemStorage）
│   ├── zip-parser.mjs                         # 纯 Node 内置 zlib 的 ZIP 解压与 Zip Slip 安全校验器
│   └── data/                                  # 运行时持久化目录（初始为空，上传后自动生成）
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
- **浏览器**：Chrome / Safari / Edge / Firefox（需支持 WebGL 与 ES Modules；前端通过 CDN 加载 Three.js `0.169.0`，运行页面时浏览器需可访问公网 CDN）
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
