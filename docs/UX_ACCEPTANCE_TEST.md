# FieldTwin 用户体验级端到端验收测试指南（UX E2E Acceptance）

> **定位**：以「真实最终用户」的视角，在真实浏览器（Playwright Chromium）中对 **Desktop 桌面端** 与 **Mobile 离线外勤 PWA** 执行全覆盖端到端验收测试，覆盖并超越《用户手册》基线场景，结合「自动断言 + 截图肉眼确认」闭环验证。

## 1. 核心验收原则

1. **零后门（Zero Backdoors）**：
   - 桌面端仅打开一次根地址 `/`；移动端仅打开一次根地址 `/`。
   - **严禁**通过在浏览器地址栏直接输入 `/role/...`、`/warranty` 或 `/rebates` 绕过导航障碍；所有页面跳转、角色切换、抽屉/弹窗开关与语言切换必须 100% 通过可见 UI 控件（`PersonaSwitcher` 菜单、`SidebarRail` 侧边栏、页内按钮、底部 Tab 栏与 `Esc` 快捷键）完成。
   - **严禁**要求最终用户在终端输入命令来让业务功能生效。
2. **最小化 Mock 的测试环境专属硬件仿真（Test-Only Hardware Emulation）**：
   - 仅在测试启动参数与浏览器测试上下文中启用硬件仿真，**不侵入生产业务代码**：
     - **摄像头 / 麦克风 / WebGL GPU**：Chromium 启动参数 `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --enable-webgl --ignore-gpu-blocklist`。
     - **移动端真机触控与视口**：`viewport: 390×844 @2x`、`isMobile: true`、`hasTouch: true`。
     - **油田 GPS 地理定位**：`permissions: ['geolocation']` + `geolocation: { latitude: 56.7267, longitude: -111.3790 }`（Fort McMurray 油砂矿区，偏离授权井场 518 km）。
     - **真实浏览器断网 / 恢复联网**：`context.setOffline(true)` 模拟井场无蜂窝网络下的离线采证、离线 3D 渲染与 409 冲突裁决，随后 `context.setOffline(false)` 模拟返回营地连上 Wi-Fi 完成队列清零同步。
3. **非默认端口与自动清理**：
   - 验收脚本自动在独立非默认端口启动双端 Vite（桌面端 `15179`、移动端 `15181`），测试结束后自动销毁进程并释放端口，避免与常用端口（`5173`/`5179`/`5181`）冲突。
4. **全链路硬门禁（每一步自动核验）**：
   - 零未捕获 JS 异常（`pageerror = 0`）与零 `console.error`；
   - 零横向溢出（`document.documentElement.scrollWidth <= window.innerWidth`）；
   - 严格 `NO PRICING` 校验（P4 / P6 / P9 / P11 / EU 及移动端全部角色界面零 `$` 货币金额泄露）；
   - 3D 视口 WebGL `<canvas>` 非空渲染校验；
   - 刷新持久化（`page.reload()` 后角色与语言状态保持一致）；
   - 关键探索态截图输出至 `docs/user-manual/dist/ux-e2e-evidence/`（`.gitignore` 忽略），执行人工/AI 肉眼视觉复核。

## 2. 一键运行命令

在仓库根目录执行：

```bash
npm run test:ux-e2e
```

脚本入口：[`scripts/ux-e2e-acceptance.mjs`](../scripts/ux-e2e-acceptance.mjs)。运行结束后会输出结构化汇总报告 `docs/user-manual/dist/ux-e2e-evidence/report.json` 及 9 张关键探索/边界态实机截图。

## 3. 验收覆盖矩阵（用户手册基线 + 超越手册的探索性路径）

| 编号 | 端/角色 | 覆盖场景（纯 UI 点击/触控到达） | 超越手册的探索性验证点 |
|------|---------|----------------------------------|------------------------|
| **D01** | Desktop P1 `/` | 切换中文、3D 爆炸图渲染、`架构透视` X-Ray 开关 | WebGL `<canvas>` 实际尺寸与零溢出 |
| **D02** | Desktop 全局 | `AgentAssistDrawer` 5/5 治理铁律按钮全测 | 键盘 `Escape` 关闭抽屉可用性 |
| **D03** | Desktop P1 `/warranty` | 侧边栏进入，**多理赔 SLA 队列切换与批量核准 (`BATCH_SETTLED`)** + 遍历 10 项核心规则仿真 + `PARTIALLY_APPROVED` | 连续切换全部仿真态与队列无状态污染、无控制台报错 |
| **D04** | Desktop P1 `/rebates` | 侧边栏进入，阶梯补单/备件/退货扣回/大客户直采/Spring Breakup | 多开关叠加交互下的实时重算稳定性 |
| **D05** | Desktop P2 `/role/channel` | 菜单切换进入，条款溯源→激活 `v2.2`→`v2.1 SUPERSEDED`、WCB、模板、价目表、宽限期、经销商解约与孤儿设备池交接、**区域不可抗力豁免 (`FM-2026-AB-COLD`)** | **负向门禁**：核验前 `ACTIVE` 激活按钮状态校验 + 不可抗力/孤儿交接断言 |
| **D06** | Desktop P3 `/role/finance` | 暂存修复、Outbox 推进与死信重推、月末轧差、USD→CAD 汇兑、60 天逾期 AR 信用冻结与返利抵应收 (`$48,200→$29,700`)、侧边栏进 `/rebates` | 跨页 `FINANCE AUDIT` 角色隔离横幅与 Append-Only 抵销行验证 |
| **D07** | Desktop P4 `/role/engineering` | 3D 画布、批次召回、交叉料号、选装特征、资料可见范围 | **严格 `NO PRICING` 零 `$` 断言** |
| **D08** | Desktop P5 `/role/dealer-service` | 新建索赔草稿（整机阻断 + 部件提交）、过户、**外协单机派工授权/撤销 (`ASSIGNED_SCOPED→REVOKED`)**、50 MiB 拦截、重复 409、侧边栏查工单 | **负向门禁**：`WHOLE_UNIT` 模式下提交按钮必须 `disabled` |
| **D09** | Desktop P6 `/role/field-mobile` | 菜单切换进入**交互式现场外勤离线同步监控（`409` 裁决预览 + 同步归零）与 4 角色交接矩阵** | **严格 `NO PRICING` 零 `$` 断言** |
| **D10** | Desktop P7 `/role/dealer-exec` | **OEM 召回通告 `FSB-2026-014` 签收排期 (`ACKNOWLEDGED_SCHEDULED`)** + FY27 续签会签 + 侧边栏进 `/rebates` | **真实 `page.reload()` 刷新持久化**：确认角色/语言/路由不丢失 |
| **D11** | Desktop P8/P9/P10/P11/P12/EU/AGT/OPS | 纯 UI 菜单遍历其余 8 类主体及深度交互（**P8 50%/50% 反报价 + 僵局绑定仲裁 `ARB-2026-0419` 终局锁定**、P9 RLS/连接器/外协熔断/通讯目录、P10 合规冻结 `AUDIT-2026-0419` + 自批拦截/申诉/善意特批、P11 码头序列号不符/危废隔离仓 `BIN-HAZ-04` + 实验室复检、P12 旧件押金/AOG 急调 + 借项单争议、**Desktop EU 三场景切换 + 井场托管双签与 PDI 调试档案归档**、**OPS 超 30m/只读写入拦截 + TTL 演进与一次性撤销 `HTTP 409`**） | 全量 15 主体深度交互零崩毁 + P9/P11/EU 零 `$` 断言 |
| **D12** | Desktop 探索性专项 | 业务流中途切换 `EN`/`ZH`、浏览器原生 `Back / Forward`、窄屏 `1024×768` | **英文模式 0 中文字符泄漏断言** + 窄屏零横向溢出与历史栈无异常 |
| **M01** | Mobile P6 自有 | `setOffline(true)` 真断网 + Fort McMurray GPS 仿真：围栏/工时/500h保养/换表/ATP=0邻车调拨 | 真实浏览器离线模式下全流程零报错 + 零 `$` |
| **M02** | Mobile P6 3D/L2/L0 & 台账 | 3D 爆炸图滑块与热点选件、L0 (`LH-750K`) 自由直报并保存草稿 `OF-2026-023` 入队、L2 (`LT20-LED`) 2D BOM 降级选件、设备台账检索 | **探索性空检索**（`NONEXISTENT_XYZ_999`）→ 空态展示 → 内联「清除」按钮恢复 |
| **M03** | Mobile P6 离线冲突→在线清零 | 真断网裁决 `409` 冲突（必保 `DRAFT`）→ `setOffline(false)` 切 Wi-Fi 同步归零 + **`HTTP 412 STALE_ROW_VERSION` 乐观锁拉取基线重基同步 (`REBASED_SYNCED v5`)** | 防止断网误标已同步 + 双冲突（`409` + `412`）与恢复联网真实清零 |
| **M04** | Mobile P6 外协 / EU / P11 | 外协设备台账单机 1 台隔离 + 外协到场签到与完工移交 (`ON_SITE → SUBCONTRACTOR_HANDOVER_READY`)、EU 三场景完整路由 + 工单进度时间线与弱网离线暂存同步 (`QUEUED_OFFLINE → SYNCED_DISPATCHED`)、P11 多态验真含 `SN_MISMATCH` + **手持端收货码头 SN 不符与危废隔离仓 `BIN-HAZ-04` 同构校验** + 切 `EN` | 全 4 角色 × 中英双语严格零 `$` + **EN 0 中文残留与角色专属 `<h1>` 页头断言** |
