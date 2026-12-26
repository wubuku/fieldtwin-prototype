---
name: Industrial Digital Twin
stitch_project: projects/9504167646058183315
screens:
  desktop: projects/9504167646058183315/screens/63c6dd00aeca4d4a852cd9353df977d6
  mobile: projects/9504167646058183315/screens/733faeaad64f4dcf8efee65401840c38
colors:
  surface: '#0e131f'
  surface-container-lowest: '#090e1a'
  surface-container-low: '#161b28'
  surface-container: '#1b1f2c'
  surface-container-high: '#252a37'
  surface-container-highest: '#303542'
  on-surface: '#dee2f4'
  on-surface-variant: '#c0c7d4'
  outline: '#8b919e'
  outline-variant: '#414752'
  primary-container: '#0e78d5'
  on-primary-container: '#ffffff'
  secondary: '#38bdf8'
  secondary-fixed-dim: '#7bd0ff'
typography:
  ui: Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif
  mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace
---

# Industrial Digital Twin — BlueForce 4LTHB7+ Responsive 3D BOM Viewer Design System

## Responsive Architecture
- **Desktop (`≥1024px`)**: Full-bleed 3D canvas (`#090E1A`) with minimal `52px` top bar (title, spec pills, view presets, layer toggles), collapsible `280px` left BOM directory (`01–12`), collapsible `300px` right part inspector card, and centered floating bottom timeline pill (`Play/Pause` + `合拢 ↔ 爆炸` scrubber + `tabular-nums` percentage).
- **Tablet (`768px–1023px`)**: Top bar condenses controls cleanly; left BOM directory & right inspector become slide-over drawers toggled from the header, keeping the 3D viewport unobstructed.
- **Mobile (`<768px`)**:
  - Compact `52px` floating top bar with brand icon + `BlueForce 4LTHB7+` + 3 touch-friendly `40×40px` icon buttons (`视角`, `图层`, `重置`).
  - Unobstructed full-bleed 3D canvas (~65–70% height) with subtle gesture hint (`单指旋转 · 双指缩放`).
  - Touch-friendly floating explosion scrubber bar (`44×44px` Play button + gradient slider + monospace `%` badge).
  - Swipeable / toggleable Bottom Sheet (`部件详情` / `BOM 总成 01-12` segmented tabs) defaulting to compact peek card (`#04 Kohler 柴油发动机总成` + spec chips + expand chevron) so the 3D model is NEVER covered.
