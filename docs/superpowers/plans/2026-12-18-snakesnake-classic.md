# SnakeSnake — Step 1: Classic — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable, finished Classic mode of SnakeSnake in OZ, built on the shared snake simulation that Wild will reuse.

**Architecture:** A pure, deterministic tick simulation (seeded, unit-tested first) configured per mode; a three.js renderer in the house look (`createRig`: `resize`, `render`, `dispose`); a React shell for input, loop, title, HUD and screens. Wild (spec steps 2–4) gets its own plan after Classic has been played.

**Tech Stack:** React 19, TypeScript strict, Vite 7, three 0.187, CSS Modules, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-snakesnake-design.md` (approved). Read sections 2, 3, 5.1, 5.2, 5.5–5.8 and 8.

## Global Constraints

- Public repo: no secrets, no asset files, no real brand names, nothing from `_scratch/`. Not a copy of the original phone game's look: no copy of its pixel font, screen layout, creature art or name.
- No external network requests (no web fonts, no CDNs).
- Runs smoothly on a mid-range Samsung Android phone and an iPad (Safari).
- Reduced motion: nothing flashes faster than about 3 times a second; gentler effects.
- Keys only while the OZ window is focused and without modifier keys; touch handled on the game element only, with `touch-action: none` there.
- Best scores in localStorage under `oz.snakesnake.*`, all storage errors swallowed.
- Render helpers are imported from `src/prototypes/appliance-defiance/render/parts.ts` and `timing.ts` (`flatMaterial`, `addOutlines`, `shadedMaterials`, `disposeAll`, `canvasTexture`, `onTwos`, `effectFrame`) rather than copied. Extracting them to a shared folder is a later tidy-up, not this plan.
- Commits: by path, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; GPG-signed (never bypassed); never pushed.

## Review Focus

1. **Two quick turns that add up to a reversal** (moving right, press Up then Left within one tick): the second turn is checked against the *queued* direction, so the snake goes up then left, and never reverses into its neck. Pinned in Task 1.
2. **Moving into the cell the tail is leaving this tick** is safe (as the classic game), but not on a tick when the snake is growing (the tail stays). Pinned in Task 1.
3. **A full board**: when no free cell is left for a dot, the game ends as a win, not a crash or infinite loop. Pinned in Task 1.
4. **Keys pressed while paused or on the title** do not queue turns for the next game. Pinned in Task 2 (shell clears the queue on start and resume).
5. **The window resized mid-game** (or turned from portrait to landscape) keeps the same board; only the camera refits. Pinned in Task 3 (board size is fixed at game start).

---

## File structure after the plan

```
src/prototypes/snakesnake/            (renamed from snake-game; manifest id 'snakesnake')
  index.ts                             manifest
  config.ts                            all tunables
  sim/types.ts                         Cell, Dir, ModeConfig, GameState, GameEvent, Input
  sim/snake.ts                         createGame, tick, queueTurn (mode-agnostic rules)
  sim/classic.ts                       classicConfig(level, orientation), bonus critter rules
  sim/snake.test.ts, sim/classic.test.ts
  input.ts, input.test.ts              dirFromKey, dirFromSwipe, isConfirmKey
  best.ts, best.test.ts                loadBest/saveBest per mode and level
  SnakeSnake.tsx                       shell: screens, loop, input, pause
  Title.tsx, Hud.tsx, ArrowPad.tsx, GameOver.tsx, *.module.css
  render/rig.ts                        createRig(host)
  render/board.ts                      Classic board, walls, LCD grid texture
  render/snake.ts                      snake model (head with eyes, segments)
  render/food.ts                       dot and bonus critter models
  render/effects.ts                    gulp puff, bonk star (canvas sprites, on twos)
```

---

### Task 1: The snake rules (shared simulation)

**Files:** Move `src/prototypes/snake-game/` to `src/prototypes/snakesnake/` (manifest id `snakesnake`, title SnakeSnake; keep the coming-soon component working until Task 2 replaces it). Create `config.ts`, `sim/types.ts`, `sim/snake.ts`, `sim/classic.ts`, `sim/snake.test.ts`, `sim/classic.test.ts`.

**Interfaces (produces):**

```ts
export type Dir = 'up' | 'down' | 'left' | 'right'
export interface Cell { x: number; y: number }
export interface ModeConfig {
  width: number; height: number            // cells
  walls: Cell[]                            // blocked cells (Classic: none inside; the border is outside the board)
  wallsDeadly: boolean                     // Classic true; Wild false (bump) — Wild plan
  startLength: number; startDir: Dir; start: Cell   // head cell
  tick: number                             // seconds per tick
  pointsPerDot: number
  bonus: { every: number; life: number; points: number } | null   // life in ticks
}
export interface GameState {
  config: ModeConfig; seed: number
  snake: Cell[]                            // [0] is the head
  dir: Dir; queue: Dir[]                   // at most 2 queued turns
  grow: number                             // segments still to add
  food: Cell | null
  bonus: { cell: Cell; left: number } | null   // ticks left
  dotsEaten: number; score: number; ticks: number
  over: null | 'wall' | 'self' | 'won'
}
export type GameEvent =
  | { type: 'moved' } | { type: 'ate'; cell: Cell } | { type: 'ateBonus'; cell: Cell; points: number }
  | { type: 'bonusAppeared'; cell: Cell } | { type: 'bonusGone' } | { type: 'died'; cause: 'wall' | 'self'; cell: Cell } | { type: 'won' }
export function createGame(config: ModeConfig, seed: number): GameState
export function queueTurn(state: GameState, dir: Dir): void
export function tick(state: GameState, events: GameEvent[]): void
export function classicConfig(level: number, orientation: 'portrait' | 'landscape'): ModeConfig
```

`config.ts`: `classic: { landscape: { width: 20, height: 13 }, portrait: { width: 13, height: 20 }, startLength: 4, tick: (level) => 0.30 - 0.025 * (level - 1), pointsPerDot: (level) => level, bonus: { every: 5, life: 30, points: (level) => 5 * level } }`. Bonus points scale down with time: `ceil(points * left / life)`, at least `level`.

Rules (spec 5.1–5.2): one cell per tick in `dir`; a queued turn is taken at the start of a tick; `queueTurn` ignores a direction equal or opposite to the last queued direction (or `dir` if none) and ignores presses beyond 2 queued; eating sets `grow += 1` and places a new dot on a random free cell (seeded via `nextRandom` from `src/game/random.ts`); the tail does not move on a growing tick; leaving the board (Classic) or entering a body cell ends the game, except the cell the tail leaves this tick when not growing; after every `bonus.every` dots a bonus appears on a free cell for `bonus.life` ticks; no free cell for a dot → `over = 'won'`. No `Math.random`, `Date` or `performance` in `sim/`.

- [ ] **Step 1: Failing tests.** `snake.test.ts`: "moves one cell per tick"; "ignores a reversal"; "two quick turns make an L over two ticks"; "a third queued turn is ignored"; "Up then Down within one tick: Down is ignored" (checked against the queue); "eating grows by one and the tail stays that tick"; "a new dot never lands on the snake"; "hitting the wall ends the game"; "biting the body ends the game"; "moving into the leaving tail cell is safe"; "moving into the tail cell on a growing tick is not"; "a full board ends as won"; "same seed, same game". `classic.test.ts`: "level 1 ticks at 0.30s and level 9 at 0.10s"; "portrait boards are taller than wide"; "a bonus appears after every 5 dots and leaves after its life"; "the bonus is worth less the longer you wait, never below the level"; "the snake starts with 4 segments in the middle, moving right".
- [ ] **Step 2:** Run `npm test` (PowerShell) — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test` — PASS; `npm run build` passes.
- [ ] **Step 5:** Commit `feat(snakesnake): the snake rules and Classic configuration`.

---

### Task 2: Shell, input, title, HUD and best scores (playable with plain blocks)

**Files:** Create `input.ts`, `input.test.ts`, `best.ts`, `best.test.ts`, `SnakeSnake.tsx`, `Title.tsx`, `Hud.tsx`, `ArrowPad.tsx`, `GameOver.tsx`, CSS modules, `render/rig.ts` (plain toon blocks for now); update `index.ts` to load `SnakeSnake`; remove the coming-soon component use.

**Interfaces (produces):**

```ts
export function dirFromKey(e: { key: string; repeat: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): Dir | null   // arrows and WASD; key repeats ignored
export function dirFromSwipe(dx: number, dy: number): Dir | null   // dominant axis, at least 24px
export function isConfirmKey(key: string): boolean                 // Enter and Space
export function loadBest(mode: 'classic', level: number): number
export function saveBest(mode: 'classic', level: number, score: number): number   // returns the best to show: max(previous, score), even if storage fails
export function createRig(host: HTMLElement): { resize(w: number, h: number): void; render(state: GameState, events: GameEvent[], reduced: boolean): void; dispose(): void }
```

Shell rules: fixed-step loop with `createStepper` (`src/game/fixedStep.ts`) at the config tick; `useFrameLoop` and `useWindowFrame` as in Appliance Defiance. The board orientation is chosen at game start from the window's aspect and never changes mid-game. The turn queue is cleared on start and on resume. Pause on P/Escape, the pause button, blur or hide. Game-over screen ignores confirm keys and taps for 0.75s. Title: the name, a Classic card (speed level 1–9 picker, best for that level) and a Wild card marked "Coming next" (disabled). HUD: score (four digits) top left, level top right, in a bold local monospace stack, not a copied pixel font. Arrow pad: shown by default when `matchMedia('(pointer: coarse)')` matches, with a title-screen toggle; big buttons, bottom of the window, respecting safe-area insets. Swipes anywhere on the game area turn.

- [ ] **Step 1: Failing tests.** `input.test.ts`: arrows and WASD map; repeats and modified keys ignored; short swipes ignored; diagonal swipes pick the longer axis. `best.test.ts`: best per level is kept separately; a lower score does not replace the best; with storage throwing, load returns 0, the game goes on, and save returns `max(previous best this session, score)`.
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** `npm test`, `npm run build`; play-check in Chrome (own tab, Games dock → SnakeSnake): title, start at level 1 and 9, turning, eating, bonus, death by wall and by self, pause on blur, game-over guard, best score saved, arrow pad clicks.
- [ ] **Step 5:** Commit `feat(snakesnake): playable Classic`.

---

### Task 3: The Classic look

**Files:** Create `render/board.ts`, `render/snake.ts`, `render/food.ts`, `render/effects.ts`; modify `render/rig.ts`.

Look (spec 5.2, 5.7): our own blocky monochrome-LCD take in 3D. A pale green-yellow board (pick a palette of our own, about `#c8d65a` board, `#24301a` ink-dark blocks) with a faint pixel-grid `canvasTexture`; a low raised border; chunky dark blocks for the snake with a slightly rounded head, two light eye dots and a tongue flick on twos; the dot a small dark block that pulses; the bonus critter our own little bug-like creature in the same dark ink, blinking as it times out (no faster than 3 Hz under reduced motion). Cel bands and ink outlines (`addOutlines`). Camera: the whole board, tilted slightly (about 20° from overhead), refitted on resize with a margin for the HUD and the arrow pad. The snake jumps a whole cell per tick (no interpolation). Effects: a gulp puff on eating, a bonk star where the snake died, both canvas-drawn sprites on twos. Shared geometries and materials, one draw per block type where it helps (instancing for snake segments if the snake gets long); everything disposed on close.

- [ ] **Step 1:** Failing test for any pure helper you extract (for example `cameraFit(boardW, boardH, viewW, viewH, margins)` returns a distance that shows the whole board in portrait and landscape).
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** `npm test`, `npm run build`; play-check portrait (420×760) and landscape (maximised), screenshots judged honestly (readable at a glance, not busy), reduced motion, console clean, closing and reopening the window.
- [ ] **Step 5:** Commit `feat(snakesnake): the Classic look`.

---

### Task 4: Review and fixes

- [ ] Dispatch a fresh reviewer over the `src/prototypes/snakesnake/` diff with this plan, the spec and the Review Focus list.
- [ ] Fix Critical and Important findings test-first; record deferred minors.
- [ ] `npm test`, `npm run build`, a final play at levels 1, 5 and 9. Commit fixes.
- [ ] Then write the Wild plan (spec steps 2–4) from the spec and what playing Classic taught us.
