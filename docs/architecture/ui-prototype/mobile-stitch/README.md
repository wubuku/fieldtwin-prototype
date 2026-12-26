# FieldTwin Mobile App — Stitch 设计稿归档与原型截图

本目录归档了 **FieldTwin Field Service Technician（P6 现场维修技师）移动端 App** 的 Stitch 设计稿元数据索引，以及对应独立可运行移动端原型（`fieldtwin-prototype/mobile-app/`）的真实浏览器验证截图（`390×844 @2x` = `780×1688 PNG`）。

## 设计系统与权限红线

- **Stitch 项目**：`FieldTwin - Oilfield Equipment Dealer & Warranty SaaS`
- **设计系统**：`FieldTwin Industrial Swiss Edition`（`#F5F4F0` 暖石底色、`#141416` 石墨主按钮、`#C25E00` 信号琥珀、`#15803D` 在保绿、`#B91C1C` 故障红、`Outfit` + `Geist` + `JetBrains Mono`）
- **角色隔离**：面向极寒油田现场技师（Dave Kowalski，`-28°C · Red Deer Pad #14`），**最小 48px+ 防寒手套触控热区**，严格隐藏商业采购价、折扣率、阶梯返利与贷项单金额（`NO PRICING SHOWN`）。

## 已归档 3 屏 Stitch 核心界面

| 序号 | Stitch 界面名称 | Screen ID | 尺寸 | 核心功能 |
| :--- | :--- | :--- | :--- | :--- |
| 01 | `FieldTwin — Offline Field Capture (Mobile)` | `a598c26b20e94dce9a79aa48295012d8` | `780 × 2166` | `-28°C` 离线横幅、铭牌扫码与双维质保缓存、小时表 OCR（`1,842.4 HRS`）、多图证据条、语音波形手记与极寒腐蚀覆写开关 |
| 02 | `FieldTwin — Offline Sync Queue & Cached Packs` | `0edaa418e88549d7937fce03018a8d05` | `780 × 2062` | 弱网/离线切换与仅 Wi-Fi 上传开关、待上传队列（含小时表读数冲突裁决）、预缓存离线包（`G100-T4F` 3D BOM / SRT / **184 台**车队质保时钟） |
| 03 | `FieldTwin — Mobile 3D Cutaway Part Picker & SRT Lookup` | `6edeb31ce83e4bfbba3c2cd732872ece` | `780 × 1842` | 移动端 `G100-T4F` 3D 剖面四热点选件（高亮 `#03 启动马达总成 ST-4420-12V`）、SRT `1.5 HRS CAP`、30 天 RMA 退件提醒与一键回填报修草稿 |

## 独立可运行移动端前端原型（已实机验证）

- **仓库位置**：`wubuku/fieldtwin-prototype` 下的独立子项目 `mobile-app/`（端口 **`5181`**，与桌面端 `5179` 物理隔离，并避开本机 `5180` 端口）
- **技术栈**：React 18 + Vite + TypeScript + Tailwind CSS（支持 EN / 中文双语切换、真实 `localStorage` 离线队列、联网/断网模拟切换、小时表冲突裁决弹窗、四热点 3D 剖面选件）
- **真实浏览器验证截图**（Google Chrome 159 + Playwright，`390×844 @2x`，`0 page error`，`0 console error`，`0` 图片破图）：
  - `screenshots/01-capture-en.png` — 离线采集页（英文，`780×1688`）
  - `screenshots/02-twin-3d.png` — 3D 剖面四热点选件（`#03` 高亮，`780×1688`）
  - `screenshots/03-sync-queue.png` — 离线同步队列与缓存离线包（`780×1688`）
  - `screenshots/04-assets-zh.png` — 车队资产缓存台账（中文，`780×1688`）
