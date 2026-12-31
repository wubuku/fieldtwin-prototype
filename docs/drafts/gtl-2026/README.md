# GTL-2026（BlueForce 4LTHB7+ 移动照明灯塔）原始素材与 3D 资产清单

本目录保存 `BlueForce 4LTHB7+` 示范机型在原型建模阶段的原始参考资料与中间导出格式，便于溯源与重新导出 3D 数字孪生资产包。

## 目录结构与引用关系

| 路径 | 内容说明 | 是否被运行时原型直接引用 |
| :--- | :--- | :--- |
| `source-materials/pdfs/` | 3 份原始设备规格书与结构参考 PDF | 否（仅作建模与 BOM 核对参考） |
| `source-materials/images/` | 7 张现场设备外观与内部结构实拍参考图 | 否（仅作建模参考） |
| `blueforce-4lthb7-exploded/BlueForce_4LTHB7+_Exploded.glb` | 面向 WebGL 的 3D 爆炸图 GLB 模型（约 1.44 MB） | **是** — 已发布副本至 `public/twins/blueforce-4lthb7/` 与 `mobile-app/public/twins/` 供原生 Three.js 组件加载 |
| `blueforce-4lthb7-exploded/blueforce-4lthb7-twin-manifest.json` | 3D 网格节点与 BOM/SRT 语义映射清单 | **是** — 已发布副本至 `public/twins/blueforce-4lthb7/`，并由 `docs/drafts/product-twin-poc/` 与主原型引用 |
| `blueforce-4lthb7-exploded/BlueForce_4LTHB7+_BOM.md` | 4LTHB7+ 部件清单与装配层级说明文档 | 否（设计核对文档） |
| `blueforce-4lthb7-exploded/BlueForce_4LTHB7+_Exploded.{blend,fbx,step}` | Blender / FBX / STEP 原始工程导出文件与静态预览图 `Preview.png` | 否（供 CAD / Blender 二次编辑与重新导出 `.glb`） |
| `blueforce-4lthb7-exploded/viewer_threejs.html`、`viewer_model_viewer.html`、`打开3D网页预览.command` | 早期独立单页离线 3D 预览器 | **否（禁止 `<iframe>` 嵌入）** — 仅作本地双击快速预览；主原型桌面端与移动端一律使用原生 React + Three.js 组件渲染 |
| `blueforce-4lthb7-exploded/stitch-design/` | 早期页面视觉草稿素材 | 否（历史草稿归档） |
