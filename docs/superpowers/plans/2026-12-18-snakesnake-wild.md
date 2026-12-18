# SnakeSnake — Wild — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wild mode: dark generated caves lit by the snake's fading glow and glowing body, glow-bugs, hearts and bumps, a sealed crack that opens, the squeeze to a deeper cave, and puddles and crystals further down.

**Architecture:** Extends the shared tick simulation from the Classic plan (`src/prototypes/snakesnake/sim/`) with an optional `wild` part of the mode configuration and state; Classic behaviour must not change. Cave generation and lighting are pure and tested. The renderer gains a Wild scene: a following tilted camera, cells drawn by brightness, and remembered ground as a sketch.

**Tech Stack:** React 19, TypeScript strict, three 0.187, CSS Modules, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-snakesnake-design.md` (approved), sections 2, 3, 5.1, 5.3–5.8, 6 steps 2–4, 8. **Also read** `docs/superpowers/plans/2026-12-18-snakesnake-classic.md` (Global Constraints apply here too) and its ledger `.superpowers/sdd/2026-12-18-snakesnake-classic/progress.md` (Rulings bind).

## Global Constraints

- Everything in the Classic plan's Global Constraints.
- Classic's rules, tests and look are unchanged by this plan: every Classic test still passes untouched.
- Phone GPU: no per-cell point lights. Brightness is computed in the simulation or on the CPU per cell and drawn with instanced meshes (per-instance colour) or one data texture; at most a couple of real lights in the scene.
- The dark is cosy, not scary (spec 3): deep blue-violet, warm gold light, no jump scares.
- Best Wild score and deepest cave saved under `oz.snakesnake.best.wild` and `oz.snakesnake.deepest`.

## Review Focus

1. **A bump while turns are queued**: the snake stops, a heart is lost once, the queue is cleared, and the next turn into an open cell moves it; a turn back into the wall does nothing and costs nothing. Pinned in Task 1.
2. **Biting yourself while short** (length 4 or less after the bite would leave under 3 segments): the bite costs a heart and leaves at least 3 segments. Pinned in Task 1.
3. **The glow at its floor**: it never drops below 1 cell and never goes negative, at any cave depth. Pinned in Task 1.
4. **Squeezing with a long snake whose tail is still in the old cave's crack area**: the new cave starts with a valid snake laid in a straight open line from the start cell; if that line does not fit, the snake coils along the start chamber without overlapping walls or itself. Pinned in Task 3.
5. **Every generated cave is solvable**: all open cells reachable from the start, enough bugs to open the seal plus spare, and the crack reachable. Pinned in Task 1 with many seeds.

---

## Interfaces (shared across tasks)

```ts
// sim/types.ts additions (Classic leaves `wild` undefined)
export interface WildConfig {
  cave: number                       // 1-based depth
  hearts: number                     // max hearts (3)
  glow: { start: number; max: number; min: number; fade: number }   // radius in cells; fade per second
  bodyLight: number                  // radius lit around each body segment
  bugs: { small: number; big: number; smallGlow: number; bigGlow: number; smallPoints: number; bigPoints: number }
  seal: number                       // bugs needed to open the crack
  caveBonus: number                  // points for reaching this cave
  puddles: number; crystals: number; crystalLight: number
}
// ModeConfig gains: wild?: WildConfig
export type BugKind = 'small' | 'big' | 'heart'
export interface WildState {
  hearts: number; stopped: boolean
  glow: number                       // current radius in cells
  bugs: { cell: Cell; kind: BugKind }[]
  seen: Uint8Array                   // width*height, 1 once lit
  crack: { cell: Cell; open: boolean }
  eatenHere: number; banked: number
  puddles: Cell[]; crystals: { cell: Cell; lit: boolean }[]
  slowTick: boolean                  // in a puddle: skip every other move
}
// GameState gains: wild?: WildState
// GameEvent gains:
//   | { type: 'bumped'; cell: Cell } | { type: 'bit'; cell: Cell; lost: number }
//   | { type: 'bug'; cell: Cell; kind: BugKind } | { type: 'crackOpened'; cell: Cell }
//   | { type: 'squeezed'; cave: number; banked: number } | { type: 'crystalLit'; cell: Cell }
// GameState.over gains 'hearts'
export function wildConfig(cave: number): WildConfig            // sim/wild.ts
export function generateCave(cave: number, seed: number): { width: number; height: number; walls: Cell[]; start: Cell; startDir: Dir; crack: Cell; seed: number }   // sim/cave.ts
export function litCells(state: GameState): Uint8Array          // sim/light.ts: 1 where lit now (head glow ∪ body light ∪ open crack ∪ lit crystals)
export function advanceGlow(state: GameState, dt: number): void // sim/light.ts: fades by time, including while stopped
export function descend(state: GameState, events: GameEvent[]): void   // sim/wild.ts: the squeeze to the next cave
```

`config.ts` starting values (tune by playing; spec 7): `wild: { tick: (cave) => max(0.10, 0.16 * 0.97 ** (cave - 1)), hearts: 3, glow: { start: 4.5, max: 6, min: 1, fade: (cave) => 0.12 + 0.02 * (cave - 1) }, bodyLight: 1.5, bugs: { small: (seal) => seal * 2 + 4, big: 3, smallGlow: 0.8, bigGlow: 2.5, smallPoints: 1, bigPoints: 5 }, heartBug: 'one per cave from cave 2, only while hearts < 3', size: (cave) => min(60, 24 + 4 * (cave - 1)) square, seal: (cave) => 5 + 2 * (cave - 1), caveBonus: (cave) => 25 * cave, puddles: (cave) => cave >= 3 ? 3 + cave : 0, crystals: (cave) => cave >= 5 ? 2 + floor(cave / 2) : 0, crystalLight: 2.5, startLength: 4 }`.

Light is by distance through the grid, **not** blocked by walls (designer's call: readable, cheap; revisit after playing). The renderer reads `litCells` and `seen`.

---

### Task 1: Wild rules (simulation only)

**Files:** Modify `sim/types.ts`, `sim/snake.ts` (bump and bite when `wild` is set), `config.ts`; create `sim/wild.ts`, `sim/cave.ts`, `sim/light.ts`, `sim/wild.test.ts`, `sim/cave.test.ts`, `sim/light.test.ts`.

Rules (spec 5.3): always moving; a move into a wall or rock sets `stopped`, costs a heart, clears the queue, emits `bumped`; while stopped, only a turn into an open cell moves it again (a turn into a wall is ignored, no cost); moving into the body costs a heart and cuts the tail off at the bitten segment (keeping at least 3), emits `bit`; no hearts → `over = 'hearts'`. Eating a bug: grow by 1, glow `+smallGlow/bigGlow` capped at `max`, points, `eatenHere += 1`; a heart-bug restores one heart (max 3) and counts towards the seal. When `eatenHere >= seal` the crack opens (`crackOpened`). `seen` marks every lit cell each tick. Caves: generated from the seed; all open cells reachable from the start; the crack on an open cell far from the start (in the farthest tenth by path distance); bugs placed on free open cells away from the start, at least `seal + 3` of them.

- [ ] **Step 1: Failing tests.** `wild.test.ts`: "bumping a wall stops the snake and costs one heart"; "a turn back into the wall while stopped does nothing"; "a turn into open space moves on"; "queued turns are cleared by a bump"; "biting the body costs a heart and drops the tail"; "a bite never leaves fewer than 3 segments"; "losing the last heart ends the run"; "a heart-bug restores a heart, never above 3"; "the crack opens after `seal` bugs"; "Classic still dies on a wall" (guard). `light.test.ts`: "the glow fades with time, also while stopped"; "the glow never drops below min at cave 20"; "eating a big bug brightens up to max"; "body segments light around themselves"; "seen cells stay seen after the light moves on". `cave.test.ts` (50 seeds × caves 1, 5, 12): "every open cell is reachable from the start"; "the crack is reachable and far from the start"; "there are enough bugs to open the seal with spare"; "same seed, same cave".
- [ ] **Step 2:** Run `npm test` (PowerShell) — FAIL. **Step 3:** Implement. **Step 4:** PASS; `npm run build`.
- [ ] **Step 5:** Commit `feat(snakesnake): Wild rules — caves, glow, bugs, hearts`.

### Task 2: Wild on screen

**Files:** Modify `SnakeSnake.tsx`, `Title.tsx` (Wild card enabled, its best score and deepest cave), `Hud.tsx` (hearts, score, cave number, "bugs n / seal", light gauge), `best.ts`, `render/rig.ts`; create `render/cave.ts`, `render/light.ts`, `render/bug.ts`.

Look (spec 5.7): cave rock as chunky low-poly blocks, deep blue-violet; floor cells drawn with brightness from `litCells` (lit: warm, full colour; seen but not lit: a pale sketch, outlines only, no fill; unseen: black), easing between states over a few frames so light moves smoothly; walls likewise. Camera follows the head, tilted about 25° from overhead, framing about 13 cells across in portrait. The snake glides between ticks (interpolated), with a soft warm glow sprite under the head and smaller ones along the body. Glow-bugs: little bobbing, blinking fireflies drawn faintly even just outside the light. The sealed crack: a dull seam visible only when lit; open: a bright seam with a soft halo visible from anywhere. Bump: a drawn bonk star; bite: a "snip" effect. All shared, instanced where many, disposed on close. Reduced motion: no flicker, no camera bob.

- [ ] **Step 1:** Failing tests for any pure helpers you extract (for example the brightness easing, the camera framing, and `saveBest('wild', ...)`).
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** `npm test`, `npm run build`; play-check (own tab, Games dock → SnakeSnake → Wild): the dark, the fading light, eating bugs, the body trail, the sketch of seen ground, a bump, a bite, the HUD, game over. Portrait and maximised; screenshots judged honestly (cosy, readable, not too dark to play). Console clean.
- [ ] **Step 5:** Commit `feat(snakesnake): Wild on screen`.

### Task 3: Going deeper

**Files:** Modify `sim/wild.ts`, `sim/snake.ts`, `config.ts`, `render/*`, `Hud.tsx`; extend `sim/wild.test.ts`.

Rules (spec 5.4): entering the open crack calls `descend`: length becomes `max(3, ceil(length / 2))`, the lost segments are banked as points (`banked += lost * smallPoints`), `cave += 1`, the cave bonus is added, a new cave is generated from the state's seed, hearts and glow carry over (glow at least `glow.start`), `eatenHere = 0`, emit `squeezed`. The snake is laid out from the new start cell (Review Focus 4). The entered closed crack is just floor.

Look: the squeeze: the snake stretches thin into the crack, the camera dips down after it, a short fade, and it pops out in the new cave with a "pop!" puff; a "CAVE n" burst word like Appliance Defiance's stage word. Under reduced motion, a simple fade.

- [ ] **Step 1: Failing tests:** "the squeeze halves the length, rounded up, never below 3"; "lost length is banked as points"; "the cave bonus is added"; "hearts carry over"; "the glow is at least its starting radius after the squeeze"; "the new cave is bigger, its seal higher, its tick faster"; "a long snake is laid out without overlapping walls or itself"; "a closed crack is ordinary floor".
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** `npm test`, `npm run build`; play-check a descent from cave 1 to 3 (temporarily lower the seal; revert), the burst word, best depth saved.
- [ ] **Step 5:** Commit `feat(snakesnake): going deeper — the crack and the squeeze`.

### Task 4: Puddles and crystals

**Files:** Modify `sim/cave.ts`, `sim/wild.ts`, `sim/light.ts`, `render/*`; extend tests.

Rules (spec 5.4): puddles from cave 3 on open cells (never the start chamber or the crack): while the head is in a puddle the snake moves only every other tick. Crystals from cave 5 on wall-adjacent open cells: brushing past (head next to it) lights it for good; a lit crystal lights `crystalLight` cells around it and counts as lit in `litCells`. Look: puddles as dark glossy patches that ripple when crossed (drawn effect); crystals as faceted cool-blue clusters that bloom with a sparkle when lit.

- [ ] **Step 1: Failing tests:** "a puddle slows the snake to every other tick"; "no puddles before cave 3, none at the start or crack"; "brushing a crystal lights it for good"; "a lit crystal lights the cells around it"; "no crystals before cave 5".
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** `npm test`, `npm run build`; play-check caves 3 and 5 (temporarily start deeper; revert).
- [ ] **Step 5:** Commit `feat(snakesnake): puddles and crystals`.

### Task 5: Review and fixes

- [ ] Dispatch a fresh reviewer over the Wild diff with this plan, the spec and the Review Focus list (also: Classic unchanged, phone performance of the darkness).
- [ ] Fix Critical and Important findings test-first; record deferred minors.
- [ ] `npm test`, `npm run build`, a final Wild run to cave 3 or deeper, and a Classic game to confirm nothing changed. Commit fixes.
