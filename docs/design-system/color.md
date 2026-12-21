# Colour

How OZ uses colour. Values live in [tokens.css](tokens.css); roles are defined in [themes.md](themes.md#1-the-token-contract).

---

## 1. Roles, not colours

Components ask for a role (`--color-text`, `--color-accent`), never a hex value. A screen should read correctly in every theme, light or dark, without a change.

| Use | Variable |
|---|---|
| Page | `--color-bg` |
| Window, menu, popover | `--color-panel-solid` (or `--vibe-panel-bg`, which picks per vibe) |
| Inset areas, inputs, tracks, chips | `--color-surface` (`--clay-track` in Soft Clay) |
| Lines and edges | `--color-border` |
| Main text | `--color-text` |
| Labels, captions, values, empty states | `--color-muted` |
| Selected, current, primary, data | `--color-accent` |
| Accent-coloured text (links, selected labels, badge text) | `var(--color-accent-text, var(--color-accent))` |
| Text on an accent fill | `var(--color-on-accent, var(--color-bg))` |
| Hover and selected backgrounds | `--color-accent-soft` |

---

## 2. The accent is for state

- **One accent.** It marks what is selected, current, or the primary action, and data that matters. Everything else stays in text, muted and surface colours.
- **Never a large accent area.** Fills are small (a selected pill, a switch, a dot, a bar). Big accent panels drown the signal. Ember Clay states this outright: orange only for data and state.
- **Never colour alone.** Pair colour with a shape, icon, label or position: a ▲/▼ arrow with a change badge, a dot under the current item, a checkmark, a ring. Colour-blind users and greyscale prints must still read the state.
- **Selected vs not.** In data views, the selected item keeps the full accent and the rest dim (Ember Clay defines `--liquid-fill-dim` for this).
- **Current item marker.** A small accent dot (4–5px) under or beside the item: the dock's open-app dot, the Control Center button's theme dot.

---

## 3. Contrast

Target: WCAG AA. Body text and accent-coloured text at least **4.5:1**; large text (24px, or 19px bold) and non-text shapes (icons, focus rings, control edges) at least **3:1**.

Measured on `--color-bg` (translucent colours blended onto it first):

| Theme | Text | Muted | Accent | Accent text | On accent |
|---|---|---|---|---|---|
| Cotton Cherry | 17.6 | 5.0 | 5.3 | (accent) | 5.3 |
| Midnight Neon | 18.8 | **4.2** | 15.5 | (accent) | 15.5 |
| Sage Quartz | 15.4 | **2.8** | **3.8** | (accent) | **3.8** |
| Amber Graphite | 17.7 | **4.3** | 10.9 | (accent) | 10.9 |
| Mono Minimal | 16.5 | **3.5** | 19.0 | (accent) | 19.0 |
| Ember Clay | 12.4 | 4.9 | 2.2 (shapes only) | 5.0 | 5.6 |
| Ember Clay Dark | 13.8 | 6.4 | 6.5 | 7.4 | 6.5 |

**Known gaps (bold):** muted text is under 4.5:1 in four of the older themes, and Sage Quartz's accent is under 4.5:1 for text. Until those are fixed, keep muted text for non-essential labels at 12px or more, and give Sage Quartz a `--color-accent-text` before using accent text there. Ember Clay was built to pass: its orange `#FF6B3E` is 2.2:1, so it is used only for shapes, and text uses `#A8391A`.

How to check a pair: blend any `rgba` colour over the background first, then compute the WCAG ratio. Re-run for every theme after changing a colour, and update this table.

---

## 4. Making a palette from one colour (golden ratio)

The Colour Tool (`src/prototypes/colour-tool/colour.ts`) derives four colours from one, in HSB:

| Swatch | Rule |
|---|---|
| Main | The colour you pick |
| Accent | Hue − 137.5° (the golden angle), same saturation and brightness |
| Light | Same hue, saturation down, brightness up |
| Dark | Same hue, brightness × 0.382 |

`readableOn()` picks black or white text for a colour, and `paletteToThemeVars()` turns a palette into theme variables. "Apply to OZ" lays them over the current theme until a theme is picked or the page reloads.

---

## 5. Colour in effects and data

- **Fluid grid palette** (`FLUID_PALETTE` in `src/effects/fluid-grid/scene.ts`): magenta `#FF29C7`, violet `#8F3DFF`, blue `#335CFF`, cyan `#1FDBF2`, lime `#9EF233`, amber `#FF9E29`, cycling smoothly. On light themes the same hues are darkened to 74% so they read on a pale page.
- **Liquid bars** (Ember Clay, defined but not yet built as a component): top-to-bottom gradient `--liquid-fill`, dimmed `--liquid-fill-dim` for unselected bars, a highlight stripe `--liquid-shine`, and `--liquid-glow` under full bars in dark mode.
- **Charts and data (proposed, not built in OZ yet).** For a BI tool built on these tokens:
  - One series: `--color-accent`. Comparison or previous period: `--color-muted` or `--color-secondary`.
  - Highlight one item, dim the rest (`--color-accent` vs `--color-accent-soft`).
  - Goal and reference lines: dashed, `--color-muted`.
  - Gridlines: `--color-border`. Axis labels: `--color-muted`.
  - Tooltips: `--color-tooltip-bg` / `--color-tooltip-text` where defined, else `--color-panel-solid` / `--color-text` with `--shadow-strong`.
  - A multi-series categorical palette and sequential/diverging scales are **not defined yet**. Define them in the first project that needs them, check them in light and dark and for colour-blind safety, and add them here.
