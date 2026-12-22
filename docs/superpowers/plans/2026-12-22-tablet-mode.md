# Tablet Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A touch-friendly tablet mode for the OZ-OS shell: full-screen windows, finger-sized window controls, and a liquid bottom nav bar with Back, Home and an open-windows switcher.

**Architecture:** A persisted `deviceStore` holds Auto/Tablet/Desktop; `useDeviceMode()` resolves Auto with media queries and mirrors the result to `<html data-device>`. Window-store gains pure actions for Back and Home. Shell components (launch, Window, Dock, new NavBar + Switcher) read the mode.

**Tech Stack:** React 19, Zustand 5 (persist), Framer Motion 12, CSS Modules, Vitest.

**Spec:** docs/superpowers/specs/2026-12-22-tablet-mode-design.md

## Global Constraints

- Desktop mode behaves exactly as today.
- Tokens only in components: no raw colours, durations or easing.
- Every animation has a reduced-motion fallback.
- Never run `npm run build` into `dist/` (the kids' preview serves it). Check builds use `npx vite build --outDir C:/tmp/oz-check --emptyOutDir`.
- Docs: `docs/design-system/ui-elements.md`, `ux-laws.md`, README change log and Last updated.
- Commit by path; trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push.

## Review Focus

- A window opened in desktop mode, then switching to tablet: it should become maximised (or at least not be stuck small).
- Back with only minimised windows left: desktop shows, nothing un-minimises.
- Switcher with zero windows: shows an empty message, never a blank overlay.
- Keyboard: switcher closes on Escape and its buttons are reachable by Tab.
- The nav bar must not cover game controls: maximised windows stop above it.

---

### Task 1: Device mode store and hook

**Files:** Create `src/stores/deviceStore.ts`, `src/stores/deviceStore.test.ts`, `src/os/useDeviceMode.ts`

**Interfaces — Produces:**
- `type DeviceSetting = 'auto' | 'tablet' | 'desktop'`
- `useDeviceStore` with `setting`, `setSetting(s)`; persisted as `oz-os-device`, unknown saved values fall back to `'auto'`.
- `resolveDevice(setting, touchLike: boolean): 'tablet' | 'desktop'`
- `isTouchLike(): boolean` — `(pointer: coarse) and (hover: none)`.
- `useDeviceMode(): 'tablet' | 'desktop'` (live on media change) and `currentDevice()` for non-React code.
- `DeviceAttr` effect: sets `document.documentElement.dataset.device`.

- [ ] Tests: `resolveDevice('auto', true) === 'tablet'`, `('auto', false) === 'desktop'`, `('tablet', false) === 'tablet'`, `('desktop', true) === 'desktop'`; store ignores bad saved values.
- [ ] Run RED, implement, run GREEN, commit `feat(shell): device mode setting with touch auto-detect`.

### Task 2: Window store — back, home, maximise-all

**Files:** Modify `src/stores/windowStore.ts`; Create `src/stores/windowStore.test.ts`

**Interfaces — Produces:** `goBack(): void`, `goHome(): void`, `maximizeAll(): void`, `requestPause(id): void` (increments `WindowInstance.pauseSignal`, starts at 0).

- [ ] Tests: goBack closes the focused window and focuses the highest-z non-minimised remaining one; with only minimised windows left nothing is focused and all stay minimised; goHome minimises every window keeping restoreState; maximizeAll sets normal windows to maximised and minimised windows' restoreState to maximised; requestPause bumps only that window's pauseSignal.
- [ ] RED, implement, GREEN, commit `feat(shell): back, home and maximise-all window actions`.

### Task 3: Shell wiring — launch, Window, Dock, Settings

**Files:** Modify `src/os/launch.ts`, `src/os/WindowManager/Window.tsx`, `Window.module.css`, `src/os/Dock/Dock.tsx`, `Dock.module.css`, `src/os/Desktop.tsx`, `src/prototypes/settings/SettingsApp.tsx` (+ css)

- [ ] launch: in tablet mode open with `state: 'maximized'`.
- [ ] Desktop: mount device attr; on entering tablet call `maximizeAll()`.
- [ ] Window: in tablet hide the maximise/restore toggle's ability to un-maximise (button hidden), disable title double-click restore; CSS `[data-device='tablet']` gives 44 px tap targets, 22 px dots, 48 px title bar; maximised bottom inset uses `--nav-bar-height` in tablet.
- [ ] Dock: hidden (not rendered) in tablet while any window is non-minimised.
- [ ] Settings → System: Device mode radios Auto/Tablet/Desktop with a line saying what Auto detected.
- [ ] tsc, vitest, commit `feat(shell): tablet mode opens windows full screen with touch-sized controls`.

### Task 4: Liquid nav bar and open-windows switcher

**Files:** Create `src/os/NavBar/NavBar.tsx`, `NavBar.module.css`, `src/os/NavBar/Switcher.tsx`, `Switcher.module.css`; Modify `src/os/Desktop.tsx`

- [ ] NavBar shows in tablet only while a window is showing; buttons labelled "Back", "Home", "Open windows" (aria-labels), glyphs drawn in CSS.
- [ ] Liquid pill: frosted, partly transparent, shoulders melting into the bottom edge; press squish via motion tokens, none under reduced motion.
- [ ] Switcher: dialog with cards (icon + title) per window, × to close each, tap to switch, Escape/backdrop dismiss, empty message.
- [ ] Browser check (dev server, Device mode forced to Tablet): open two games, Back, Home, switcher, close via ×, reduced motion. Commit `feat(shell): liquid nav bar and open-windows switcher`.

### Task 4b: Pause button

**Files:** Modify `src/prototypes/manifest.ts` (`pausable?: boolean`), `WindowContext.tsx` (`pauseSignal: number`), `Window.tsx` (pass it), NavBar; the four games' `index.ts` and root components.

- [ ] NavBar shows "Pause" only when the focused window's manifest is pausable.
- [ ] Each game: effect on `frame.pauseSignal > 0` change → its existing pause path (SnakeSnake/Appliance Defiance: playing→paused; Chomp Run: `game.current.pause()`; Arrow Word: playing→paused).
- [ ] Existing game tests still pass; browser check that each game pauses. Commit `feat(shell): pause button for games in the nav bar`.

### Task 5: Docs

- [ ] `ui-elements.md` (Tablet mode, Nav bar, Switcher, touch control sizes), `ux-laws.md` (touch target 44 px rule), README change log + Last updated. Commit `docs(design-system): tablet mode`.
