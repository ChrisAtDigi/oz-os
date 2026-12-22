# UI elements

Each element as built in OZ: what it is for, its sizes, the tokens it reads, its states, how it differs per vibe, and its accessibility. Rebuild them in any stack from this; the paths point at the reference code.

Conventions: sizes in CSS px; "raised" and "pressed" mean `--clay-raised(-sm)` and `--clay-pressed` (Soft Clay only); every transition uses the motion tokens.

---

## 1. Layout of the desktop

```
┌──────────────────────────────────────────────┐
│ Prototypes          08:06 AM Mon, Dec 21  ● Theme ⚙ │  top bar  (--vibe-topbar-height)
├──────────────────────────────────────────────┤
│                                              │
│   windows (workspace, below the top bar)     │  wallpaper behind everything
│                                              │
│              ┌──────────────┐                │
│              │  dock (pill) │                │  floats 12px above the bottom
└──────────────┴──────────────┴────────────────┘
```

Layers, bottom to top: wallpaper (z 0) → workspace with windows (z 1) → dock (900) → top bar (1000) → Control Center (1100) → brightness dimmer (5000, lets clicks through). Source: `src/os/Desktop.tsx`.

---

## 2. Top bar

`src/os/TopSystemBar/`

- **Height** `--vibe-topbar-height` (28–40px; Soft Clay reserves 52px for a 36px bar floating 8px in from the edges, pill radius, raised).
- **Left:** "Prototypes" button, opens the launcher. 12px / 500, `--color-text`, hover `--color-accent-soft`.
- **Centre:** clock, time 13px / 500 + date 11px muted. Tabular numbers in Soft Clay.
- **Right:** Control Center button: an accent dot (8px), the current theme's name, and a sliders icon. `aria-expanded` and `aria-controls` reflect the panel. Open state uses `--color-accent-soft` (Soft Clay: pressed).
- Fill `--vibe-panel-bg`, `--vibe-panel-border` on the bottom edge, blur `--vibe-panel-blur`.

## 3. Dock

`src/os/Dock/`

- Centred pill floating 12px above the bottom (14px in Soft Clay), height `--vibe-dock-height`, padding 8×14, radius `--radius-pill` (Tiles: `--radius-xl`), `--shadow-strong`.
- **Items:** 42×42, radius `--radius-md`, icon 24px. Hover: `--color-accent-soft` fill. Soft Clay: circular, raised on hover, pressed and scaled to 0.96 while pressed.
- **Open indicator:** 4px accent dot 6px below the icon (5px in Soft Clay).
- Pinned apps first; running unpinned apps after a 1px divider.
- `nav` with `aria-label="Dock"`.

## 4. Windows

`src/os/WindowManager/`

- Fill `--vibe-panel-bg`, border `--vibe-panel-border`, radius `--vibe-window-radius`, `--shadow-strong`. Minimum 320×220.
- **Focus shows as depth:** the focused window gets a deeper shadow and a 1px `--color-accent-soft` ring. Soft Clay: unfocused `--shadow-soft`, focused `--shadow-strong`, no ring.
- **Title bar:** 36px, `--color-surface`, 1px bottom border; title centred, 12px / 500, muted. Soft Clay: transparent, no line.
- **Window buttons:** three 12px circles on the left (close `#ff5f57`, minimise `#ffbd2e`, maximise `#28c840`, the familiar desktop convention). Soft Clay: 13px raised grey circles; close turns accent on hover; pressed on click. Each has an `aria-label`.
- **Resize:** invisible 6px strips on edges, 12px squares on corners.
- **Maximised:** fills the workspace, no radius or side borders. A maximised window pauses live wallpapers behind it.
- Content area is a size container (`container: oz-window / inline-size`), so prototypes lay out against their window, not the viewport.

## 5. Control Center

`src/os/ControlCenter/`. Quick settings; Settings → Appearance holds the full versions.

- Panel: fixed, 6px under the top bar, 12px from the right, **316px** wide, padding 14 (16 in Soft Clay), gap 12, radius `--radius-lg`, `--shadow-strong`, scrolls if the screen is short. Opens from the top-right corner with the pop scale.
- `role="dialog"`, labelled "Control Center"; focus moves into it on open.
- **Closes on:** the same button, Escape (focus returns to the button), a press outside it.
- **Rows, in order:** Theme (one swatch per theme) · Appearance (only for a light/dark theme) · Vibe · Background, plus "Stir with cursor" when the background is live · Reduce motion · Brightness · footer with measured fps, open window count, and "All settings".
- Row header: label 12px / 500 left, current value 11px muted right.

## 6. Controls

`src/os/ControlCenter/ControlCenter.module.css` and `src/prototypes/settings/AppearancePanel.module.css`.

### Segmented control (one of a few)

- Track: `--color-surface`, 1px border, radius `--radius-md` (Settings: pill), padding 3, gap 2.
- Segments share the width; 11–12px / 500; unselected muted, hover `--color-text`.
- Selected: accent fill with `--color-on-accent` text. Soft Clay: the track is pressed (`--clay-track` + `--clay-pressed`), and the selected segment is a raised pill in `--color-panel-solid` with accent-text.
- `role="radiogroup"` with an `aria-label`; each segment `role="radio"` with `aria-checked`.
- Use for 2–4 short, mutually exclusive options. More than 4, or long labels: a list or menu.

### Switch (on/off that applies at once)

- 36×20 track, pill radius, `--color-surface` + 1px border; 14px white thumb with a small shadow, moves 16px.
- On: accent fill. Disabled: 55% opacity, not-allowed cursor, plus a one-line reason under the label (for example "Your system asks for less motion").
- Soft Clay: pressed track, accent when on.
- A real `<button role="switch" aria-checked>`, labelled by its row.

### Theme swatch

- 28px circle, diagonal split: theme background / theme accent. Hover scale 1.08.
- Selected: 2px ring in the panel colour, then a 2px accent ring. Soft Clay: raised; selected becomes pressed with an accent ring.
- `role="radio"` in a radiogroup, `aria-label` = theme name.

### Slider

- Native `<input type="range">`, full width, `accent-color: --color-accent`, with `aria-valuetext` (for example "68%"). The value is shown in the row header.

### Stat chip

- 10px muted text on `--color-surface`, padding 2×6, radius `--radius-sm`, tabular numbers. Soft Clay: pressed pill.

### Badge (for example "Live")

- Small outline pill: 9px / 600 uppercase, letter-spacing 0.06em, padding 1×6, accent-text text, 1px accent border, no fill. Never the only signal: it sits next to a label.

### Text link button

- 11–12px, accent-text colour, underline on hover.

### Focus ring

- Default: the browser ring, which the theme colours can affect. Soft Clay sets `:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 3px }` everywhere, because shadows alone do not show focus. New projects should set a visible ring in every theme.

## 7. Settings cards

`src/prototypes/settings/AppearancePanel.tsx`

- Sections: title (heading) + one line of description + a grid of cards.
- Cards: preview image on top, label, one short description; selected = accent border and `--color-accent-soft` fill.
- Vibe grid: `repeat(auto-fill, minmax(130px, 1fr))`. Theme grid: `minmax(100px, 1fr)`.
- Picker cards are `role="radio"` buttons in a radiogroup where the choice is exclusive.

## 8. Desktop background

`src/os/Desktop.tsx`, `src/os/wallpapers/`

- The theme's `--wallpaper` is always underneath, so a live background never flashes empty while it loads.
- The background choices are Gradient (the theme's own), Pulse (colour pulse, [effects.md §3a](effects.md#3a-colour-pulse-desktop-background)) and Fluid grid. Pulse is animated but does not react to the cursor, so it has no "Stir with cursor" switch.
- Live backgrounds (the fluid grid) load only when chosen, react only to the pointer over bare desktop (not windows, dock or bars), pause while a window is maximised and in a hidden tab, and show a still frame with reduced motion. See [effects.md](effects.md#3-fluid-grid).

## 9. Brightness dimmer

A fixed black layer over everything at opacity `1 − brightness` (brightness 30–100%), `pointer-events: none`. Saved as `oz-os-display`.

## 10. Tablet mode

`src/stores/deviceStore.ts`, `src/os/useDeviceMode.ts`, `src/os/NavBar/`

The shell's touch layout for tablets and phones. **Settings → System → Device mode:** Auto (default), Tablet, Desktop. Auto picks tablet when the main pointer is coarse and can't hover (`(pointer: coarse) and (hover: none)`). Saved as `oz-os-device`. The live mode is on `<html data-device="tablet|desktop">`, so CSS can size things for fingers. Desktop mode is unchanged.

- **Windows:** everything opens maximised, and switching into tablet mode maximises what's already open. There's no maximise/restore button and no double-click restore. The title bar is 48px; the close and minimise dots are 22px with an invisible 44px tap ring.
- **Maximised windows stop above the nav bar** (`--oz-nav-height`: 64px plus the safe area) so the bar never covers a game's own controls.
- **Dock:** hidden while any window is showing. On the desktop it's back, and the nav bar steps aside.

### Nav bar

A frosted pill at the bottom edge, about 58% panel colour, blurred and saturated behind. Its top corners are 28px; at the bottom, two 18px "shoulders" (quarter-circle masks of the same fill) curve it into the screen edge so it looks poured from the edge rather than floating. A 1px inner highlight runs along the top.

- **Buttons (64×48, glyphs 24px drawn in SVG):** Back ◁ closes the window on top and brings forward the one used before it. Home ○ minimises everything. Open windows ▢ opens the switcher. Pause ❚❚ shows only when the window on top is a game with `pausable: true` in its manifest.
- **Press:** a liquid squish (`scaleX 1.12, scaleY 0.86`, snappy spring). Reduced motion: no squish, and the bar fades in rather than sliding up.

### Open-windows switcher

A blurred backdrop with a centred grid of cards (150–180px, 4:3, icon and title), most recently used first. Tap a card to switch to it; the × (44px) closes that window. "Done", tapping the backdrop or Escape dismisses it. Focus starts on the first card. With nothing open it says "Nothing is open." Cards pop in with a short stagger; reduced motion fades them only.

### Pausing games

`usePauseRequest(onPause)` (`src/os/WindowManager/usePauseRequest.ts`): the nav bar's Pause raises the window's `pauseSignal`, and the game runs its own pause path and shows its own pause screen. Resuming is always in the game. Never fires on mount or when focus changes.

---

## Rules for new elements

- Read only the token contract ([themes.md §1](themes.md#1-the-token-contract)). Add per-vibe differences as `[data-vibe='x'] .element` rules, not new variables, unless several elements share them.
- Interactive elements: native buttons and inputs, an accessible name, visible focus, a target of at least 24×24 (44×44 on touch).
- Popovers and panels: open from their trigger with the pop scale, close on the trigger, Escape and an outside press, and return focus to the trigger.
- States to design every time: rest, hover, pressed, focus, selected, disabled (with a reason), loading, empty, error.
