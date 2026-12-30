---
name: build-user-manual
description: 为 FieldTwin 仓库可重复编译并校验离线单文件用户手册审阅版（docs/user-manual/dist/FieldTwin-用户手册-审阅版.html 与 A4 分页 PDF，含文首可点击目录与 PDF 书签大纲），并规范 Playwright 实机截图采集流程。当新增/更新 docs/user-manual/ 章节或 assets/ 截图、校验手册断链/孤儿图、或需要重新生成离线 HTML/PDF 审阅版时触发。
---

# FieldTwin 用户手册离线审阅版构建技能（HTML & A4 PDF）

将 `docs/user-manual/` 下的全部 Markdown 章节与 `docs/user-manual/assets/` 下的实机交互截图，通过仓库内置脚本**可重复、零外部依赖路径**地编译为两份本地审阅产物（位于 `.gitignore` 忽略的 `docs/user-manual/dist/` 目录，不入 Git 仓库）：

- `docs/user-manual/dist/FieldTwin-用户手册-审阅版.html`（离线单文件 HTML：封面统计卡片 + **文首两栏可点击目录 `#doc-toc`** + 左侧两级目录栏 + 章节顶部 `↑ 返回目录` 按钮 + 全部截图以内联 JPEG Data URI 嵌入）
- `docs/user-manual/dist/FieldTwin-用户手册-审阅版.pdf`（A4 分页打印版：**第 2 页起文首可点击目录**、章节页内双向跳转链接、中文页脚 `第 N / M 页`，以及**原生 PDF 侧边书签大纲**）

## 1. 真相源与构建文件

| 文件 | 作用 |
|------|------|
| `scripts/build-user-manual.py` | 主构建与校验脚本（解析仓根路径、检查断链/孤儿图、生成确定性锚点 `#ch-*` / `#ch-*-s*`、渲染文首两栏可点击目录、内联截图、生成 HTML 并调用 Playwright Chromium + `outline=True` 导出带原生书签的 A4 PDF） |
| `scripts/manual-review.css` | Industrial Swiss Edition 离线 HTML 与 `@media print` A4 排版样式表（含 `.toc-page` 两栏目录网格与 `.back-to-toc` 胶囊样式） |
| `docs/user-manual/README.md` + `00`–`07-*.md` | 手册 9 篇源 Markdown 文档 |
| `docs/user-manual/assets/*.png` | 桌面端（`1440×900`）与移动端（`390×844 @2x`）实机交互截图 |

## 2. 环境依赖

```bash
# 仅校验断链与孤儿图：仅需 Python 3.9+ 标准库
python3 scripts/build-user-manual.py --check-only

# 仅编译离线单文件 HTML
python3 -m pip install markdown pillow

# 全量编译离线 HTML + A4 PDF（推荐，含 pypdf 链接与书签自动校验）
python3 -m pip install markdown pillow playwright pypdf
python3 -m playwright install chromium
```

## 3. 标准构建与校验命令

在仓库根目录执行：

```bash
# 1. 仅做章节与截图引用完整性校验（0 断链 / 0 孤儿图）
npm run manual:check
# 等价于：python3 scripts/build-user-manual.py --check-only

# 2. 全量编译离线 HTML + A4 PDF 并自动校验目录锚点、可点击链接与 PDF 书签大纲
npm run manual:build
# 等价于：python3 scripts/build-user-manual.py

# 3. 仅编译离线 HTML（无 Chromium 环境兜底）
python3 scripts/build-user-manual.py --html-only
```

## 4. 新增实机截图的采集规范（Playwright 无头浏览器）

当 UI 原型新增交互分支或需要补录异常路径截图时，按以下固定参数采集，确保手册画面风格与尺寸一致：

1. **启动本地双端服务**：
   - 桌面端：`npm run dev`（监听本地端口 `5179`）
   - 移动端：`cd mobile-app && npm run dev`（监听本地端口 `5181`）
2. **标准视口与命名**：
   - 桌面端：`viewport={"width": 1440, "height": 900}`，`full_page=True`，文件命名 `NN-desktop-<role>-<scenario>.png`
   - 移动端：`viewport={"width": 390, "height": 844}`，`device_scale_factor=2`，`full_page=True`，文件命名 `NN-mobile-<role>-<scenario>.png`（脚本据此自动套用手机竖屏画框）
3. **真实交互驱动**：优先通过真实按钮点击触发目标状态（而非仅静态展示默认页），并在保存后肉眼目检截图，确认文字无截断、无重影、状态标签与正文描述 100% 吻合。

## 5. 新增章节或截图时的编写约定

1. **图注格式**：在 Markdown 中嵌入截图时，紧跟图片下一行写斜体图注，脚本会自动将其封装为 `<figure class="figure-card">` 并按文件名是否包含 `mobile` 自动切换桌面端/移动端画框宽度：
   ```markdown
   ![描述文本](./assets/88-desktop-p10-director-rejected-evidence.png)
   *图 3-11b：具体场景说明，支持行内 `code` 与 **加粗**。*
   ```
2. **章节顺序与目录徽章**：如新增超过 `07` 的新章节文件，须同步在 `scripts/build-user-manual.py` 的 `CHAPTERS` 列表（含目录徽章编号）与 `link_repl` 正则中登记。
3. **无孤儿图红线**：`docs/user-manual/assets/` 中每张截图必须在正文中被引用，否则构建脚本默认报错阻断（临时调试可加 `--allow-orphans`）。

## 6. 自动校验门禁与避坑要点

构建脚本内置 6 项硬性校验：
1. `CHAPTERS` 全部章节文件存在；
2. 全部 `./assets/...` 引用目标存在（`0 broken`）且 `assets/` 目录无未引用文件（`0 orphan`）；
3. 编译后的 HTML 中无残留 `.md` 链接（`href="...md"` 为 `0`），且所有站内 `#anchor` 锚点（含文首目录与 `↑ 返回目录`）0 悬空；
4. 编译后的 HTML 中无未内联的外部/相对路径图片（全部为 `data:image/jpeg;base64,...`）；
5. 若安装 `pypdf`，自动核验 PDF 总页数、可点击页内链接注释数（`/Subtype /Link`）及原生 PDF 书签大纲条目数（`outline`）；
6. 桌面端/移动端代码门禁：`npm run typecheck`、`(cd mobile-app && npm run typecheck)` 与 `npm test`（确定性引擎 + MCP 回归）。

**关键避坑（禁止回归）**：
- **严禁给 `<img>` 添加 `loading="lazy"`**：Playwright Chromium 在无头打印 PDF 前会等待 `document.images` 全部加载完成，带 `loading="lazy"` 的屏幕外图片永远不会触发 `load` 事件，会导致 PDF 导出无限挂起。
- **保留 `outline=True` / `generateDocumentOutline: true`**：这是 Chromium 导出原生 PDF 侧边书签大纲与页内锚点跳转的关键参数，切勿降级回无大纲打印。
- **`dist/` 保持本地忽略**：`docs/user-manual/dist/` 命中仓库 `.gitignore` 中的 `dist` 规则，不强制 `git add -f` 入库，避免每次改字都膨胀 Git 历史十余 MB。
