# FieldTwin — 多租户工业设备数字孪生与经销质保结算原型（V6.0）

**FieldTwin** 是面向北美及全球工业移动设备（移动照明灯塔、拖车式柴油发电机、工业加热器、UTV、轮胎等）的多租户 SaaS 平台原型，采用 **React 18 + Vite + TypeScript + Tailwind CSS + 原生 Three.js WebGL**（桌面端工作台 + `mobile-app/` 移动端离线 PWA），并配套确定性规则引擎、MCP Server、PostgreSQL 16 数据模型（96 张表 + 1 脱敏视图）与 214 张仿真截图的离线用户手册。

## 核心能力全景（V6.0）

- **多租户 SaaS × 三种商业模式 × 四套产品预设**：支持 `BlueForce` / `示范总代B`（`MASTER_DISTRIBUTOR`）、`示范原厂(直营)`（`DIRECT_OEM`）与 `独立租赁商C(自用)`（`DEALER_OPERATOR`），可在运行时动态切换 10 个业务模块开关与 4 套行业预设（`light_tower_mvp`、`tire_minimal`、`utv_dealer`、`full_enterprise`）。
- **16 个桌面端角色 / 20 条路由 + 4 个移动端角色**：完整覆盖总代/主机厂（`P1`–`P4`、`P9`–`P11`）、下游经销商与外协（`P5`–`P7`、`P12`、`P6 外协`）、上游双盲协同原厂（`OEM-A`、`P8`）、终端扫码客户（`EU`）、自动化规则引擎（`AGT`）与平台运维（`OPS`），支持中英文实时切换（EN 0-CJK）与严格 `NO PRICING` 隔离。
- **核心业务工作台**：
  - **设备台账与 GPS 远程监控 (`/telemetry`)**：GPS 在线地图、>72h 离线回退 OCR、小时表回滚防篡改冻结、跨经销商 RLS 与原厂双盲脱敏视图。
  - **3D 零件数字孪生与总览 (`/`)**：原生 Three.js 爆炸图、L0→L3 渐进增强、无电品类 `parts3dTwin=false` 自动降级 2D 序列号/BOM 视图。
  - **质保理赔裁决工作台 (`/warranty`)**：零 LLM 确定性规则引擎（14 种异常路径实时模拟、四眼审批、双盲代理图片打码 HTTP 422 拦截与 `EXIF_STRIPPED` 放行）。
  - **阶梯返利与年度配额 (`/rebates`)**：`INCREMENTAL` vs `CLIFF_RETROACTIVE` 实时试算、退货扣回、春季融雪季考核与直营/总代大客户直采隔离。
  - **双向贸易前半段 (`/trade`)**：自营主交易目录、RFQ 汇率毛利底线拦截、海运清关扣留拦截与清关入库自动铸造序列号。
  - **移动端离线 PWA (`mobile-app/`)**：真实离线采集（地理围栏、工时、500h 保养、换表）、409/412 冲突重基、照片打码与 EXIF 剥离、轮胎无 GPS 模式与全角色零价格隔离。

## 文档导航

- **文档总入口**：[`docs/README.md`](docs/README.md) · [`docs/文档索引.md`](docs/文档索引.md)
- **业务背景与需求原点**：[`docs/业务背景.md`](docs/业务背景.md)
- **项目概览与架构**：[`docs/项目概览.md`](docs/项目概览.md) · [`docs/architecture/README.md`](docs/architecture/README.md)
- **统一词汇表（中英文标准命名）**：[`docs/architecture/GLOSSARY.md`](docs/architecture/GLOSSARY.md)
- **完整用户手册与构建说明**：[`docs/user-manual/README.md`](docs/user-manual/README.md)（10 章 + 214 张仿真截图，一键生成离线 HTML / A4 PDF）
- **UX 自动化验收手册**：[`docs/UX_ACCEPTANCE_TEST.md`](docs/UX_ACCEPTANCE_TEST.md)

## 本地开发与验证命令

```bash
# 1. 启动桌面端原型（localhost:5179）
npm install
npm run dev

# 2. 启动移动端离线 PWA 原型（localhost:5181）
cd mobile-app && npm install && npm run dev
```

```bash
# 类型检查、确定性规则与 MCP 单元测试（34/34）
npm run typecheck
npm test

# 零后门双端 UX E2E 验收（26/26，自动拉起桌面与移动服务）
npm run test:ux-e2e

# 文档死链、禁用术语红线与真实品牌名巡检
npm run docs:lint

# 校验并构建离线用户手册（HTML + A4 PDF 输出至 docs/user-manual/dist/）
npm run manual:check
npm run manual:build
```
