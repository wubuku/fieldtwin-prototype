# FieldTwin 用户体验级端到端验收测试指南（UX E2E Acceptance · V6.0 28/28）

> **定位**：以「真实最终用户」的视角，在真实浏览器（Playwright Chromium）中对 **Desktop 桌面端（20 路由 / 16 角色）** 与 **Mobile 离线外勤 PWA（4 角色）** 执行全覆盖端到端验收测试（**28/28 项**），覆盖并超越《用户手册 v2.0》基线场景，结合「自动断言 + 截图肉眼确认」闭环验证。

## 1. 核心验收原则

1. **零后门（Zero Backdoors）**：
   - 桌面端仅打开一次根地址 `/`；移动端仅打开一次根地址 `/`。
   - **严禁**通过在浏览器地址栏直接输入 `/role/...`、`/telemetry`、`/trade`、`/warranty` 或 `/rebates` 绕过导航障碍；所有页面跳转、租户/品类/模块切换、角色切换、抽屉/弹窗开关与语言切换必须 100% 通过可见 UI 控件（`TenantModuleBar`、`PersonaSwitcher`、`SidebarRail`、页内按钮、底部 Tab 栏与 `Esc` 快捷键）完成。
   - **严禁**要求最终用户在终端输入命令来让业务功能生效。
2. **最小化 Mock 的测试环境专属硬件仿真（Test-Only Hardware Emulation）**：
   - 仅在测试启动参数与浏览器测试上下文中启用硬件仿真，**不侵入生产业务代码**：
     - **摄像头 / 麦克风 / WebGL GPU**：Chromium 启动参数 `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --enable-webgl --ignore-gpu-blocklist`。
     - **移动端真机触控与视口**：`viewport: 390×844 @2x`、`isMobile: true`、`hasTouch: true`。
     - **油田 GPS 地理定位**：`permissions: ['geolocation']` + `geolocation: { latitude: 56.7267, longitude: -111.3790 }`（偏离授权井场 518 km）。
     - **真实浏览器断网 / 恢复联网**：`context.setOffline(true)` 模拟井场无蜂窝网络下的离线采证、离线 3D 渲染与 409 冲突裁决，随后 `context.setOffline(false)` 模拟返回营地连上 Wi-Fi 完成队列清零同步。
3. **非默认端口与自动清理**：
   - 验收脚本自动在独立非默认端口启动双端 Vite（桌面端 `15179`、移动端 `15181`），测试结束后自动销毁进程并释放端口，避免与常用端口（`5173`/`5179`/`5181`）冲突。
4. **全链路硬门禁（每一步自动核验）**：
   - 零未捕获 JS 异常（`pageerror = 0`）与零 `console.error`；
   - 零横向溢出（`document.documentElement.scrollWidth <= window.innerWidth`）；
   - 严格 `NO PRICING` 校验（P4 / P6 / P8 / P9 / P11 / EU 及移动端全部 4 角色界面零 `$` 货币金额泄露）；
   - 双盲代理隔离校验（原厂A / 原厂B 视角零真实经销商/工地名泄露、零 GPS 地图坐标泄露）；
   - 3D 视口 WebGL `<canvas>` 非空渲染校验；
   - 刷新持久化（`page.reload()` 后角色与语言状态保持一致）；
   - 关键探索态截图输出至 `docs/user-manual/dist/ux-e2e-evidence/`（`.gitignore` 忽略），执行人工/AI 肉眼视觉复核。

## 2. 一键运行命令

在仓库根目录执行：

```bash
npm run test:ux-e2e
```

脚本入口：[`scripts/ux-e2e-acceptance.mjs`](../scripts/ux-e2e-acceptance.mjs)。运行结束后会输出结构化汇总报告 `docs/user-manual/dist/ux-e2e-evidence/report.json` 及关键探索/边界态实机截图。

## 3. 验收覆盖矩阵（26 项：桌面 21 项 + 移动 5 项）

### 3.1 桌面端验收项（D01–D21）

| 编号 | 角色 / 路由 | 覆盖场景（纯 UI 点击到达） | 关键断言与探索性验证点 |
|------|-------------|----------------------------|------------------------|
| **D01** | P1 `/` | 切换中文、3D 爆炸图渲染、`架构透视` X-Ray 开关 | WebGL `<canvas>` 实际尺寸与零溢出 |
| **D02** | 全局 | `AgentAssistDrawer` 6/6 治理铁律按钮全测（含第 6 项双盲越权 `403 AGENCY_ISOLATION_DENIED` 与零 `$` 隔离） | 键盘 `Escape` 关闭抽屉可用性与双盲策略拦截 |
| **D03** | P1 `/warranty` | 侧边栏进入，多理赔 SLA 队列切换与批量核准（`BATCH_SETTLED`）+ 遍历核心规则分支 + `PARTIALLY_APPROVED` | 连续切换全部仿真态无状态污染、无控制台报错 |
| **D04** | P1 `/rebates` | 侧边栏进入，阶梯补单/备件/退货扣回/Spring Breakup；验证 **BlueForce 总代模式下大客户直采锁定禁用**，切至 `示范原厂租户` 后解锁 | 多租户 `business_mode` 驱动的直采渠道锁与多开关重算稳定性 |
| **D05** | P2 `/role/channel` | 菜单切换进入，条款溯源→激活 `v2.2`→`v2.1 SUPERSEDED`、WCB、模板、价目表、宽限期、经销商解约与孤儿设备池交接、区域不可抗力豁免 | 负向门禁：核验前激活按钮状态校验 + 不可抗力/孤儿交接断言 |
| **D06** | P3 `/role/finance` | 暂存修复、Outbox 推进与死信重推、月末轧差、USD→CAD 汇兑、60 天逾期 AR 信用冻结与返利抵应收、侧边栏进 `/rebates` | 跨页 `FINANCE AUDIT` 角色隔离横幅与 Append-Only 抵销行验证 |
| **D07** | P4 `/role/engineering` | 3D 画布、批次召回、交叉料号、选装特征、资料可见范围 | 严格 `NO PRICING` 零 `$` 断言 |
| **D08** | P5 `/role/dealer-service` | 新建索赔草稿（整机阻断 + 部件提交）、过户、外协单机派工授权/撤销、50 MiB 拦截、重复 409、侧边栏查工单 | 负向门禁：`WHOLE_UNIT` 模式下提交按钮必须 `disabled` |
| **D09** | P6 `/role/field-mobile` | 菜单切换进入交互式现场外勤离线同步监控（`409` 裁决预览 + 同步归零）与 4 角色交接矩阵 | 严格 `NO PRICING` 零 `$` 断言 |
| **D10** | P7 `/role/dealer-exec` | 召回通告 `FSB-2026-014` 签收排期 + FY27 续签会签 + 侧边栏进 `/rebates` | 真实 `page.reload()` 刷新持久化：角色/语言/路由不丢失 |
| **D11** | P8/P9/P10/P11/P12/EU/AGT/OPS | 纯 UI 菜单遍历其余 8 类主体及深度交互（原厂B 50%/50% 反报价与绑定仲裁、P9 RLS/CAN-Bus/通讯目录、P10 合规冻结/自批拦截/申诉/善意特批、P11 码头 SN 不符危废隔离仓、P12 旧件押金/AOG 急调/借项争议、EU 三场景与 PDI 归档、OPS 30m TTL 一次性撤销 `HTTP 409`） | 全量主体深度交互零崩毁 + P8/P9/P11/EU 零 `$` 断言 |
| **D12** | 探索性专项 | 业务流中途切换 `EN`/`ZH`、浏览器原生 `Back / Forward`、窄屏 `1024×768` | 英文模式 0 中文字符泄漏断言 + 窄屏零横向溢出 |
| **D13** | **V6.0** 顶栏 `TenantModuleBar` | 切换 4 租户 / 3 种商业模式（含 `独立租赁商C` `DEALER_OPERATOR` 自用收敛）与 4 套品类预设（含 `轮胎 · 极简质保` 无 GPS 模式） | 验证 3 种模式自适应收敛及轮胎预设隐藏 GPS/3D/返利/贸易入口 |
| **D14** | **V6.0** `/telemetry` | GPS 核心监控中心、模拟 `>72h` 离线降级 `OCR_PHOTO`、模拟小时表倒拨冻结理赔（`METER_ROLLBACK_SUSPECTED`）+ 原厂A 脱敏视图 | 验证倒拨冻结禁用一键理赔按钮 + 上游原厂地图坐标彻底屏蔽 |
| **D15** | **V6.0** 原厂A `/role/oem-factory` & 原厂B `/role/oem-subrogation` | 双盲代理隔离 + 原厂A 越权探针请求未打码原图/经销商联系方式触发 `HTTP 403 AGENCY_ISOLATION_DENIED` | 零下游真名/GPS/商业价泄露 + 403 安全探针拦截落盘 |
| **D16** | **V6.0** P9 `/role/it-admin` | 租户 5 项「对方身份屏蔽」策略矩阵（`identity_masking_policies`）交互切换与生效验证 | 验证 5 项屏蔽策略实时可配且保持严格 `NO PRICING` |
| **D17** | **V6.0** `/trade` | Phase D 贸易全流程 + RFQ 汇率飙升触发 `MARGIN_BELOW_FLOOR (<15%)` 阻断 + 物流 `CUSTOMS_HOLD` 禁铸 SN 台账 | 负向门禁：跌破毛利红线与海关扣留时下游按钮必须 `disabled` |
| **D18** | **V6.0** `/warranty` 代报原厂闸门 | 切至未打码原图触发 `HTTP 422 REDACTION_REQUIRED` 禁用代报；切回 `EXIF_STRIPPED` 通过后生成 `#UP-WC-2026-0891` | 负向门禁：未打码态禁用代报按钮 + 打码态成功落库代理单 |
| **D19** | **V6.0** 全路由模块运行期守卫 & OPS 矩阵 | 首页/P4 `parts3dTwin=false` 2D 降级、P6 `mobileOffline=false` 守卫、EU 大客户原厂直连 `AGENCY_ISOLATION_GUARD` 硬拦截、OPS 四租户开通矩阵 | 全路由模块运行期降级 + 严守 `NO PRICING` 与零品牌泄漏 |
| **D20** | **V6.0** P2 自用守卫 & P7/P12 下游双盲 | `DEALER_OPERATOR` 下 P2 自用守卫；`light_tower_mvp` 下 P7/P12 屏蔽原厂B/C 且锁定 `/rebates` | 下游视图零 `原厂B/原厂C` 泄露 + `rebateQuota=false` 收敛 |
| **D21** | **V6.0** 14/14 桌面角色双盲收口（P5/P10/AGT） | P5 双盲提报话术一致化、P10 四眼超额代报打码闸门、AGT 只读 MCP 双盲策略执行器 | 14/14 桌面工作台 100% 租户感知与双盲隔离一致性 |

### 3.2 移动端验收项（M01–M05）

| 编号 | 角色 | 覆盖场景（纯触控到达） | 关键断言与探索性验证点 |
|------|------|------------------------|------------------------|
| **M01** | Mobile P6 自有 | `setOffline(true)` 真断网 + GPS 地理围栏仿真：围栏/工时/500h 保养/换表/ATP=0 邻车调拨 | 真实浏览器离线模式下全流程零报错 + 严格零 `$` |
| **M02** | Mobile P6 3D/L2/L0 & 台账 | 3D 爆炸图滑块与热点选件、L0 自由直报入队、L2 2D BOM 降级选件、设备台账检索 | 探索性空检索 → 空态展示 → 内联「清除」按钮恢复 |
| **M03** | Mobile P6 离线冲突→在线清零 | 真断网裁决 `409` 冲突 → `setOffline(false)` 切 Wi-Fi 同步归零 + `HTTP 412 STALE_ROW_VERSION` 拉取基线重基同步 | 防止断网误标已同步 + 双冲突（`409` + `412`）与恢复联网清零 |
| **M04** | Mobile P6 外协 / EU / P11 | 外协单机隔离 + 到场签到与完工移交、EU 三场景与弱网暂存、P11 多态验真含 `SN_MISMATCH` / 危废隔离仓 + 切 `EN` | 全 4 角色 × 中英双语严格零 `$` + EN 0 中文残留与专属 `<h1>` |
| **M05** | **V6.0** Mobile 脱敏、轮胎无电 3D 回退与上游工厂脱敏 | 照片遮罩打码 + EXIF 清除、轮胎无电 DOT/花纹采集（隐藏 GPS）、轮胎 3D 标签页 2D 回退（零 `<canvas>`）、P6 3D/台账屏蔽原厂B/E | 严格 `NO PRICING` 零 `$` + 零上游工厂/真实品牌泄漏断言 |
