# Design System: FieldTwin — Industrial Swiss Edition

## 1. Visual Theme & Atmosphere
A calibrated, high-craft industrial operations workspace for North American oilfield and jobsite equipment OEMs, dealers, and warranty adjudicators. The atmosphere is **Precision Field Telemetry meets Swiss Architectural Ledger** — calm, authoritative, and tactile, like a finely machined German diagnostic instrument paired with a crisp financial audit book.
- **Density:** Cockpit-Balanced (6/10) — dense enough for serious serial numbers, BOM trees, and line-item adjudication without feeling cramped.
- **Variance:** Offset Asymmetric (7/10) — deliberate 58/42 split-pane workbench, asymmetric KPI strips, and editorial whitespace around key financial verdicts.
- **Motion:** Fluid Tactile (5/10) — restrained spring-physics transitions, subtle micro-pulses on live telemetry indicators, zero gimmicks.

## 2. Color Palette & Roles
Strict warm-stone neutral architecture with **one** calibrated industrial accent (saturation < 80%). Never use pure black (`#000000`), never use AI purple/blue neon gradients.
- **Warm Stone Canvas** (`#F5F4F0`) — Primary application background surface; reduces glare during long adjudication sessions.
- **Machined Paper Surface** (`#FFFFFF`) — Primary panel and table container fill.
- **Subtle Recessed Well** (`#ECEAE4`) — Secondary inset containers, toolbar tracks, and table header rows.
- **Graphite Rail** (`#141416`) — Persistent left navigation rail and primary button fill (Zinc-950 depth, never pure black).
- **Charcoal Ink** (`#18181B`) — Primary headings, key figures, and high-emphasis table values.
- **Weathered Slate** (`#63636B`) — Secondary metadata, field technician notes, and column headers.
- **Hairline Border** (`#E2E0D8`) — Crisp 1px structural dividers and card boundaries (no heavy drop shadows).
- **Signal Amber** (`#C25E00`) — Sole primary accent for active indicators, truncated SRT labor caps, pending review states, and primary focus rings.
- **Field Moss** (`#15803D` on `#ECFDF3`) — Semantic pass state for verified warranty clocks and settled Credit Memos.
- **Alert Crimson** (`#B91C1C` on `#FEF2F2`) — Semantic fault state strictly reserved for 3D fault pins, wear-and-tear rejections, and credit return reversals.

## 3. Typography Rules
- **Display & Section Headings:** `Outfit` (600 SemiBold, tight tracking `-0.025em`) — engineered geometric clarity without corporate stiffness.
- **Body & Interface Labels:** `Geist` (400 Regular / 500 Medium, relaxed `1.5` line-height, max 65ch for technician notes).
- **Technical & Financial Data:** `JetBrains Mono` (500 Medium, `tabular-nums`) — mandatory for all Serial Numbers, Part Numbers, Engine Hours, Fault Codes, SRT hours, and CAD/USD currency columns.
- **Banned Fonts:** `Inter`, `Roboto`, generic system stacks, and all serif fonts inside the workbench.

## 4. Component Stylings
- **Buttons:** Flat machined finish (`6px` radius), zero outer glow, tactile `-1px` active press feedback. Primary fill in Graphite Rail (`#141416`) with crisp white label; secondary in Machined Paper (`#FFFFFF`) with `1px solid #E2E0D8`.
- **Panels & Dividers:** Clean `10px` radius on primary workspace panes with `1px solid #E2E0D8` border and subtle warm ambient shadow (`0 1px 3px rgba(20, 20, 22, 0.04)`). Inside dense audit checklists and tables, prefer clean `1px` horizontal hairline dividers over nested boxes.
- **Status Pills:** Compact `4px` rounded tags in `JetBrains Mono` uppercase `11px` with tinted backgrounds and crisp semantic text — never loud solid neon pills.
- **3D Viewport & Fault Pins:** Clean studio-lit neutral gray/stone backdrop (`#EAE8E2`) framing the exploded CAD generator model; circular `#B91C1C` fault callout pins with `2px` white ring and dark graphite callout tag.
- **Evidence Strip:** Real field photos (analog hour meter, riveted metallic nameplate, signed work order PDF) presented as tactile filmstrip cards with OCR confidence in monospace.

## 5. Layout Principles
- **Persistent Left Rail (`232px`):** Deep Graphite (`#141416`) with crisp amber left-bar active state and grounded operator profile at bottom.
- **Asymmetric Split-Screen Workbench:** 58% Left (3D Exploded Asset Twin + Dual-Dimension Warranty Clocks + Field Evidence & Technician Note) / 42% Right (Deterministic Rule Engine Verdict + Adjudication Line Items + Credit Memo Action).
- **No Generic 3-Equal-Card Rows:** Use asymmetric 2-column splits (62/38) and horizontal stepped trackers for Tiered Rebates & Annual Quota.
- **Responsive Collapse:** Clean single-column vertical stack below `1024px`, zero horizontal scroll, `min-h-[100dvh]`.

## 6. Motion & Interaction
- **Spring Physics:** `cubic-bezier(0.22, 1, 0.36, 1)` for panel switches, pin focus transitions, and progress fills.
- **Perpetual Micro-Interactions:** Subtle breathing pulse on active telemetry status dots and selected 3D fault pins only — never bouncing buttons or distracting scroll cues.
- **Hardware-Accelerated Only:** Animate strictly `transform` and `opacity`.

## 7. Anti-Patterns (Strictly Banned)
- No emojis anywhere in the UI.
- No `Inter` font and no pure `#000000`.
- No purple/blue AI neon glows, glassmorphism clutter, or rainbow gradients.
- No AI copywriting clichés ("Elevate", "Seamless", "Next-Gen", "Supercharge").
- No fake filler metrics or `LABEL // 2026` cyber-slop headers.
- No generic placeholder personas ("John Doe", "Acme Corp") — use grounded North American oilfield context (e.g., Red Deer, Alberta; PowerHaus Equipment Rentals; technician Dave Kowalski).
