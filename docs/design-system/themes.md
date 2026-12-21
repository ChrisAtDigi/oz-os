# Themes and vibes

OZ separates **colour** from **shape**. A *theme* sets colours, radii and shadows. A *vibe* sets the interface personality: panel fill, borders, blur, bar heights and how controls are shaped. Any theme works with any vibe.

Source: `src/themes/tokens.ts`, `src/vibes/types.ts`, applied by `src/themes/ThemeProvider.tsx` and `src/vibes/VibeProvider.tsx`. Full values: [tokens.css](tokens.css) / [tokens.json](tokens.json).

---

## 1. The token contract

Components read these variables and nothing else. A new theme must define every **required** variable; **optional** ones are read with a fallback, so a theme can leave them out.

### Theme variables, required

| Variable | Role |
|---|---|
| `--color-bg` | Page background; also the text colour on an accent fill when `--color-on-accent` is not set |
| `--color-panel` | Translucent panel fill (used by frosted vibes) |
| `--color-panel-solid` | Opaque panel fill (windows, menus, the Control Center) |
| `--color-surface` | Raised areas inside a panel: title bars, inputs, chips, segmented tracks |
| `--color-border` | Hairlines and panel edges |
| `--color-text` | Body and heading text |
| `--color-muted` | Secondary text: labels, captions, values |
| `--color-accent` | The one strong colour: selection, current state, primary actions, data |
| `--color-accent-soft` | Accent at low opacity: hover fills, selected backgrounds, badges |
| `--color-secondary` | Supporting colour, used sparingly |
| `--color-secondary-soft` | Secondary at low opacity |
| `--blur-level` | Backdrop blur for frosted vibes (`0px` turns it off) |
| `--wallpaper` | Desktop background (any CSS background) |
| `--radius-sm` `--radius-md` `--radius-lg` `--radius-xl` `--radius-pill` | 4 / 8 / 16 / 24 / 9999px by default; Ember Clay uses 20 and 28 for lg and xl |
| `--shadow-soft` `--shadow-strong` | Resting and lifted elevation |

### Theme variables, optional

| Variable | Fallback | Role |
|---|---|---|
| `--color-accent-text` | `--color-accent` | Accent-coloured **text** when the accent itself is too light to read (Ember Clay light: `#A8391A`) |
| `--color-on-accent` | `--color-bg` | Text placed **on** an accent fill |
| `--clay-raised`, `--clay-raised-sm` | `--shadow-soft` | Soft-UI raised shadow (large, and small for chips and pills) |
| `--clay-pressed` | an inset shadow | Soft-UI pressed-in shadow for tracks and wells |
| `--clay-track` | `--color-surface` | Fill of pressed tracks |
| `--liquid-fill`, `--liquid-fill-dim`, `--liquid-shine`, `--liquid-glow` | none | Gradients for liquid-filled bars (defined, not yet used by a built component) |
| `--color-tooltip-bg`, `--color-tooltip-text` | none | High-contrast tooltip, the one flat surface in soft UI |

### Vibe variables

| Variable | Role |
|---|---|
| `--vibe-panel-bg` | Fill for windows, bars, dock and menus |
| `--vibe-panel-border` | Their border (a full `border` value) |
| `--vibe-panel-blur` | Their backdrop blur |
| `--vibe-window-radius` | Window corner radius |
| `--vibe-topbar-height` | Space reserved at the top; the workspace starts below it |
| `--vibe-dock-height` | Dock height |
| `--vibe-dock-style` | A label (`solid`, `tiles`, `frosted`, `clay`); styles key off `[data-vibe]` instead |
| `--vibe-panel-shadow` (optional) | Elevation for bars and dock in vibes that use shadow for shape |
| `--vibe-control-shadow` (optional) | Pressed look for tracks and wells |

### Motion variables

`--dur-fast` `--dur-base` `--dur-slow` `--stagger` `--pop-scale` `--exit-factor` `--ease-out` `--ease-in-out`. See [effects.md](effects.md#1-motion-tokens).

### Attributes on `<html>`

| Attribute | Set by | Meaning |
|---|---|---|
| `data-theme="<id>"` | ThemeProvider | The theme shown (after light/dark is resolved) |
| `data-vibe="<id>"` | VibeProvider | The vibe; vibe-specific CSS uses `[data-vibe='clay'] .x` |
| `style="color-scheme: light\|dark"` | ThemeProvider | So scrollbars and form controls match |
| `data-reduced-motion="true\|false"` | MotionProvider | System setting or the forced switch; CSS cancels transitions when true |
| `data-theme-switching` | ThemeProvider | Present for one slow duration after a theme change; drives the cross-fade |

In OZ the providers write variables as inline styles on `<html>`, and remove any variable the previous theme or vibe set that the new one does not (`src/themes/applyVars.ts`), so optional variables never linger. Projects using `tokens.css` get the same result from the `[data-theme]` blocks.

---

## 2. Themes

| id | Label | Mode | Background | Accent | Notes |
|---|---|---|---|---|---|
| `cotton-cherry` | Cotton Cherry (default) | dark | `#0d1117` | `#FF277F` | Pink accent, sky-blue secondary `#94DEFF` |
| `midnight-neon` | Midnight Neon | dark | `#060612` | `#00FFCA` | Neon mint, violet secondary |
| `sage-quartz` | Sage Quartz | light | `#f4f6f2` | `#3D8B5E` | The original light theme |
| `amber-graphite` | Amber Graphite | dark | `#141210` | `#FFB940` | Warm amber on graphite |
| `mono-minimal` | Mono Minimal | dark | `#101010` | `#ffffff` | No hue at all |
| `ember-clay` | Ember Clay | light | `#E0E5E1` | `#FF6B3E` | Soft UI; pairs with `ember-clay-dark`; suggests the Soft Clay vibe |
| `ember-clay-dark` | Ember Clay Dark | dark | `#1B1F1D` | `#FF7A4D` | Pairs with `ember-clay` |

### Ember Clay in short

Soft UI ("neumorphism"): every surface is the page colour, and shape comes from a light highlight top-left plus a soft shadow bottom-right, not from borders or fills. One ember orange is kept for data and current state, so it stays special. Origin and full notes: `os-themes.md` in the OZ-OS project folder (not in the repo).

- Raised: windows, cards, bars, dock, selected pills (`--clay-raised`, `--clay-raised-sm`).
- Pressed: tracks, segmented controls, switches, wells (`--clay-pressed` on `--clay-track`).
- Dark variant: the highlight shadow stays at 3–5% white or surfaces look chalky; depth comes mostly from the dark shadow; the tooltip flips to light.
- Needs space: 16–24px between clay elements or the shadows smear together.

---

## 3. Light and dark

A theme can come in both modes. The two themes name each other in `pair`, each with its own `mode`.

- Pickers show **one** swatch per pair (the light member), from `themeFamilies`.
- The user's **Appearance** is `light`, `dark` or `system` (default `system`, saved with the theme). `system` follows `prefers-color-scheme` and updates live.
- `resolveThemeId(themeId, appearance, systemDark)` returns the theme to show. A theme without a pair ignores Appearance.
- The Appearance control appears only when the current theme has a pair.
- A theme change cross-fades `background-color`, `border-color`, `box-shadow` and `color` over `--dur-slow` on `--ease-in-out`; with reduced motion it is instant.
- Live effects follow the mode too: the fluid grid background draws ink on the page colour on light themes ([effects.md](effects.md#3-fluid-grid)).

In another project: store `appearance`, listen to `matchMedia('(prefers-color-scheme: dark)')`, resolve with the same rule, and set `data-theme` to the result.

---

## 4. Vibes

| id | Label | Panels | Border | Radius (window) | Top bar | Dock |
|---|---|---|---|---|---|---|
| `gnome` | GNOME Cards (default) | solid `--color-panel-solid`, no blur | 1px `--color-border` | `--radius-lg` | 32px | 56px |
| `tiles` | Playful Tiles | `--color-surface` | **2px `--color-accent`** | `--radius-xl` | 40px | 68px |
| `macos` | macOS Frosted | translucent `--color-panel`, blurred | 1px `--color-border` | `--radius-xl` | 28px | 64px |
| `clay` | Soft Clay | solid, shaped by shadow | 1px highlight edge | `--radius-xl` | 52px reserved (36px bar floating 8px in) | 64px |

What each vibe changes beyond the variables is in [ui-elements.md](ui-elements.md). Soft Clay works with any theme (it falls back to that theme's shadows), but it is made for Ember Clay. Picking a theme that has a `suggestedVibe` switches to it when coming from a different theme; the user can switch back.

---

## 5. Adding a theme

1. Add the id to `ThemeId` and an entry to `themes` in `src/themes/tokens.ts`: `id`, `label`, `mode`, every required variable, and any optional ones. For a light/dark pair, add both with `pair` pointing at each other.
2. Check contrast (see [color.md](color.md#3-contrast)): text and accent-coloured text at least 4.5:1 on `--color-bg` and `--color-panel-solid`. Add `--color-accent-text` if the accent fails.
3. Run `npm run tokens`, then `npm test` (the pair test checks pairs point at each other with opposite modes).
4. Look at it in every vibe, in the Control Center, Settings and a Motion Lab card.
5. Add it to the table above, the contrast table in color.md, and the change log in [README.md](README.md).
