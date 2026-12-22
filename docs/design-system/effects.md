# Motion and effects

How things move in OZ, and the catalogue of effects built so far. Source of truth: `src/motion/tokens.ts`. Each Motion Lab card is described in `UI-motion-prototypes-spec.md` at the repo root; to port one, see [§6](#6-motion-lab-catalogue).

---

## 1. Motion tokens

No component writes a literal duration or curve; it reads one of these.

| Token | CSS variable | Default | Use |
|---|---|---|---|
| Fast | `--dur-fast` | 150ms | Hover, press, small state changes, colour transitions |
| Base | `--dur-base` | 220ms | Things appearing: popovers, menus, panels (dropdowns 150–250ms) |
| Slow | `--dur-slow` | 350ms | Larger moves, theme cross-fade |
| Stagger | `--stagger` | 50ms | Delay between items cascading in |
| Pop scale | `--pop-scale` | 0.95 | Start scale for popovers and windows |
| Exit factor | `--exit-factor` | 0.7 | Exits take 70% of the entrance time |
| Ease out | `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Anything entering or responding |
| Ease in-out | `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Anything moving from one on-screen place to another |

### Ready-made transitions (Framer Motion)

`useMotion()` from `src/motion` returns `t`:

| Name | Is | Use for |
|---|---|---|
| `t.fast` / `t.base` / `t.slow` | tween, ease-out | appear, respond |
| `t.move` | base, ease-in-out | sliding highlights, reordering |
| `t.exit` | base × exit factor, ease-out | leaving |
| `t.spring.snappy` | stiffness 420, damping 34 | everyday UI: quick, no overshoot |
| `t.spring.gentle` | 180 / 22 | things returning to rest |
| `t.spring.bouncy` | 400 / 14 | play only, never on serious UI |
| `t.stagger` | seconds | between list items |

Pattern for a popover:

```tsx
const { tokens, t } = useMotion()
<motion.div
  style={{ transformOrigin: 'top right' }}           // the trigger's side
  initial={{ opacity: 0, scale: tokens.popScale }}
  animate={{ opacity: 1, scale: 1, transition: t.base }}
  exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
/>
```

The **Tuning** prototype changes every token live, has a slow-motion switch (everything × 5, springs stretched without changing their overshoot) and a switch to force reduced motion. Tokens it changes are saved.

### Rules

- Animate `transform` and `opacity`. Avoid animating `width`, `height`, `top` or `left`; use `scale` or FLIP / shared layout instead.
- Entrances ease out; on-screen moves ease in-out; exits are faster than entrances.
- The more often something happens, the less it animates (see [ux-laws.md](ux-laws.md#2-interaction-rules)).

---

## 2. Reduced motion and pausing

- `useReducedMotion()` is true when the system asks for less motion or it is forced on (Control Center, Tuning).
- When true: `MotionProvider` sets Framer Motion's `reducedMotion="always"` (transforms skipped, opacity kept) and `data-reduced-motion="true"` on `<html>`, where a global rule makes every CSS transition and animation instant.
- Canvas and WebGL effects draw **one still frame** and ignore the pointer.
- **Continuous effects pause when they cannot be seen:** `useFrameLoop(tick, active)` (`src/hero/useFrameLoop.ts`) runs a requestAnimationFrame loop only while `active` is true (window open and visible, hero on screen, desktop not covered by a maximised window). The step per frame is capped at 50ms, so a paused tab never jumps.

---

## 3. Fluid grid

`src/effects/fluid-grid/`: a WebGL2 stable-fluids simulation that is never drawn directly. Each cell of a square grid samples the colour under its centre and draws a resting dot, a small solid dot for thin colour, or a larger outline square for thick colour (about one cell in eight draws a circle).

- **Used by:** the 5.10 hero (always dark) and the desktop background.
- **Pointer:** moving pushes the fluid and adds colour; a click adds a burst. Three slow drifting sources keep it alive, and ease off while hovered.
- **Hover boost:** while hovered, colour builds faster and shows stronger and brighter, with a soft glow at the pointer in the current colour. Ramps in and out over about a third of a second.
- **Light and dark:** `scene.setSurface({ light, background })`. Dark adds light onto black. Light lays darker ink (hue × 0.74) on the page colour, with grey resting dots. The desktop background follows the active theme's mode live.
- **Cost:** half-float render targets, a capped device pixel ratio, loads only when chosen, pauses when covered or hidden. Without WebGL2 or float render targets it shows a short message instead.
- **API:** `useFluidScene(hostRef, { width, height, active, reduced, overrides?, surface? })` adds a canvas to the host and returns `{ scene, failed }`. Pass pointer positions as 0–1 coordinates with y up: `scene.pointerMove(x, y)`, `pointerDown`, `pointerLeave`. Every tunable number is in `FLUID_DEFAULTS` (`scene.ts`).
- **Static preview:** `FluidGridPreview` is an SVG still, for thumbnails.

### 3a. Colour pulse (desktop background)

`src/os/wallpapers/PulseWallpaper.tsx` + `pulse.module.css`: three large soft radial glows over `--color-bg`, slowly drifting, growing and fading. Pure CSS, no canvas.

- **Colours:** the theme's `--color-secondary` (top left) and `--color-accent` (bottom right), each mixed toward `--color-bg` with `color-mix(in oklab, …)`, plus a faint blend of both wandering through the middle. A dark theme gives deep glows on dark; a light theme gives pastel glows on light. It follows theme and appearance changes live.
- **Timing:** cycles of 23 s, 29 s and 37 s, alternating with ease-in-out, so the glows never line up. These are ambient-effect constants, not UI motion tokens.
- **Cost:** only `transform` and `opacity` animate. Pauses (`animation-play-state`) while a maximised window covers the desktop; the browser stops it in a hidden tab.
- **Reduced motion:** the global rule freezes it on a still frame.
- **Thumbnail:** Settings draws a still version with two percentage-placed gradients.

---

## 4. Theme cross-fade

On a theme or light/dark change, `data-theme-switching` is set on `<html>` for one `--dur-slow`, and a global rule transitions `background-color`, `border-color`, `box-shadow` and `color` with `--ease-in-out`. The reduced-motion rule comes after it and wins, so the switch is instant there.

---

## 5. Hero effects

Full-page sections on the fictional "Lumen" studio page (`src/hero/LumenPage.tsx`), each also a Motion Lab card that opens its prototype.

| # | Effect | Trigger | Built with | Source (`src/prototypes/…`) |
|---|---|---|---|---|
| 5.1 | Exploded view: a product separates into labelled layers | scroll | three.js + 2D canvas | `hero-exploded/` |
| 5.2 | Before/after: a draggable divider wipes between two designs | drag | DOM / CSS | `hero-before-after/` |
| 5.3 | Liquid distortion: a headline ripples or melts | scroll | 2D canvas | `hero-liquid/` |
| 5.4 | Particle portrait: thousands of 3D points react to the cursor | cursor | three.js | `hero-particles/` |
| 5.5 | Dither explosion: an image bursts into dithered streaks | scroll | 2D canvas | `hero-dither/` |
| 5.6 | Magnetic type: letters push away from the cursor and spring back | cursor | DOM + springs | `hero-magnetic-type/` |
| 5.7 | Spotlight reveal: the cursor is a torch; click locks it | cursor + click | DOM / CSS masks | `hero-spotlight/` |
| 5.8 | Gravity headline: letters fall and tumble with physics | load + cursor | matter-js + 2D canvas | `hero-gravity/` |
| 5.9 | Split-flap headline: an airport-board flip | load | DOM / CSS | `hero-split-flap/` |
| 5.10 | Fluid grid: cursor-stirred fluid shown through a grid of squares | cursor | WebGL2 ([§3](#3-fluid-grid)) | `hero-fluid-grid/` |

All pause when off screen and have a reduced-motion version.

---

## 6. Motion Lab catalogue

Each card shows a naive **Before** and a crafted **After**. Values marked "suggested" in the spec are starting points to test.

**Where the code is.** Each card's code is in `src/prototypes/motion-lab/cards/<folder>/` (the Source column below): `index.tsx` holds the Before and After demos and the tunable values, and a `.module.css` file sits beside it. Each hero's full prototype is in `src/prototypes/<folder>/`. Timing-principle and UX-law cards follow the same pattern (for example `stagger-rows/`, `fitts-law/`). Toggle squash also covers 3.5 Squash and stretch.

**Porting an effect to another project:**

1. Read the card's `index.tsx` and its CSS. Port the **After** demo, not the Before.
2. Most cards animate with Framer Motion (`motion`, `useAnimate`, springs) and read timings from `useMotion()` ([§1](#1-motion-tokens)). The target project needs `framer-motion` (v12 works with React 18 and 19) and a copy of the motion tokens. Otherwise, rebuild the effect with CSS transitions using the same timings.
3. Keep the reduced-motion branch: every card checks `reduced` and falls back to an instant or opacity-only change.
4. Swap OZ-only parts (`DemoProps`, `crafted`, `params`, the card manifest) for plain props with the tuned values. The tuned values are the `default` of each entry in the manifest's `params` list.
5. Colours come from the project's tokens only ([themes.md §1](themes.md#1-the-token-contract)).

**1. Colour:** golden-ratio palette generator ([color.md §4](color.md#4-making-a-palette-from-one-colour-golden-ratio)).

**2. Micro-interactions**

| Card | The crafted version | Source (`cards/…`) |
|---|---|---|
| 2.1 Toggle squash | Knob stretches to ~1.3× width while travelling, ~200ms | `toggle-squash/` |
| 2.2 Hold to confirm | Fill sweeps while held (~1.2s); release early and it drains back | `hold-confirm/` |
| 2.3 Magnetic button | Drifts toward the cursor within ~80px, max ~8px, springs back | `magnetic-button/` |
| 2.4 Tap pill glide | One highlight slides between segments, ~220ms ease-in-out | `pill-glide/` |
| 2.5 Skeleton handoff | Skeleton morphs into the loaded card, no layout jump | `skeleton-handoff/` |
| 2.6 Button to progress | Button collapses into a progress bar, then a tick | `button-progress/` |
| 2.7 Origin-aware menu | Scales in from the corner nearest its trigger, from 0.95 | `origin-menu/` |
| 2.8 Search expand | Search pill widens on focus | `search-expand/` |
| 2.9 Velocity tilt | Value bubble lags behind the drag, up to ~12°, springs upright | `velocity-tilt/` |
| 2.10 Liquid heart | Fills from the bottom with a wavy surface; drains on undo | `liquid-heart/` |
| 2.11 Pulse to confirm | Tick draws in, then one soft pulse | `pulse-success/` |
| 2.12 Expand the same element | The card grows into its detail view (shared layout) | `expand-element/` |
| 2.13 Icon crossfade | Out: scale down + blur; in: 0.8 → 1, blur 4px → 0, ~180ms | `icon-crossfade/` |
| 2.14 Rubber-band | Overscroll with resistance, spring back | `rubber-band/` |
| 2.15 Mask reveal | Clip-path wipe instead of a fade | `mask-reveal/` |
| 2.16 Stage the focus | Background dims and desaturates behind a dialog | `stage-focus/` |

**3. Timing principles:** stagger rows (50ms), fast dropdowns (150–250ms), exits ~30% faster, popovers from 0.95, squash and stretch, anticipation, follow-through, move in arcs, ease-in-out for on-screen moves, no bounce on everyday UI, the frequency rule.

**4. UX laws:** Fitts's law, Hick's law, Doherty threshold ([ux-laws.md](ux-laws.md)).

**5. Hero effects:** the ten above.

**6. Extra prototypes**

| Card | The crafted version | Source (`cards/…`) |
|---|---|---|
| 6.1 Morphing label | Only changed characters animate (Save → Saving… → Saved ✓), ~180ms | `morph-label/` |
| 6.2 Number roll | Digits roll like an odometer, ~400ms, tabular figures | `number-roll/` |
| 6.3 Delete with undo | Row collapses (~220ms), undo toast for ~5s, instead of a confirm dialog | `delete-undo/` |
| 6.4 Copy morph | Copy icon becomes a tick for ~1.5s | `copy-morph/` |
| 6.5 Swipe actions | Archive / delete past ~40% of the row; icon snaps 1 → 1.15 → 1 at the threshold | `swipe-actions/` |
| 6.6 Drag to reorder | Lift (scale ~1.03, ~120ms), neighbours slide aside (~200ms); keyboard: Space, arrows, Space | `drag-reorder/` |
| 6.7 Bottom sheet | Snaps to 0 / 50 / 92%; a flick above ~0.5px/ms goes to the next point | `bottom-sheet/` |
| 6.8 Shrinking header | Title shrinks into the bar over the first ~120px of scroll | `shrinking-header/` |
| 6.9 Page morph | Thumbnail grows into the next page's hero (View Transitions API) | `page-morph/` |
| 6.10 Gliding focus ring | One focus ring slides between elements, ~150ms; never lags real focus | `focus-glide/` |
| 6.11 Warm tooltips | First waits ~500ms; neighbours then show at once for ~300ms | `warm-tooltips/` |
| 6.12 Menu safe triangle | Submenu stays open while the cursor heads toward it (~300ms timeout) | `safe-triangle/` |
| 6.13 Blur-up images | Tiny blurred preview sharpens into the full image, ~300ms | `blur-up/` |

Every card's own values can be tuned in its focus view (⤢).

---

## 7. Not built yet

- **Liquid bars** (from Ember Clay): bars fill with a spring (~600ms, 50ms stagger), the surface wobbles and settles, drains and refills on data change, and the headline number rolls with them (reuse 6.2). Tokens exist (`--liquid-*`); the component does not.
- Liquid-tube sliders in the Control Center.
- A phone layout: one window at a time, a bottom-sheet Control Center, a tab-bar dock.
