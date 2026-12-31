#!/usr/bin/env python3
"""
FieldTwin Documentation & Terminology Guardrail Linter (scripts/docs-lint.py)
=============================================================================
Checks:
1. All relative Markdown links in active docs (docs/*.md, docs/user-manual/*.md,
   docs/architecture/README.md, docs/architecture/GLOSSARY.md) resolve to existing files.
2. Forbidden term redline: '车队' must not appear in active docs or UI source
   except inside explicit prohibition rules (e.g., 严禁/禁止/不要).
3. Forbidden real brand leaks must not appear in UI copy under src/ or mobile-app/src/
   (excluding internal test fixtures and engine lookup keys).
"""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

ACTIVE_DOC_FILES = [
    REPO_ROOT / "README.md",
    *sorted((REPO_ROOT / "docs").glob("*.md")),
    *sorted((REPO_ROOT / "docs" / "user-manual").glob("*.md")),
    REPO_ROOT / "docs" / "architecture" / "README.md",
    REPO_ROOT / "docs" / "architecture" / "GLOSSARY.md",
]

LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
ALLOW_FORBIDDEN_TERM_CONTEXT = ("严禁", "禁止", "不要", "绝对不要", "红线", "误导", "避免")

REAL_BRAND_RE = re.compile(
    r"久保田|ComAp|Leroy-Somer|Kohler|PowerHaus|Kubota|Suncor|斯坦福|Denso|Perkins",
    re.IGNORECASE,
)


def strip_code_fences(text: str) -> str:
    out = []
    in_fence = False
    for line in text.splitlines():
        if line.strip().startswith("```"):
            in_fence = not in_fence
            continue
        if not in_fence:
            out.append(line)
    return "\n".join(out)


def check_doc_links_and_terms() -> tuple[list[str], int]:
    errors: list[str] = []
    links_checked = 0

    for path in ACTIVE_DOC_FILES:
        if not path.exists():
            continue
        rel = path.relative_to(REPO_ROOT)
        content = path.read_text(encoding="utf-8")
        cleaned = strip_code_fences(content)

        # 1. Check relative links
        for match in LINK_RE.finditer(cleaned):
            raw_target = match.group(1).strip().split()[0]
            if (
                raw_target.startswith("http://")
                or raw_target.startswith("https://")
                or raw_target.startswith("mailto:")
                or raw_target.startswith("#")
                or raw_target.startswith("data:")
            ):
                continue
            target_path = raw_target.split("#", 1)[0]
            if not target_path:
                continue
            resolved = (path.parent / target_path).resolve()
            links_checked += 1
            if not resolved.exists():
                errors.append(f"[BROKEN_LINK] {rel} -> {raw_target}")

        # 2. Check forbidden term '车队' outside explicit prohibition explanations
        # 3. Check real brand leaks in active user-manual prose/alt-text (strip ](...) image/file paths)
        check_brand_in_doc = path.parent == (REPO_ROOT / "docs" / "user-manual") and path.name != "00-implementation-plan.md"
        for idx, line in enumerate(content.splitlines(), start=1):
            if "车队" in line and not any(tok in line for tok in ALLOW_FORBIDDEN_TERM_CONTEXT):
                errors.append(f"[FORBIDDEN_TERM] {rel}:{idx}: contains '车队' without prohibition context")
            if check_brand_in_doc:
                prose_only = re.sub(r"\]\([^)]+\)", "]()", line)
                m = REAL_BRAND_RE.search(prose_only)
                if m:
                    errors.append(f"[DOC_REAL_BRAND_LEAK] {rel}:{idx}: matched '{m.group(0)}'")

    return errors, links_checked


def check_src_terms() -> list[str]:
    errors: list[str] = []
    skip_suffixes = (".test.ts", ".test.tsx")
    skip_files = {
        REPO_ROOT / "src" / "domain" / "rule-engine" / "sampleRule.ts",
    }

    for src_root in (REPO_ROOT / "src", REPO_ROOT / "mobile-app" / "src"):
        if not src_root.exists():
            continue
        for root, _, files in os.walk(src_root):
            for fname in files:
                if not fname.endswith((".ts", ".tsx")):
                    continue
                fpath = Path(root) / fname
                if fpath.name.endswith(skip_suffixes) or fpath in skip_files:
                    continue
                rel = fpath.relative_to(REPO_ROOT)
                for idx, line in enumerate(fpath.read_text(encoding="utf-8").splitlines(), start=1):
                    if "车队" in line:
                        errors.append(f"[FORBIDDEN_TERM] {rel}:{idx}: contains '车队'")
                    # Allow explicit internal rule-engine mapping keys passed to pass_through_oem_name
                    if "pass_through_oem_name" in line or "passThroughOemName" in line:
                        continue
                    # Skip the internal formatPassThroughOemLabel lookup branches
                    if "lower.includes(" in line:
                        continue
                    # Skip literal mapping assignments for internal rule engine keys
                    if line.strip().startswith("? 'Kubota'") or line.strip().startswith("? 'ComAp'") or line.strip().startswith("? 'Stamford'"):
                        continue
                    m = REAL_BRAND_RE.search(line)
                    if m:
                        errors.append(f"[REAL_BRAND_LEAK] {rel}:{idx}: matched '{m.group(0)}'")

    return errors


def main() -> int:
    link_errors, links_checked = check_doc_links_and_terms()
    src_errors = check_src_terms()
    all_errors = link_errors + src_errors

    if all_errors:
        print(f"[FAIL] docs-lint found {len(all_errors)} issue(s):")
        for err in all_errors:
            print(f"  - {err}")
        return 1

    print(
        f"[OK] docs-lint passed: {len(ACTIVE_DOC_FILES)} active docs, "
        f"{links_checked} relative links verified, 0 broken links, 0 forbidden terms, 0 brand leaks."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
