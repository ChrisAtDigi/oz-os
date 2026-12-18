# UI & Motion Prototype Spec

Source: six saved Instagram Reels (niki.aroca, theecommguy ×4, nocode.joshua), reviewed 18 Dec 2026.
Values marked **(shown)** were visible in the reels. Values marked **(suggested)** are sensible defaults to tune.
Section 6 adds 13 extra prototypes that were not in the reels.

---

## How to build this (instructions for Claude Code)

- Build a single **demo gallery**: one page with a card per item, grouped by the sections below.
- Each card shows **Before** (the naive version) and **After** (the crafted version) side by side, with a label strip under it naming the principle — this is exactly how the reels presented them.
- Stack: vanilla HTML/CSS/JS, or React + Framer Motion (Motion) if preferred. Website effects in section 5 may use Canvas/WebGL (three.js or plain shaders).
- Every animation must respect `prefers-reduced-motion: reduce` (fall back to instant or opacity-only).
- Animate only `transform` and `opacity` where possible; target 60fps.
- Put all durations/easings in CSS custom properties or a single `motion.ts` token file so they can be tuned in one place.

### Suggested motion tokens

```
--dur-fast:    150ms   (suggested)
--dur-base:    220ms   (suggested; dropdowns 150–250ms shown)
--dur-slow:    350ms   (suggested)
--ease-out:    cubic-bezier(0.22, 1, 0.36, 1)      (suggested, "crisp ease-out")
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)      (suggested)
--stagger:     50ms                                 (shown)
--pop-scale:   0.95                                 (shown)
--exit-factor: 0.7  (exits ~30% faster)             (shown)
```

---

## 1. Colour — "Golden colour ratio" palette generator

A small tool: pick one main colour; it derives Accent, Light and Dark. UI shown: hex input, HSB hue wheel + saturation/brightness square, and four swatch pills (Main / Accent / Light / Dark) applied live to a sample landing page.

| Swatch | Rule | Demo values |
|---|---|---|
| Main | User picks | H 175°, S 80%, B 70% (shown) |
| Accent | Hue − 137.5° (golden angle), same S/B | 175 − 137.5 = **37.5°** (shown) |
| Light | Same hue, saturation down, brightness up | S 31%, B 81% (shown) |
| Dark | Same hue, brightness × 0.382 | B 70% × 0.382 ≈ 27% (shown) |

Acceptance: changing Main updates all four swatches and the sample page instantly; hues wrap around 360°.

---

## 2. Micro-interactions & components

### 2.1 Toggle squash
Switch knob stretches horizontally while travelling, returns to a circle on arrival.
- Knob width ~1.3× during travel (suggested), ~200ms, ease-out.
- Before: rigid knob slides. After: "stretches in motion" (shown).

### 2.2 Hold to confirm
"Hold to delete" button; a fill sweeps left→right while pressed. Release early → fill drains back; complete → action fires.
- Hold duration ~1.2s (suggested). Red/destructive styling (shown).

### 2.3 Magnetic button
"Get started →" pill drifts toward the cursor when within a radius, springs back on leave.
- Radius ~80px, max offset ~8px, spring return (suggested).

### 2.4 Tap pill glide
Segmented control (Day / Week / Month / Year, shown). The active highlight slides between options instead of jumping.
- One shared highlight element animating x + width, ~220ms ease-in-out.

### 2.5 Skeleton handoff
A grey skeleton card morphs into the loaded card ("Halo lamp — Studio", orange image header, shown) — same box, content crossfades in, no layout jump.

### 2.6 Button to progress
On click the button collapses into a thin progress bar that fills to 100% (shown), then resolves (e.g. to a tick).

### 2.7 Origin-aware menu
"⋯" menu (Rename, Duplicate, Share link, Move to…, Delete — shown) scales in from the corner nearest its trigger, not from the centre.
- `transform-origin` set to the trigger side; start scale 0.95, opacity 0.

### 2.8 Search expand
Compact search pill ("Search products", ⌘K hint — shown) widens smoothly on focus/click.

### 2.9 Velocity tilt
Slider with value bubble (shown "25"). The bubble tilts in the drag direction proportional to drag speed, settling upright when still.
- Max tilt ~12° (suggested), spring back.

### 2.10 Liquid heart
Outline heart (like button) fills from the bottom with a wavy "liquid" surface on tap.

### 2.11 Pulse to confirm success
"Saved" button: before = instant swap; after = check mark draws in, then a single soft pulse (shown).

### 2.12 Expand the same element (shared layout)
Card ("Project brief", shown) grows into its detail view — the same element expands, rather than a disconnected swap to a new screen.
- React: Framer Motion `layoutId`; vanilla: FLIP technique.

### 2.13 Crossfade icons with scale + blur
Icon swap (shown with a check): outgoing icon scales down + blurs out while incoming scales up + unblurs.
- ~180ms, scale 0.8→1, blur 4px→0 (suggested).

### 2.14 Rubber-band past the edge
Scrolling list overscrolls with resistance, then springs back (shown) instead of a hard stop.

### 2.15 Reveal with masks
Image card ("New summer flavours", shown) reveals with an animated clip-path/mask wipe, not just an opacity fade.

### 2.16 Stage the focus
When a dialog opens ("Rename project", shown), the background dims/desaturates so nothing behind it competes for attention.

---

## 3. Motion timing & animation principles

| # | Principle | Before → After |
|---|---|---|
| 3.1 | Stagger list rows | All rows at once → rows cascade in **~50ms apart** (shown) |
| 3.2 | Fast dropdowns | Sluggish 700ms → snappy **~200ms; range 150–250ms** (shown) |
| 3.3 | Exits shorter than entrances | Toast exits as slow as entry → exit **~30% faster** (shown) |
| 3.4 | Popovers start at 0.95 | Grows from scale 0 → starts at **scale(0.95)** (shown) |
| 3.5 | Squash & stretch | Rigid toggle knob → stretches in motion |
| 3.6 | Anticipation | Send icon just leaves → small wind-up backwards first |
| 3.7 | Follow-through | Card moves as one block → inner content settles just after the container |
| 3.8 | Move in arcs | Add-to-cart item flies in a straight line → travels a natural arc to the cart |
| 3.9 | Ease-in-out for on-screen moves | Linear segment highlight → ease-in-out |
| 3.10 | No bounce on everyday UI | Bouncy "Delete this file?" dialog → crisp ease-out |
| 3.11 | Frequency rule | Command palette animated every time → instant; the more often something is used, the less it should animate (shown) |

---

## 4. UX laws (demo cards)

- **Fitts's law** — "Welcome back" modal: tiny far "×" → big, close "Got it" button (shown).
- **Hick's law** — eight choices → three choices (shown): fewer choices, faster decisions.
- **Doherty threshold** — like button that waits on the server → responds instantly (optimistic UI), always under **400ms** (shown).

---

## 5. Website hero effects (portfolio-style sections)

Each was shown as a hero/section on a fictional studio site ("Lumen"). Trigger shown in brackets.

| # | Effect | Description |
|---|---|---|
| 5.1 | Exploded view [on scroll] | Product (phone/watch) separates into labelled layers ("Built in layers", parts: sapphire glass, OLED display, titanium frame, battery, logic board, ceramic back) |
| 5.2 | Before/after hero [drag] | Draggable divider wipes between two hero designs (light serif vs dark gradient-orb) |
| 5.3 | Liquid distortion [on scroll] | Headline/image ripples ("Drift.") or drips/melts ("Melt.") as you scroll |
| 5.4 | Particle portrait [cursor] | A portrait made of thousands of 3D points that react to the cursor ("I design in 3D.") |
| 5.5 | Dither explosion [on scroll] | Image bursts outward into dithered noise streaks ("Signal & noise.") |
| 5.6 | Magnetic type [cursor] | Letters push away from the cursor, then spring back ("Type that reacts.") |
| 5.7 | Spotlight reveal [cursor + click] | Cursor acts as a torch revealing a hidden layer over a product ("What you see.") |
| 5.8 | Gravity headline [on load + cursor] | Letters fall and tumble with physics on a bright lime background ("GRAVITY") |
| 5.9 | Split-flap headline [on load] | Airport-board flip animation ("We make WEBSITES") |

---

## 6. Extra prototypes (not from the reels)

Ideas added after the review to test alongside the items above. None of these appeared in the reels, so every value here is **(suggested)**. Same card format: **Before** (naive) vs **After** (crafted).

**Test side by side first:** 6.7 bottom sheet, 6.3 delete with undo, and 6.11 warm tooltips. People tend to have clear preferences about these, so they make the best A/B cards.

### Feedback & state changes

### 6.1 Morphing button label
"Save" → "Saving…" → "Saved ✓". Characters shared between labels hold still; only the changed characters crossfade/slide.
- Before: whole label swaps at once. After: per-character diff animation.
- ~180ms per change, ease-out; tick draws in on the final state (suggested).
- Test question: does keeping text steady feel calmer than swapping the whole label?

### 6.2 Number roll counter
Stats, prices or a cart total roll like an odometer when the value changes, each digit column scrolling to its new digit.
- Before: number snaps to new value (or flashes). After: digits roll, rightmost digits travelling furthest.
- ~400ms, ease-out; roll up when increasing, down when decreasing (suggested). Use `font-variant-numeric: tabular-nums` so widths don't jitter.

### 6.3 Delete with undo
Deleting a row collapses it (height → 0) and the gap closes smoothly; an "Undo" toast appears. Pressing Undo animates the row back into its original place.
- Before: "Are you sure?" confirm dialog. After: instant delete + undo toast.
- Collapse ~220ms ease-in-out; toast visible ~5s; exit faster than entry (3.3) (suggested).
- Build both versions as an A/B card.

### 6.4 Copy-to-clipboard morph
Copy icon crossfades into a tick (reuse 2.13 scale + blur), holds ~1.5s, then reverts (suggested).
- Before: no feedback or a separate toast. After: the icon itself confirms.

### Gestures & direct manipulation

### 6.5 Swipe-to-action rows
Swiping a list row reveals Archive (one side) / Delete (other side). Past a threshold the action icon snaps/scales into place to show it's committed; releasing past the threshold completes it, releasing before springs the row back.
- Threshold ~40% of row width; light haptic-style "snap" scale 1 → 1.15 → 1 on crossing (suggested).
- Must support pointer (mouse drag) and touch.

### 6.6 Drag to reorder
The dragged item lifts (scale ~1.03, larger shadow) and its neighbours slide aside to make room; on drop it settles into the slot.
- Neighbour shift ~200ms ease-out; lift ~120ms (suggested). Keyboard alternative: Space to pick up, arrows to move, Space to drop.

### 6.7 Bottom sheet with snap points
Sheet snaps to closed / half / full. The resting point is chosen by **flick velocity**, not only drag distance: a fast short flick should beat a slow long drag.
- Snap points 0%, 50%, 92% of viewport height (suggested).
- Velocity threshold ~0.5 px/ms: above it, go to the next snap point in the flick direction; below it, go to the nearest (suggested).
- Spring settle, no overshoot on everyday UI (3.10).
- Before: distance-only snapping. After: velocity-aware snapping. Show both.

### Navigation & layout

### 6.8 Shrinking header
On scroll, a large page title shrinks and moves into a compact sticky top bar; scrolling back up restores it.
- Driven by scroll position (scrubbed, not time-based) over the first ~120px (suggested). Use `animation-timeline: scroll()` where supported, JS fallback.

### 6.9 Page-to-page morph
A thumbnail on a list page grows into the hero image of the detail page, using the **View Transitions API** (`document.startViewTransition` + matching `view-transition-name`).
- Before: hard page swap. After: thumbnail morphs into hero. Fallback: plain crossfade where unsupported.
- Related to 2.12, but across pages/routes instead of within one.

### 6.10 Gliding focus ring
For keyboard users, a single focus outline element slides and resizes from one focused element to the next instead of jumping.
- ~150ms ease-out (suggested). Only on `:focus-visible`; instant under reduced motion. Must never hide or lag behind the real focus.

### Timing tricks (felt, not noticed)

### 6.11 Warm tooltips
The first tooltip waits ~500ms before appearing. Once one is open, moving to neighbouring items shows theirs instantly; the "warm" state ends ~300ms after leaving the group (suggested).
- Before: every tooltip has the same delay. After: delayed first, instant after.

### 6.12 Menu safe triangle
In a nested menu, moving the cursor diagonally from a parent item toward its open submenu doesn't close the submenu, even when it crosses other items.
- Track the triangle between the cursor and the submenu's near edge; keep the submenu open while the cursor stays inside it, with a ~300ms timeout (suggested).
- Before: submenu closes as the cursor clips a sibling item. After: it stays open. Optional debug toggle to draw the triangle.

### 6.13 Blur-up images
A tiny (~20px wide) blurred preview shows first, then the full image fades in and sharpens over it once loaded.
- Blur ~20px → 0, ~300ms (suggested). Simulate slow loading with a delay toggle.
- A/B against a grey skeleton (2.5).

---

## Not covered (blank in the reels)

Item #10 in two lists was "comment 'tips' for #10" and never shown.
