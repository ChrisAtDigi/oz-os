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

- **The shell**: top bar, Control Center, dock and a window manager.
- **Themes and vibes**: five colour themes and three interface personalities (GNOME cards, Playful Tiles, macOS Frosted), mixed freely from Settings.
- **Motion tokens**: every duration and easing curve lives in `src/motion/tokens.ts`, exposed both as CSS variables and as Framer Motion transitions.
- **Data prototypes**: Crypto Monitor, Weather Center, Country Intel and Global Events, which read public APIs.

## What is being built

The **Motion Lab**: a gallery of before/after demo cards covering micro-interactions, timing principles, UX laws and website hero effects. See:

- [UI-motion-prototypes-spec.md](UI-motion-prototypes-spec.md) for what each card shows
- [docs/superpowers/specs/2026-12-18-oz-workbench-design.md](docs/superpowers/specs/2026-12-18-oz-workbench-design.md) for the design and build order

## Motion rules

- Use the tokens. Do not write a literal duration or easing curve in a component.
- Animate `transform` and `opacity` where possible.
- Every animation needs a reduced-motion fallback: opacity-only, or an instant change. `useReducedMotion()` from `src/motion` reports when to use it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm test` | Run unit tests |

## Optional: Coinlayer key

The Crypto Monitor prototype can use a free [Coinlayer](https://coinlayer.com) key. Copy `.env.example` to `.env` and fill it in. Any `VITE_` variable is built into the browser bundle, so treat the key as public if you host the site.

## Stack

React 19, Vite 7, TypeScript (strict), Zustand 5, Framer Motion 12, CSS Modules and CSS custom properties.

## History

OZ-OS began as OZ-UI, a data command center concept. The original scope documents are kept in [docs/archive/](docs/archive/).
