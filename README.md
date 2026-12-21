# OZ-OS

A desktop-style creative workbench in the browser, for building, testing and tuning UI and motion prototypes.

OZ-OS looks like a small operating system: a top bar, a dock and draggable windows. Each window holds a prototype, so several ideas can sit side by side and be compared.

**This project is a permanent work in progress.** Expect things to change and break.

## Quick start

```bash
npm install
npm run dev      # http://localhost:3000
```

No API keys or server are needed.

## What is in it

- **The shell**: top bar, dock, a window manager and a Control Center (the button at the top right) for quick changes: theme, vibe, background, reduce motion and brightness, with the live frame rate.
- **Themes and vibes**: six colour themes and four interface personalities (GNOME cards, Playful Tiles, macOS Frosted, Soft Clay), mixed freely from Settings or the Control Center. Ember Clay is a soft-UI theme in light and dark, with a Light / Dark / System switch, and looks best with the Soft Clay vibe.
- **Desktop backgrounds**: the theme's gradient, or the live fluid grid, which you can stir with the cursor over empty desktop. Settings → Appearance → Desktop Background.
- **Motion tokens**: every duration and easing curve lives in `src/motion/tokens.ts`, exposed both as CSS variables and as Framer Motion transitions.
- **Data prototypes**: Crypto Monitor, Weather Center, Country Intel and Global Events, which read public APIs.

- **Motion Lab**: 54 before/after demo cards in six sections, each with its own sliders.
- **Hero prototypes**: ten page-sized effects for a fictional studio site, each in its own window.
- **Colour tool**: one colour in, a balanced four-colour palette out, with an option to apply it to OZ.
- **Tuning panel**: change the global motion tokens live, slow everything down, or force reduced motion.

## The Motion Lab

| Section | Cards | What it covers |
|---|---|---|
| 1. Colour | 1 | The golden-ratio palette generator |
| 2. Micro-interactions | 16 | Small components, crafted |
| 3. Timing principles | 11 | How long, how fast and in what order |
| 4. UX laws | 3 | Fitts, Hick and the Doherty threshold |
| 5. Hero effects | 10 | Page-sized effects; each card opens its prototype |
| 6. Extra prototypes | 13 | Ideas added after the first review; every value is a suggestion to test |

Section 6 holds: morphing button label, number roll counter, delete with undo, copy-to-clipboard morph, swipe-to-action rows, drag to reorder, bottom sheet with snap points, shrinking header, page-to-page morph, gliding focus ring, warm tooltips, menu safe triangle and blur-up images.

Open a card's focus view (⤢) to tune its own values. To add a card, create a folder under `src/prototypes/motion-lab/cards/` that default-exports a manifest; it registers itself.

- [UI-motion-prototypes-spec.md](UI-motion-prototypes-spec.md) says what each card shows
- [docs/superpowers/specs/2026-12-18-oz-workbench-design.md](docs/superpowers/specs/2026-12-18-oz-workbench-design.md) covers the design, the build order and what changed during the build

## Design system

[docs/design-system/](docs/design-system/README.md) is the reference for building with OZ's look and behaviour, in this repo or another project: themes and the token contract, colour, UI elements, UX laws, motion and effects, plus generated `tokens.css` and `tokens.json`.

## Motion rules

- Use the tokens. Do not write a literal duration or easing curve in a component.
- Animate `transform` and `opacity` where possible.
- Every animation needs a reduced-motion fallback: opacity-only, or an instant change. `useReducedMotion()` from `src/motion` reports when to use it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run tokens` | Regenerate `docs/design-system/tokens.css` and `tokens.json` from the code |
| `npm test` | Run unit tests |

## Optional: Coinlayer key

The Crypto Monitor prototype can use a free [Coinlayer](https://coinlayer.com) key. Copy `.env.example` to `.env` and fill it in. Any `VITE_` variable is built into the browser bundle, so treat the key as public if you host the site.

## Stack

React 19, Vite 7, TypeScript (strict), Zustand 5, Framer Motion 12, CSS Modules and CSS custom properties. Two hero effects use three.js and one uses matter-js; both load only when those prototypes are opened. The fluid grid hero uses WebGL2 directly, with no library.

## History

OZ-OS began as OZ-UI, a data command center concept. The original scope documents are kept in [docs/archive/](docs/archive/).
