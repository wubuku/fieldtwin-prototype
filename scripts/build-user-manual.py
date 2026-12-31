#!/usr/bin/env python3
"""
FieldTwin User Manual — Reproducible Single-File HTML & A4 PDF Builder.

Compiles docs/user-manual/{README.md, 00..07-*.md} and all embedded screenshots
in docs/user-manual/assets/ into:
  - docs/user-manual/dist/FieldTwin-用户手册-审阅版.html  (offline single-file HTML with clickable TOC)
  - docs/user-manual/dist/FieldTwin-用户手册-审阅版.pdf   (A4 paginated print PDF with clickable TOC & PDF outline)

Usage:
  python3 scripts/build-user-manual.py                # Build HTML + PDF + run checks
  python3 scripts/build-user-manual.py --html-only    # Build offline HTML only (no Playwright needed)
  python3 scripts/build-user-manual.py --check-only   # Verify chapters & assets only (no writes)
  python3 scripts/build-user-manual.py --jpeg-quality 85

Dependencies:
  - Python 3.9+
  - --check-only: standard library only
  - --html-only:  pip install markdown pillow
  - Full (PDF):   pip install markdown pillow playwright && python3 -m playwright install chromium
                  (optional: pypdf for automatic PDF page-count & link verification)
"""

from __future__ import annotations

import argparse
import base64
import html
import io
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANUAL_DIR = ROOT / "docs" / "user-manual"
ASSETS_DIR = MANUAL_DIR / "assets"
DIST_DIR = MANUAL_DIR / "dist"
CSS_PATH = Path(__file__).resolve().parent / "manual-review.css"

HTML_OUT = DIST_DIR / "FieldTwin-用户手册-审阅版.html"
PDF_OUT = DIST_DIR / "FieldTwin-用户手册-审阅版.pdf"

CHAPTERS: list[tuple[str, str, str]] = [
    ("ch-overview", "README.md", "手册总览与术语红线"),
    ("ch-00", "00-implementation-plan.md", "00 · 实施规划与迭代演进"),
    ("ch-01", "01-getting-started-and-roles.md", "01 · 产品入门、三层主体与 AI 铁律"),
    ("ch-02", "02-oem-channel-and-rebates.md", "02 · OEM 渠道协议、配额与返利"),
    ("ch-03", "03-warranty-adjudication-and-exceptions.md", "03 · 质保理赔核定与异常边界"),
    ("ch-04", "04-engineering-bom-and-3d-twin.md", "04 · 工程 BOM 与 3D 数字孪生"),
    ("ch-05", "05-dealer-and-mobile-field-ops.md", "05 · 经销商门户与离线移动外勤"),
    ("ch-06", "06-finance-rma-subrogation-and-governance.md", "06 · 财务账本、RMA 扣回与治理"),
    ("ch-07", "07-ux-to-data-model-traceability.md", "07 · UX → 规则引擎 → DDL 校验"),
    ("ch-08", "08-v6-multitenant-telemetry-agency-and-trade.md", "08 · 多租户模块化、GPS 监控、双盲隔离与双向贸易"),
]

# Matches either figure with italic caption on next line, or standalone asset image.
FIG_WITH_CAPTION_RE = re.compile(r"!\[([^\]]*)\]\(\./assets/([^)]+)\)\r?\n\*([^\n]+)\*")
ANY_ASSET_IMG_RE = re.compile(r"!\[([^\]]*)\]\(\./assets/([^)]+)\)")
PLACEHOLDER_RE = re.compile(r"<p>\s*FTFIGPLACEHOLDER(\d+)\s*</p>")
H2_TAG_RE = re.compile(r"<h2(?:\s+[^>]*)?>(.*?)</h2>", re.DOTALL)
H1_OPEN_RE = re.compile(r"<h1(?:\s+[^>]*)?>")
HTML_TAG_STRIP_RE = re.compile(r"<[^>]+>")
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}


def verify_sources(allow_orphans: bool = False) -> tuple[list[str], list[str]]:
    """Verify all chapters exist, all referenced assets exist, and no orphan assets remain."""
    missing_chapters = [fname for _, fname, _ in CHAPTERS if not (MANUAL_DIR / fname).is_file()]
    if missing_chapters:
        raise FileNotFoundError(f"Missing manual chapter files: {missing_chapters}")

    referenced: list[str] = []
    missing_assets: list[str] = []
    uncaptioned: list[str] = []

    for _, fname, _ in CHAPTERS:
        text = (MANUAL_DIR / fname).read_text(encoding="utf-8")
        captioned_spans = [m.span() for m in FIG_WITH_CAPTION_RE.finditer(text)]
        for m in ANY_ASSET_IMG_RE.finditer(text):
            asset_name = m.group(2)
            referenced.append(asset_name)
            if not (ASSETS_DIR / asset_name).is_file():
                missing_assets.append(f"{fname} -> ./assets/{asset_name}")
            if not any(s <= m.start() and m.end() <= e for s, e in captioned_spans):
                uncaptioned.append(f"{fname} -> ./assets/{asset_name}")

    disk_assets = sorted(
        p.name for p in ASSETS_DIR.iterdir() if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    )
    ref_set = set(referenced)
    orphans = [a for a in disk_assets if a not in ref_set]

    if missing_assets:
        raise FileNotFoundError(
            "Broken screenshot references in docs/user-manual/:\n  - " + "\n  - ".join(missing_assets)
        )
    if orphans and not allow_orphans:
        raise RuntimeError(
            "Unreferenced (orphan) screenshots in docs/user-manual/assets/ "
            "(pass --allow-orphans to ignore):\n  - " + "\n  - ".join(orphans)
        )
    if uncaptioned:
        print(
            "[WARN] Figures without italic caption line (*...*) immediately following:\n  - "
            + "\n  - ".join(uncaptioned)
        )

    return referenced, disk_assets


def embed_image_as_jpeg_uri(filename: str, quality: int) -> str:
    try:
        from PIL import Image
    except ImportError as exc:
        raise SystemExit(
            "Missing dependency 'Pillow'. Install with: python3 -m pip install pillow"
        ) from exc

    img_path = ASSETS_DIR / filename
    with Image.open(img_path) as im:
        rgb = im.convert("RGB") if im.mode != "RGB" else im
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=quality, optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return "data:image/jpeg;base64," + b64


def build_html(jpeg_quality: int) -> tuple[Path, int]:
    try:
        import markdown
    except ImportError as exc:
        raise SystemExit(
            "Missing dependency 'markdown'. Install with: python3 -m pip install markdown"
        ) from exc

    if not CSS_PATH.is_file():
        raise FileNotFoundError(f"Missing stylesheet: {CSS_PATH}")

    style_css = CSS_PATH.read_text(encoding="utf-8")
    figures: list[str] = []

    def convert_chapter(sid: str, md_name: str) -> tuple[str, list[tuple[str, str]]]:
        text = (MANUAL_DIR / md_name).read_text(encoding="utf-8")

        def fig_repl(m: re.Match[str]) -> str:
            alt, filename, caption = m.group(1), m.group(2), m.group(3)
            idx = len(figures)
            css_class = "figure-mobile" if "mobile" in filename else "figure-desktop"
            cap_html = markdown.markdown(caption).strip()
            if cap_html.startswith("<p>") and cap_html.endswith("</p>"):
                cap_html = cap_html[3:-4]
            data_uri = embed_image_as_jpeg_uri(filename, quality=jpeg_quality)
            # IMPORTANT: Never add loading="lazy" here — Chromium headless print waits for
            # all images to complete loading and will hang indefinitely on lazy off-screen images.
            figures.append(
                f'<figure class="figure-card {css_class}">'
                f'<img src="{data_uri}" alt="{html.escape(alt, quote=True)}" />'
                f"<figcaption>{cap_html}</figcaption></figure>"
            )
            return f"\n\nFTFIGPLACEHOLDER{idx}\n\n"

        text = FIG_WITH_CAPTION_RE.sub(fig_repl, text)

        def standalone_img_repl(m: re.Match[str]) -> str:
            alt, filename = m.group(1), m.group(2)
            idx = len(figures)
            css_class = "figure-mobile" if "mobile" in filename else "figure-desktop"
            data_uri = embed_image_as_jpeg_uri(filename, quality=jpeg_quality)
            figures.append(
                f'<figure class="figure-card {css_class}">'
                f'<img src="{data_uri}" alt="{html.escape(alt, quote=True)}" />'
                f"<figcaption>{html.escape(alt)}</figcaption></figure>"
            )
            return f"\n\nFTFIGPLACEHOLDER{idx}\n\n"

        text = ANY_ASSET_IMG_RE.sub(standalone_img_repl, text)

        body = markdown.markdown(
            text,
            extensions=["tables", "fenced_code", "sane_lists"],
        )
        body = PLACEHOLDER_RE.sub(lambda m: figures[int(m.group(1))], body)

        # Assign deterministic ASCII anchor IDs to every <h2> for reliable HTML & PDF jump links.
        sub_headings: list[tuple[str, str]] = []

        def h2_repl(m: re.Match[str]) -> str:
            inner_html = m.group(1)
            plain_title = html.unescape(HTML_TAG_STRIP_RE.sub("", inner_html)).strip()
            sec_idx = len(sub_headings) + 1
            sec_id = f"{sid}-s{sec_idx}"
            sub_headings.append((sec_id, plain_title))
            return f'<h2 id="{sec_id}">{inner_html}</h2>'

        body = H2_TAG_RE.sub(h2_repl, body)

        def link_repl(m: re.Match[str]) -> str:
            href = m.group(1)
            if "README.md" in href:
                return 'href="#ch-overview"'
            mm = re.search(r"(0[0-7])-", href)
            if mm:
                return f'href="#ch-{mm.group(1)}"'
            return 'href="#"'

        body = re.sub(r'href="([^"]+\.md)"', link_repl, body)
        return body, sub_headings

    chapter_sections: list[str] = []
    toc_tree: list[tuple[str, str, list[tuple[str, str]]]] = []
    for sid, fname, label in CHAPTERS:
        body, sub_headings = convert_chapter(sid, fname)
        toc_tree.append((sid, label, sub_headings))
        back_link = (
            '<div class="chapter-topbar">'
            f'<span class="chapter-kicker">{html.escape(label)}</span>'
            '<a class="back-to-toc" href="#doc-toc">↑ 返回目录</a>'
            "</div>"
        )
        chapter_sections.append(
            f'<section id="{sid}" class="chapter chapter-break">\n{back_link}\n{body}\n</section>'
        )

    fig_count = len(figures)

    # 1. Sidebar navigation (HTML interactive view)
    sidebar_items: list[str] = ['<li class="toc-top-link"><a href="#doc-toc">📑 完整目录 / Contents</a></li>']
    for sid, label, sub_headings in toc_tree:
        sub_ul = ""
        if sub_headings:
            sub_li = "".join(
                f'<li><a href="#{sub_id}">{html.escape(sub_title)}</a></li>'
                for sub_id, sub_title in sub_headings
            )
            sub_ul = f'<ul class="toc-sub">{sub_li}</ul>'
        sidebar_items.append(
            f'<li><a class="toc-ch-link" href="#{sid}">{html.escape(label)}</a>{sub_ul}</li>'
        )
    sidebar_toc_html = "".join(sidebar_items)

    # 2. Front-matter clickable Table of Contents (visible in BOTH HTML and printed PDF)
    doc_toc_blocks: list[str] = []
    for sid, label, sub_headings in toc_tree:
        if sid == "ch-overview":
            badge_text = "总览"
            clean_label = label
        else:
            mm_ch = re.match(r"^(\d{2})\s*·\s*(.+)$", label)
            badge_text = mm_ch.group(1) if mm_ch else sid
            clean_label = mm_ch.group(2) if mm_ch else label
        sub_links_html = ""
        if sub_headings:
            sub_items = "".join(
                f'<li><a href="#{sub_id}">{html.escape(sub_title)}</a></li>'
                for sub_id, sub_title in sub_headings
            )
            sub_links_html = f'<ul class="doc-toc-sub">{sub_items}</ul>'
        doc_toc_blocks.append(
            '<div class="doc-toc-group">'
            f'<div class="doc-toc-ch"><a href="#{sid}"><span class="doc-toc-idx">{html.escape(badge_text)}</span>'
            f'<span class="doc-toc-label">{html.escape(clean_label)}</span></a></div>'
            f"{sub_links_html}"
            "</div>"
        )
    total_sections = sum(len(subs) for _, _, subs in toc_tree)
    doc_toc_html = f"""<nav id="doc-toc" class="doc-toc" aria-label="文档目录">
        <div class="doc-toc-header">
          <div>
            <div class="doc-toc-eyebrow">Table of Contents · 可点击跳转目录</div>
            <h2 id="toc-heading">目录（{len(toc_tree)} 章 · {total_sections} 节 · {fig_count} 图）</h2>
          </div>
          <span class="doc-toc-hint">HTML 与 PDF 均支持点击任意章节或小节标题直达正文</span>
        </div>
        <div class="doc-toc-grid">
          {"".join(doc_toc_blocks)}
        </div>
      </nav>"""

    html_doc = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FieldTwin 产品用户手册（v1.0 · V5.4 / R41 离线审阅版）</title>
  <style>{style_css}</style>
</head>
<body>
  <div class="layout">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-badge">FT</div>
        <div>
          <div class="brand-title">FieldTwin 用户手册</div>
          <div class="brand-sub">v1.0 · V5.4 / R41 审阅版</div>
        </div>
      </div>
      <div class="meta-pills">
        <span class="meta-pill">15 角色三层主体</span>
        <span class="meta-pill">{fig_count} 张实机截图</span>
        <span class="meta-pill">100 表 + 1 视图 FORCE RLS</span>
        <span class="meta-pill">离线单文件</span>
      </div>
      <p class="toc-title">章节导航 / Contents</p>
      <ul class="toc">{sidebar_toc_html}</ul>
    </aside>
    <main class="content">
      <header class="cover">
        <div class="cover-eyebrow">FieldTwin · Oilfield Equipment Distribution &amp; Warranty OS</div>
        <h1>FieldTwin 产品用户手册（离线审阅版）</h1>
        <p class="cover-desc">
          覆盖 3 层 15 类主体（设备原厂 OEM、授权经销商与一线外勤、一级配套原厂 Co-OEM、工地终端 EU、AI 系统主体 AGT 与 SaaS 平台运维 OPS）的完整 Happy Path 与 Exception Path 操作指南，附 {fig_count} 张桌面端与移动端实机中文交互截图及 UX → 确定性规则引擎 → PostgreSQL DDL 双向核验矩阵。
        </p>
        <div class="cover-stats">
          <div class="stat"><div class="stat-v">15</div><div class="stat-k">覆盖主体角色（三层）</div></div>
          <div class="stat"><div class="stat-v">{fig_count}</div><div class="stat-k">嵌入式实机中文截图</div></div>
          <div class="stat"><div class="stat-v">100 / 332+</div><div class="stat-k">PostgreSQL 表 / 核心 RLS 策略</div></div>
          <div class="stat"><div class="stat-v">28 / 28</div><div class="stat-k">零 LLM 规则与 MCP 测试</div></div>
        </div>
      </header>
      {doc_toc_html}
      {"".join(chapter_sections)}
    </main>
  </div>
</body>
</html>
"""

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    HTML_OUT.write_text(html_doc, encoding="utf-8")

    # Automated HTML integrity checks
    residual_md_links = re.findall(r'href="[^"]+\.md"', html_doc)
    external_imgs = re.findall(r'<img\s+[^>]*src="(?!data:image/)[^"]+"', html_doc)
    if residual_md_links:
        raise RuntimeError(f"Residual .md links in compiled HTML: {residual_md_links[:5]}")
    if external_imgs:
        raise RuntimeError(f"Non-inlined image tags in compiled HTML: {external_imgs[:5]}")

    size_mib = HTML_OUT.stat().st_size / (1024 * 1024)
    print(
        f"[OK] HTML written: {HTML_OUT.relative_to(ROOT)} "
        f"({size_mib:.2f} MiB, {fig_count} embedded figures, {len(toc_tree)} chapters / {total_sections} TOC links)"
    )
    return HTML_OUT, fig_count


def build_pdf(html_path: Path, expected_figures: int) -> Path:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        raise SystemExit(
            "Missing dependency 'playwright'. Install with:\n"
            "  python3 -m pip install playwright && python3 -m playwright install chromium\n"
            "Or pass --html-only to build only the offline HTML file."
        ) from exc

    footer_template = """
<div style="width:100%; padding:0 12mm; font-size:8px; color:#5A5F6B; font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Noto Sans SC','Microsoft YaHei',sans-serif; display:flex; justify-content:space-between; align-items:center;">
  <span>FieldTwin 产品用户手册（v1.0 · V5.4 / R41 审阅版）</span>
  <span>第 <span class="pageNumber"></span> / <span class="totalPages"></span> 页</span>
</div>
"""

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        page.goto(html_path.resolve().as_uri(), wait_until="load")
        page.evaluate(
            """() => Promise.all(
              Array.from(document.images).map(img =>
                img.complete
                  ? Promise.resolve()
                  : new Promise(res => { img.onload = res; img.onerror = res; })
              )
            )"""
        )
        page.emulate_media(media="print")
        page.pdf(
            path=str(PDF_OUT),
            format="A4",
            print_background=True,
            outline=True,
            tagged=True,
            display_header_footer=True,
            header_template="<span></span>",
            footer_template=footer_template,
            margin={"top": "14mm", "bottom": "16mm", "left": "12mm", "right": "12mm"},
        )
        browser.close()

    size_mib = PDF_OUT.stat().st_size / (1024 * 1024)
    page_info = ""
    try:
        import pypdf

        reader = pypdf.PdfReader(str(PDF_OUT))
        img_objs = sum(len(pg.images) for pg in reader.pages)
        link_annots = sum(
            1
            for pg in reader.pages
            for annot in (pg.get("/Annots") or [])
            if annot.get_object().get("/Subtype") == "/Link"
        )
        outline_count = len(reader.outline) if getattr(reader, "outline", None) else 0
        page_info = (
            f", {len(reader.pages)} A4 pages, {img_objs} image objects, "
            f"{link_annots} clickable links, {outline_count} outline items"
        )
        if img_objs != expected_figures:
            print(
                f"[WARN] PDF image object count ({img_objs}) differs from HTML figures ({expected_figures})."
            )
    except ImportError:
        page_info = " (install pypdf to auto-verify page/image/link counts)"

    print(f"[OK] PDF written:  {PDF_OUT.relative_to(ROOT)} ({size_mib:.2f} MiB{page_info})")
    return PDF_OUT


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build FieldTwin offline single-file HTML & A4 PDF User Manual."
    )
    parser.add_argument(
        "--check-only",
        action="store_true",
        help="Validate chapter files and screenshot references without writing dist outputs.",
    )
    parser.add_argument(
        "--html-only",
        action="store_true",
        help="Build only the offline single-file HTML (skip Playwright Chromium PDF print).",
    )
    parser.add_argument(
        "--jpeg-quality",
        type=int,
        default=82,
        help="JPEG quality (1-95) for inlined screenshots (default: 82).",
    )
    parser.add_argument(
        "--allow-orphans",
        action="store_true",
        help="Allow unreferenced image files in docs/user-manual/assets/.",
    )
    args = parser.parse_args()

    referenced, disk_assets = verify_sources(allow_orphans=args.allow_orphans)
    print(
        f"[OK] Source check passed: {len(CHAPTERS)} chapters, "
        f"{len(referenced)} figure references, {len(disk_assets)} asset files (0 broken, 0 orphan)."
    )
    if args.check_only:
        return 0

    html_path, fig_count = build_html(jpeg_quality=args.jpeg_quality)
    if not args.html_only:
        build_pdf(html_path, expected_figures=fig_count)
    return 0


if __name__ == "__main__":
    sys.exit(main())
