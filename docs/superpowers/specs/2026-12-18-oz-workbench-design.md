# OZ Workbench Rebuild — Design

Date: 18 December 2026
Status: approved and built; updated 18 December 2026 with section 12 (what changed during the build, and the spec's new section 6)
Companion document: `UI-motion-prototypes-spec.md` (project root). That file is the source of truth for what each of the demo cards shows (40 when this was written, 54 now; see section 12 below) and for every value marked "shown" or "suggested". This document does not repeat it.

---

## 1. Intent

OZ-UI was scoped as a "Data Intelligence Command Center". That direction is retired. OZ becomes a **creative workbench**: a desktop-style environment in the browser where an idea can be built, clicked, tuned and compared quickly.

Its first content is the **Motion Lab**: the 40 before/after demo cards described in the motion spec.

Why: the owner collects UI and motion ideas (currently from saved reels) and wants one place where each can become something real to test, rather than a note or a bookmark. The desktop metaphor suits this because several prototypes can sit side by side in windows.

## 2. Goals, non-goals, anti-goals

**Goals**

1. Adding a new prototype is one new folder with one entry file. It appears in the launcher with no other file edited.
2. Every card in the motion spec exists, shows Before and After side by side, and names its principle.
3. All motion timing lives in one token file and can be tuned live from inside OZ.
4. Every animation has a `prefers-reduced-motion` fallback.
5. OZ runs as a plain front end: `npm run dev` starts Vite only.

**Non-goals**

- The freight (NYFI) integration, the 3D data globe, System Monitor, Logs Console, AI analysis, and the "mission control framework" ambitions from the old scope documents.
- Mobile or touch layouts. OZ is a desktop-browser tool. Individual cards that are about touch (rubber-band, hold to confirm) must still work with a mouse and should work with touch where that is free.
- Deployment, authentication, multi-user features.
- Automated visual regression testing.
- Reworking the look of the three vibes or five themes.

**Anti-goals** (would make this a failure even if it works)

- A prototype needing edits in three or four shared files before it shows up. That friction is exactly what the workbench exists to remove.
- Before and After versions that differ in anything except the principle being shown (different size, colour or copy), which would make the comparison dishonest.
- Hero effects that drop frames on an ordinary laptop, or that keep burning GPU when their window is closed, minimised or scrolled away.
- Timing values hardcoded inside components, so the tuning panel silently fails to affect them.

## 3. Current state (what the builder starts from)

- React 19, Vite 7, strict TypeScript, Zustand 5, Framer Motion 12, CSS Modules, design tokens as CSS custom properties on `:root`.
- `src/os/` holds the shell: top bar, Control Center dropdown, dock, window manager.
- `src/stores/windowStore.ts` already has a `resizeWindow` action, but `src/os/WindowManager/Window.tsx` has no resize handles and never calls it. Windows can be dragged, minimised, maximised and closed.
- Apps are registered in two places that must be kept in step by hand: the list in `src/stores/appsStore.ts` and the lazy-import map in `src/apps/AppRenderer.tsx`.
- Motion values are scattered: `--motion-fast/normal/slow` in `src/themes/tokens.ts`, plus hardcoded values in `Window.tsx` (0.15s) and `Dock.tsx` (spring 400/20).
- Seven apps exist: Files, Dashboard, Settings (placeholders or system), and Crypto Monitor, Weather Center, Country Intel, Global Events (working, calling public APIs straight from the browser).
- An Express proxy (`server/proxy.ts`), `src/lib/nyfi.ts` and `src/stores/nyfiStore.ts` exist for the freight integration. Nothing in the UI uses them.
- `assets/` (CSS, a font, a background image, dated 2024) is not referenced by the app.
- The folder is not a git repository.

## 4. Approaches considered

**A. Rebuild in place (chosen).** Keep the shell, themes, vibes and the four working data apps. Replace the two-place app registration with a self-registering prototype registry. Remove the freight code and the server. Add the Motion Lab as the first new prototype.
Trade-off: inherits some existing shell code that was written quickly. Gain: the working desktop, themes and window manager are kept, and there is something to look at from day one.

**B. Start a fresh project and port the shell across.** Cleanest result, but re-creates working code for no visible gain and delays the first card by days.

**C. Build the gallery as a standalone page, as the motion spec literally describes, outside OZ.** Fastest route to the 40 cards, but it works against the reason for the request: OZ would stay a stalled command center and the gallery would be a one-off, not the first use of a reusable workbench.

The owner chose A, with this ruling on existing content: **keep the four working data apps as the first entries in the prototype library; shelve freight; remove the server.**

## 5. Decisions made by the owner

- OZ is repurposed as an idea-building and prototyping tool.
- The motion spec's 40 cards are the first content.
- The rebuild happens in place (approach A).
- Crypto Monitor, Weather Center, Country Intel and Global Events stay, reclassified as prototypes.
- The freight integration and its roadmap are shelved; OZ runs with no server.

Everything in sections 6 to 10 below is the designer's proposal unless it restates one of these.

## 6. Design

### 6.1 Foundation

- Initialise git and commit the project exactly as it stands before any change, so the old state is recoverable. `.env` stays ignored.
- Remove: `server/`, `tsconfig.server.json`, `src/lib/nyfi.ts`, `src/stores/nyfiStore.ts`, the `/api/nyfi` proxy entry in `vite.config.ts`, the legacy `assets/` folder, and the dependencies only the server used (express, cors, dotenv, concurrently, tsx and their type packages). `npm run dev` becomes plain `vite`.
- Move `oz-ui_scope.md` and `oz-ui_scope_v2.md` to `docs/archive/`. They stay readable as history but no longer describe the project.
- Rewrite `README.md` to describe the workbench and how to add a prototype.
- Remove the Dashboard placeholder app. Files stays as a placeholder system app only if it costs nothing to keep; otherwise remove it too. Settings stays.

### 6.2 Motion tokens

One file, `src/motion/tokens.ts`, holds every duration, easing, stagger, scale and spring preset, seeded with the values in the motion spec's "Suggested motion tokens" block. It exposes them two ways from the same source:

- as CSS custom properties on `:root` (`--dur-fast`, `--dur-base`, `--dur-slow`, `--ease-out`, `--ease-in-out`, `--stagger`, `--pop-scale`, `--exit-factor`), for CSS transitions;
- as typed values and ready-made Framer Motion transition objects, for components.

The existing `--motion-fast/normal/slow` variables are replaced by these. The shell's own animations (window open/close, dock hover, Control Center) are switched over to the tokens so the shell obeys the same rules it demonstrates.

**Two tiers of tunable values** (designer's call):

- *Global tokens*: the eight values above plus spring presets. Shared by the shell and by every card whose principle is about a general rule (3.1 stagger reads `--stagger`, 3.2 dropdown reads `--dur-base`, 3.3 reads `--exit-factor`, 3.4 reads `--pop-scale`, and so on).
- *Card parameters*: numbers that belong to one card only (toggle stretch 1.3×, hold duration 1.2s, magnetic radius 80px and offset 8px, tilt 12°, icon blur 4px, and similar). Each card declares these in its own manifest as a typed list with name, default, min, max and unit. The component reads them from there, never from a literal in the component body. Hero prototypes may declare parameters the same way.

The **Before** pane's deliberately wrong values (700ms dropdown, scale from 0, linear easing, bounce, equal-speed exit) are fixed constants declared beside the card's parameters and are not tunable: Before is the reference point.

The **After** pane always reads live values. If the owner drags `--dur-base` to 700ms, card 3.2's After becomes as sluggish as its Before. That is intended: it is how a value gets felt. Reset restores the spec defaults.

"No hardcoded timing" therefore means: every After-side number is either a global token or a declared card parameter.

Token values live in a small persisted store so the tuning panel (6.8) can change them at runtime; changing a value updates both the CSS variables and the values components read.

**Reduced motion.** One shared hook reports the user's preference. The rule everywhere: under `prefers-reduced-motion: reduce`, movement and scaling are replaced by an opacity-only change or an instant state change. Canvas and WebGL effects render a single still frame instead of animating. A switch in the tuning panel can force reduced motion on, so the fallback can be checked without changing an operating system setting.

### 6.3 Prototype registry

A prototype is a folder under `src/prototypes/<id>/` containing an `index.ts` that default-exports a small manifest:

- `id`, `title`, `icon`
- `category` (for example "Motion", "Data", "Hero effect")
- a one-line `description`
- default window size, and optionally `startMaximized`
- `load`: a function returning the lazily imported component

The registry discovers every such folder automatically using Vite's `import.meta.glob`. Nothing else is edited to add a prototype. `appsStore` and the map in `AppRenderer` are replaced by this registry. System apps (Settings, the launcher, the tuning panel) register through the same mechanism with a `system` flag.

The four data apps move into `src/prototypes/` with manifests and are otherwise left alone. Their API service files move with them or stay in `src/services/`, whichever is the smaller change.

### 6.4 Shell changes

- **Window resizing.** Drag handles on all four edges and four corners, a sensible minimum size, wired to the existing `resizeWindow` action. Double-clicking the title bar toggles maximise.
- **Window content knows its size.** Prototype content must lay out against its window, not the browser viewport, because hero effects are written as if they were a full page. Each window body is a CSS container (container queries available) and exposes its pixel size to canvas-based prototypes.
- **Launcher.** A window listing every registered prototype as a card, grouped by category, with search. It opens from the "Activities" spot on the left of the top bar and from a dock icon.
- **Dock.** Shows the launcher, Motion Lab and Settings as fixed items, then any currently running prototypes. It no longer lists every app, since the library is expected to grow.
- **Running-window lifecycle.** A window reports to its content whether it is visible (not minimised, not closed). Prototypes with animation loops must pause when not visible.

### 6.5 Motion Lab

A single prototype, opened in a large window, laid out as:

```
┌────────────┬──────────────────────────────────────────────┐
│ Colour     │  2. Micro-interactions & components          │
│ Micro  ◄   │  ┌───────────────────┐ ┌───────────────────┐ │
│ Timing     │  │ Before  │  After  │ │ Before  │  After  │ │
│ UX laws    │  │  [o  ]  │  [ O ]  │ │ [Hold]  │ [Hold▓] │ │
│ Hero       │  ├───────────────────┤ ├───────────────────┤ │
│            │  │ 2.1 Toggle squash │ │ 2.2 Hold to       │ │
│            │  │ Stretches in      │ │ confirm           │ │
│            │  │ motion        ↻   │ │               ↻   │ │
│            │  └───────────────────┘ └───────────────────┘ │
└────────────┴──────────────────────────────────────────────┘
```

- Left: the sections of the motion spec (five originally, six since section 12). Right: a scrolling grid of cards for the selected section.
- **Card frame** (one reusable component): Before pane and After pane side by side at identical size, a label strip beneath with the spec number, name and one-line principle, and a replay button that resets both panes to their starting state.
- Cards that play on their own (stagger, toast, skeleton handoff, split-flap) start when scrolled into view and replay on the button. Cards driven by the user (toggle, slider, magnetic button) simply wait for input.
- Each card is its own small folder under the Motion Lab, self-registering into the gallery the same way prototypes register into OZ, so cards can be added one at a time. A card's manifest carries its spec number(s), title, principle line, section(s), and its declared parameters and fixed Before constants (see 6.2).
- Before and After share one component wherever possible, with a `crafted` flag switching the behaviour, so the only difference between the panes is the principle itself.
- Cards 3.5 and 3.9 are the same demos as 2.1 and 2.4. Each is built once and listed in both sections.
- A card can be opened on its own in a larger view ("focus"), which itself uses the shared-layout expansion from card 2.12.

### 6.6 Colour tool

The "golden colour ratio" generator is a card in the Colour section that opens to full window size, since it needs room: hex input, hue wheel, saturation/brightness square, four swatch pills (Main, Accent, Light, Dark) and a small sample landing page that recolours live. Rules and demo values are exactly as in the motion spec, section 1; hue arithmetic wraps at 360°.

Addition beyond the spec: an **"Apply to OZ"** button that maps the four swatches onto OZ's theme variables as a temporary sixth theme ("Custom"), and a reset. This is a small extra that makes the tool useful for the workbench itself. It does not replace or edit the five built-in themes.

### 6.7 Hero effects

The nine effects in section 5 of the motion spec are each a full prototype (their own entry in the registry, category "Hero effect"), because each was shown as a page-sized hero on the fictional studio site "Lumen", not as a small card. In the Motion Lab's Hero section each has a card with a still or lightly animated preview and an "Open" button that launches it maximised.

Each hero prototype is a short single page: a simple "Lumen" nav bar, the hero itself, and enough page below it for scroll-triggered effects to have something to scroll through. Scroll means scrolling inside the window.

Before/After does not apply to heroes (the reels showed only the effect), except 5.2, which is itself a before/after slider.

Techniques, as proposals the builder may change if something simpler achieves the look:

| # | Effect | Technique |
|---|---|---|
| 5.2 | Before/after hero | DOM, clip-path driven by a draggable divider |
| 5.9 | Split-flap headline | DOM/CSS 3D flips |
| 5.6 | Magnetic type | DOM, per-letter transforms with springs |
| 5.7 | Spotlight reveal | DOM, CSS mask following the cursor |
| 5.8 | Gravity headline | 2D physics library (matter-js) driving DOM letters |
| 5.5 | Dither explosion | 2D canvas or fragment shader |
| 5.3 | Liquid distortion | Fragment shader over the headline/image |
| 5.1 | Exploded view | three.js, six labelled layers built from simple geometry |
| 5.4 | Particle portrait | three.js points |

Where the motion spec offers two variants, one is built first (designer's call): 5.3 is the ripple version ("Drift."), 5.1 is the phone. The melt version and the watch are follow-ups if the owner wants them after seeing the first.

Assets: no real brands, photos of real people, or copyrighted images. Products in 5.1 and 5.7 are built from simple geometry or original illustration. The portrait in 5.4 is generated from an original stylised face (drawn or procedurally made), not a photograph of anyone. Placeholder imagery elsewhere is gradients or original shapes.

three.js and matter-js are loaded only when a prototype that needs them is opened.

### 6.8 Tuning panel

A small system window with two parts:

- **Global**: every global token with a slider or curve field, a "force reduced motion" switch, a slow-motion switch, and reset to defaults. Changes apply immediately to every open card and to the shell.
- **This card**: when a Motion Lab card is in focus view, or a hero prototype is the focused window, its declared parameters appear here as sliders, with a per-card reset.

**Slow motion scope** (designer's call): it multiplies token-driven and parameter-driven durations and slows spring presets. It does not reach physics simulations, shader time, three.js scenes or simulated network delays. No shared clock is required.

The panel is built in two stages: a minimal version (force reduced motion, slow motion, global sliders) ships with the Motion Lab frame in step 3 so every later batch can be reviewed with it; the per-card section and polish land in step 8.

## 7. Build order

Each step ends with something that can be opened and looked at.

1. **Foundation** (6.1, 6.2): git, removals, token file, reduced-motion hook. OZ still runs and looks the same, now with no server.
2. **Workbench shell** (6.3, 6.4): registry, resizing, launcher, dock. The four data apps open from the launcher.
3. **Motion Lab frame** (6.5): gallery, card frame with its parameter declaration, the minimal tuning panel, and two finished cards (2.1 toggle squash, 2.4 pill glide) to prove the frame. Reduced-motion fallbacks are checked per batch from here on, not only at the end.
4. **Colour tool** (6.6).
5. **Micro-interactions**, four batches of four, simplest first. Suggested batches: (2.1, 2.4, 2.7, 2.8), (2.2, 2.6, 2.11, 2.13), (2.3, 2.5, 2.15, 2.16), (2.9, 2.10, 2.12, 2.14).
6. **Timing principles and UX laws** (3.1 to 3.11, 4.x).
7. **Hero effects**, in the table order in 6.7: DOM ones, then canvas, then three.js.
8. **Tuning panel completion** (6.8, per-card section) and a final pass: every card checked with reduced motion forced on, and every hero checked for frame rate and for pausing when hidden.

The owner reviews after each step, and after each batch in steps 5 to 7.

## 8. Checking the work

- Logic that can be wrong in ways the eye will not catch gets unit tests, written first: the colour derivation (including hue wrap and the spec's demo values), the registry (discovery, duplicate ids), resize clamping, and the token store. Vitest is added for this.
- Visual and motion behaviour is checked by running OZ and looking, card by card, against the motion spec's description, in normal and reduced-motion modes.
- `npm run build` (type check plus production build) passes at the end of every step.

## 9. Constraints

- Animate `transform` and `opacity` wherever possible; target 60fps (from the motion spec).
- Strict TypeScript stays on.
- No server, no secrets in the client. Crypto Monitor's optional Coinlayer key (`VITE_COINLAYER_API_KEY`) is the existing exception and is left as is.
- Keep the existing stack; new dependencies are limited to three.js, matter-js and Vitest unless the builder finds a clear need.

## 10. Left to the builder

- File and component names beyond the folders named here.
- Exact resize-handle sizes, minimum window size, launcher and card styling, within the existing theme and vibe tokens.
- How the token store pushes values to CSS and to Framer Motion.
- The spring presets not given in the motion spec.
- Copy and placeholder content inside cards, where the motion spec does not give it.
- Whether Files is kept or removed (6.1).
- For each hero effect, the technique, if a simpler one reaches the same look.

## 11. Known gaps

- Item 10 in two of the source lists was never shown in the reels (noted in the motion spec). It is not built.
- The motion spec describes several effects in a sentence. Where the look is open to interpretation (liquid distortion, dither explosion, particle portrait), the first build is a best reading and the owner's review of that batch settles it.

## 12. After the build

This section records where the finished workbench differs from the design above. Sections 1 to 11 are left as approved.

### 12.1 The spec's section 6: extra prototypes

The motion spec gained a section 6 after the first 40 cards were built: thirteen ideas that did not come from the reels, so every value in them is a suggestion to test. They are built as a sixth Motion Lab section, "Extra prototypes", using the same card frame and the same rules as sections 2 to 4 (Before and After side by side, every tunable number declared in the card's manifest, a reduced-motion fallback).

| # | Card | Folder under `motion-lab/cards/` | Before → After |
|---|---|---|---|
| 6.1 | Morphing button label | `morph-label` | Whole label swaps → only changed letters move |
| 6.2 | Number roll counter | `number-roll` | Number snaps → digits roll |
| 6.3 | Delete with undo | `delete-undo` | "Are you sure?" dialog → instant delete with an Undo toast |
| 6.4 | Copy-to-clipboard morph | `copy-morph` | Separate "Copied" note → the icon becomes a tick |
| 6.5 | Swipe-to-action rows | `swipe-actions` | No sign it will commit → icon snaps at the threshold |
| 6.6 | Drag to reorder | `drag-reorder` | Jumps slot to slot → lifts, neighbours slide |
| 6.7 | Bottom sheet with snap points | `bottom-sheet` | Nearest snap point → flick speed picks the snap point |
| 6.8 | Shrinking header | `shrinking-header` | Title jumps at a threshold → title follows the scroll |
| 6.9 | Page-to-page morph | `page-morph` | Hard page swap → thumbnail grows into the hero |
| 6.10 | Gliding focus ring | `focus-glide` | Outline jumps → one ring glides |
| 6.11 | Warm tooltips | `warm-tooltips` | Every tooltip waits → waits once, then instant |
| 6.12 | Menu safe triangle | `safe-triangle` | Submenu switches on the way → diagonal path is safe |
| 6.13 | Blur-up images | `blur-up` | Grey box then a hard swap → blurred preview sharpens |

Choices made while building them:

- Each demo treats its own pane as the viewport: the bottom sheet's snap points are fractions of the pane's height, and the shrinking header scrolls inside its own small scroller.
- 6.8 uses a scroll listener, not `animation-timeline`, so it behaves the same in every browser.
- 6.9 uses the real View Transitions API, with a plain crossfade where it is unsupported or reduced motion is on. Its morph paints above the whole document, so it can briefly draw over another OZ window that overlaps the lab.
- 6.12's timeout restarts on every pointer move inside the triangle; it is not a hard cap from the moment of entering it.
- 6.13 draws its picture on a canvas. No network request and no photograph is involved.
- Where the spec gives no value (the 6.9 duration, slide distances, the 6.12 slack), the default is the builder's pick and is a slider like any other.

### 12.2 Differences from sections 6 to 8

- **Per-card sliders** (6.8) live in each card's focus view, not in the tuning panel. The tuning panel holds the global tokens, slow motion and the reduced-motion switch.
- **Files** (6.1) was removed along with Dashboard.
- **Spotlight reveal** (5.7): a click locks the beam in place and opens it wide; a second click, Enter or Escape releases it.
- **Liquid heart** (2.10) drains when unliked, over its own tunable time. **Velocity tilt** (2.9) trails behind the direction of travel.
- Pre-existing type errors in three data services were fixed so the build passes.

### 12.3 A tenth hero: 5.10 Fluid grid

Added at the owner's request from a reference video (a smoke-like fluid shown only through a grid of small squares). It is not in the motion spec; it is listed as 5.10 in the Hero section and opens as its own prototype, `hero-fluid-grid`.

- **What it does:** a stable-fluids simulation runs on the GPU (WebGL2, half-float render targets, no library). The fluid is never drawn directly: each grid cell samples the colour at its centre and draws a faint resting dot, a small solid dot for thin colour, or a larger, brighter outline square for thick colour, with about one cell in eight drawing a circle.
- **Trigger:** moving the cursor over the hero pushes the fluid and adds colour; a click adds a larger burst. Three slow drifting sources keep it alive when nobody is hovering, and ease off while the cursor is over the hero.
- **Reduced motion:** a single still frame, seeded with fixed plumes to the right of the headline. No loop and no pointer response.
- **Stops when hidden:** the frame loop runs only while the window is open, visible and the hero is on screen.
- **Fallback:** without WebGL2 or float render targets, the hero shows a short message in place of the effect.
- **Tuning:** every number (solver, grid look, cursor, hover, sources, still frame) is in `FLUID_DEFAULTS` in `src/effects/fluid-grid/scene.ts`.
- **Hover:** while the cursor is over it, colour builds faster and shows stronger and brighter, and the grid glows softly around the pointer in the cursor's current colour. The boost fades in and out over about a third of a second.

### 12.4 Desktop backgrounds

The desktop can show a live background behind the windows. Settings → Appearance → Desktop Background offers "Theme gradient" (the theme's `--wallpaper`, as before) and "Fluid grid", plus a switch for whether the cursor stirs it. The choice is saved (`oz-os-wallpaper` in local storage).

- **Shared engine:** the fluid grid lives in `src/effects/fluid-grid/` (solver, shaders, `FluidScene`, the `useFluidScene` hook and an SVG preview). The 5.10 hero and the desktop background both use it; the background overrides a few values to sit a little calmer behind windows.
- **Cursor:** it reacts only when the pointer is over empty desktop, never over a window, the dock or the top bar.
- **Light themes:** on a light theme, or a theme's light appearance, the grid draws as darker ink on the theme's own page colour instead of light on black, and it switches live with Light / Dark / System. The 5.10 hero always stays dark.
- **Cost:** the background's code loads only when it is chosen. It stops drawing while any window is maximised, and requestAnimationFrame stops it in a hidden tab. Reduced motion gives one still frame.
- **Adding another:** add an id to `wallpapers` in `src/stores/wallpaperStore.ts`, render it in `src/os/Desktop.tsx`, and give it a thumbnail in the Appearance panel.

### 12.5 Control Center

The top-right button opens quick settings for things OZ really has, replacing the old mock-up (pretend Wi-Fi, Bluetooth and made-up CPU figures). The button shows the current theme. Settings → Appearance keeps the full pages.

- **Theme:** one colour dot per theme, one click to switch. Appearance (Light / Dark / System) appears under it for a theme that comes in both.
- **Vibe:** GNOME / Tiles / macOS.
- **Background:** Gradient or Fluid grid, and "Stir with cursor" when the background is live.
- **Reduce motion:** the same switch as the tuning panel. When the operating system already asks for less motion it shows on and locked, with a note saying why.
- **Brightness:** 30–100%, a black layer over the whole screen that lets clicks through. Saved as `oz-os-display`.
- **Footer:** the measured frame rate (counted only while the panel is open), the number of open windows, and a link to Settings.
- **Behaviour:** the button opens and closes it, Escape closes it and returns focus to the button, and clicking elsewhere closes it. The switches are real switches for keyboard and screen readers.

### 12.6 Ember Clay theme and Soft Clay vibe

Added at the owner's request from `os-themes.md` (a soft-UI "Weekly Stats" concept). Every surface is the page colour, shaped by a light highlight and a soft shadow; one ember orange is kept for data and state.

- **Two palettes, one choice:** `ember-clay` (light) and `ember-clay-dark` in `src/themes/tokens.ts`, linked by `pair`. Pickers show one Ember Clay swatch. Appearance (`light`, `dark` or `system`, saved with the theme) picks which one is shown; `system` follows `prefers-color-scheme` live. Themes without a pair ignore it. `resolveThemeId` in tokens.ts does the choosing and is tested.
- **New variables:** the clay themes add `--color-accent-text` (an orange dark enough for text: 5.0:1 on clay), `--color-on-accent` (text on an orange fill), `--clay-raised`, `--clay-raised-sm`, `--clay-pressed`, `--clay-track`, `--liquid-*` and tooltip colours. Text that used the accent colour now reads `var(--color-accent-text, var(--color-accent))`, so other themes are unchanged.
- **Switching cleanly:** the theme and vibe providers remove variables the previous theme or vibe set that the new one does not, so clay shadows never linger. `color-scheme` follows the theme's mode. Theme changes cross-fade colours and shadows over the slow duration; reduced motion makes them instant.
- **Soft Clay vibe (`clay`):** windows are raised cards with no title-bar line, and the focused window gets the deeper shadow; the top bar floats 8px in as a raised pill; the dock is a raised pill whose icons sink into a pressed well when pressed; Control Center and Settings use pressed tracks with a raised selected pill. Clay controls get a 2px accent focus ring, since shadows alone do not show focus. With other themes it falls back to their own shadows.
- **Picking Ember Clay** from another theme switches the vibe to Soft Clay; it can be changed back.
- **Not built yet** (described in `os-themes.md`): the liquid-bar motion card, the phone layout (one window at a time, bottom-sheet Control Center, tab-bar dock), liquid-tube sliders, and orange dye for the fluid grid under Ember Clay. (The fluid background does follow light and dark; see 12.4.)
