# Appliance Defiance, Step 1 (First Playable) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable window in OZ: Sarge on a three-lane road, auto-firing darts at an endless stream of toasters, with steering, hearts, pause, game over and restart.

**Architecture:** Three layers. A pure TypeScript simulation advanced in fixed 1/60s steps and tested with Vitest; a three.js renderer following the `createRig` pattern in `src/prototypes/hero-exploded/scene.ts` that only reads simulation state; a React shell that owns input, the loop, the HUD and the screens.

**Tech Stack:** React 19, TypeScript (strict), three 0.187, Vitest, CSS Modules. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-18-lane-game-design.md` (build step 1 of section 7). Crates, upgrades, other enemies, levels, score saving and sound are later steps and are not built here.

## Global Constraints

- No asset files. Characters are built in code. Nothing from `_scratch/` is copied into `src/`.
- Size against the window with `useWindowFrame()`, never the browser viewport.
- The loop runs only while the window is `visible`, `focused` and the screen is `playing`.
- Simulation speed must not depend on frame rate: fixed steps of 1/60s.
- All randomness comes from the seed held in the game state.
- Every tunable number lives in `config.ts`; none in logic.
- Device pixel ratio capped at 2. Everything three.js creates is disposed on unmount.
- At most 40 enemies and 60 darts.
- Strict TypeScript; `npm test` and `npm run build` pass at the end of every task.
- Commits: none are made by the implementer. The owner has not asked for commits; leave the work in the working tree and report it.

## Review Focus

1. **A held arrow key.** Key auto-repeat must not fling Sarge across the road; one press is one lane. Pinned in Task 4 (`steerFromKey` ignores `repeat`).
2. **Steering off the edge.** Steering left in lane 0 or right in lane 2 does nothing and leaves no queued move. Pinned in Task 2.
3. **A long stall** (tab in the background, a breakpoint). The game must not run hundreds of steps at once on return. Pinned in Task 1 (`createStepper` caps steps and drops the backlog).
4. **Several enemies reaching the line at once.** Only one heart is lost, because of the safe period. Pinned in Task 2.
5. **A window dragged to nothing, or WebGL missing.** A zero-sized resize must not produce a broken camera; no WebGL shows a message. Pinned in Task 3 (resize guard) and Task 4 (fallback), checked by hand.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/game/random.ts` | Seeded random numbers as a pure function of a seed |
| `src/game/fixedStep.ts` | Turn uneven frame times into fixed steps |
| `src/prototypes/appliance-defiance/index.ts` | Manifest (category "Games") |
| `…/config.ts` | Every tunable number |
| `…/sim/types.ts` | `GameState`, `Input`, `GameEvent` |
| `…/sim/game.ts` | `createGame`, `step` |
| `…/render/parts.ts` | Block-part builders shared by all characters |
| `…/render/characters.ts` | `buildSarge`, `buildToaster`, and their animation |
| `…/render/scene.ts` | `createRig`: scene, camera, road, syncing meshes to state |
| `…/input.ts` | Key and pointer to steer mapping |
| `…/ApplianceDefiance.tsx` + `appliance.module.css` | Shell: loop, input, HUD, screens |

Tests sit beside their files as `*.test.ts`, as elsewhere in the project.

---

### Task 1: Shared game helpers

**Files:**
- Create: `src/game/random.ts`, `src/game/fixedStep.ts`
- Test: `src/game/random.test.ts`, `src/game/fixedStep.test.ts`

**Interfaces:**
- Produces:
  - `nextRandom(seed: number): { value: number; seed: number }` where `value` is in `[0, 1)` and `seed` is the seed to pass next time (mulberry32, as in `hero-exploded/scene.ts`).
  - `createStepper(step: number, maxSteps: number): { advance(dt: number, run: () => void): number; reset(): void }`. `advance` calls `run` once per whole step owed and returns the leftover fraction of a step, in `[0, 1)`. If more than `maxSteps` are owed it runs `maxSteps` and discards the rest.

- [ ] **Step 1: Write the failing tests**

```ts
// random.test.ts
it('gives the same sequence for the same seed', () => {
  const a = nextRandom(42), b = nextRandom(42)
  expect(a).toEqual(b)
  expect(nextRandom(a.seed)).toEqual(nextRandom(b.seed))
})
it('stays in [0, 1) and changes the seed', () => {
  let seed = 1
  for (let i = 0; i < 1000; i++) {
    const r = nextRandom(seed)
    expect(r.value).toBeGreaterThanOrEqual(0)
    expect(r.value).toBeLessThan(1)
    expect(r.seed).not.toBe(seed)
    seed = r.seed
  }
})

// fixedStep.test.ts
it('runs one step per step of time and returns the leftover fraction', () => {
  const s = createStepper(0.1, 5); let n = 0
  expect(s.advance(0.25, () => n++)).toBeCloseTo(0.5)
  expect(n).toBe(2)
  s.advance(0.05, () => n++)
  expect(n).toBe(3)
})
it('caps a long stall and drops the backlog', () => {
  const s = createStepper(0.1, 5); let n = 0
  expect(s.advance(10, () => n++)).toBe(0)
  expect(n).toBe(5)
  s.advance(0.05, () => n++)
  expect(n).toBe(5)
})
it('reset forgets leftover time', () => {
  const s = createStepper(0.1, 5); let n = 0
  s.advance(0.09, () => n++); s.reset(); s.advance(0.09, () => n++)
  expect(n).toBe(0)
})
```

- [ ] **Step 2: Run `npx vitest run src/game`. Expected: FAIL, modules not found.**
- [ ] **Step 3: Implement both files to the signatures above.**
- [ ] **Step 4: Run `npx vitest run src/game`. Expected: PASS.**

---

### Task 2: Simulation

**Files:**
- Create: `src/prototypes/appliance-defiance/config.ts`, `sim/types.ts`, `sim/game.ts`
- Test: `src/prototypes/appliance-defiance/sim/game.test.ts`

**Interfaces:**
- Consumes: `nextRandom` from Task 1.
- Produces:

```ts
// config.ts — distances in metres along the road, times in seconds
export const CONFIG = {
  step: 1 / 60, maxStepsPerFrame: 5,
  lanes: 3, laneWidth: 2.2, roadLength: 34,
  slideTime: 0.12,
  fireInterval: 0.34, dartSpeed: 34, dartReach: 0.6,
  hearts: 3, safeTime: 1.5,
  toaster: { hp: 3, speed: 4.2, points: 10 },
  spawnIntervalStart: 1.5, spawnIntervalEnd: 0.55, spawnRampTime: 90,
  scrollSpeed: 6,
  maxEnemies: 40, maxDarts: 60,
  camera: { fov: 42, height: 11, back: 8.5, lookAhead: 9 },
  maxPixelRatio: 2,
}

// sim/types.ts
export type Steer = -1 | 0 | 1
export interface Input { steer: Steer }            // one lane move requested this step, or none
export interface Player {
  lane: number          // the lane he counts as being in (the target during a slide)
  fromLane: number      // lane the slide started from
  slide: number         // 0..1, 1 when arrived
  queued: Steer         // one remembered move
  fireCooldown: number
  hearts: number
  safe: number          // seconds of safety left after losing a heart
}
export interface Enemy { id: number; kind: 'toaster'; lane: number; z: number; hp: number; flash: number }
export interface Dart { id: number; lane: number; z: number }
export interface GameState {
  seed: number; time: number; nextId: number; spawnTimer: number
  score: number; over: boolean
  player: Player; enemies: Enemy[]; darts: Dart[]
}
export type GameEvent =
  | { type: 'dartFired'; lane: number }
  | { type: 'enemyHit'; id: number }
  | { type: 'enemyDefeated'; id: number; lane: number; z: number }
  | { type: 'heartLost'; hearts: number }
  | { type: 'gameOver' }

// sim/game.ts
export function createGame(seed: number): GameState   // player in lane 1, slide 1, full hearts, no enemies
export function step(state: GameState, input: Input, events: GameEvent[]): void  // mutates state, advances CONFIG.step, pushes events
```

`z` is 0 at Sarge's line and `CONFIG.roadLength` where enemies appear. Rules, from spec 6.4:

- **Steer:** a move into a lane outside `0..lanes-1` is ignored. If a slide is under way (`slide < 1`) the move is stored in `queued` (replacing any earlier one) and applied when the slide ends, subject to the same bounds. Starting a move sets `fromLane = lane`, `lane += steer`, `slide = 0`; `slide` rises by `step / slideTime`.
- **Fire:** when `fireCooldown <= 0` and fewer than `maxDarts` exist, add a dart at `z = 0` in `player.lane`, emit `dartFired`, add `fireInterval` to the cooldown.
- **Darts:** move by `dartSpeed * step`. A dart hits the enemy in its lane with the smallest `z` such that `z >= dart's previous z - dartReach` and `z <= dart's new z + dartReach`. On a hit: remove the dart, `hp -= 1`, `flash = 1`, emit `enemyHit`; at `hp 0` remove the enemy, add `toaster.points`, emit `enemyDefeated`. Darts past `roadLength` are removed. `flash` decays to 0 over about 0.12s.
- **Enemies:** move by `-speed * step`. At `z <= 0` the enemy is removed; if `safe <= 0`, `hearts -= 1`, `safe = safeTime`, emit `heartLost`; at 0 hearts set `over = true` and emit `gameOver`.
- **Spawn:** `spawnTimer` counts down; at 0, if fewer than `maxEnemies`, add a toaster at `z = roadLength` in a lane picked with `nextRandom(state.seed)` (store the new seed), then reset the timer to the interval, which falls linearly from `spawnIntervalStart` to `spawnIntervalEnd` over `spawnRampTime` and stays there.
- When `over` is true, `step` does nothing.

- [ ] **Step 1: Write the failing tests** in `sim/game.test.ts`. Use a helper `run(state, seconds, input?)` that calls `step` `Math.round(seconds / CONFIG.step)` times with `{ steer: 0 }` after the first call, collecting events.

```ts
it('starts in the middle lane with full hearts', () => {
  const g = createGame(1)
  expect(g.player.lane).toBe(1); expect(g.player.hearts).toBe(3); expect(g.over).toBe(false)
})
it('steers one lane and counts as there at once', () => {
  const g = createGame(1); step(g, { steer: 1 }, [])
  expect(g.player.lane).toBe(2); expect(g.player.slide).toBeLessThan(1)
})
it('ignores steering off either edge and queues nothing', () => {
  const g = createGame(1); run(g, 0.2, { steer: 1 }); run(g, 0.2, { steer: 1 })
  expect(g.player.lane).toBe(2); expect(g.player.queued).toBe(0)
})
it('remembers one move made during a slide', () => {
  const g = createGame(1); g.player.lane = 0; g.player.fromLane = 0
  step(g, { steer: 1 }, []); step(g, { steer: 1 }, [])
  expect(g.player.lane).toBe(1)
  run(g, 0.3)
  expect(g.player.lane).toBe(2)
})
it('fires up the player lane at the fire interval', () => {
  const g = createGame(1); g.spawnTimer = 999
  const ev = run(g, 1)
  expect(ev.filter(e => e.type === 'dartFired').length).toBe(Math.floor(1 / CONFIG.fireInterval) + 1)
})
it('a dart damages the nearest enemy in its lane only', () => {
  const g = createGame(1); g.spawnTimer = 999
  g.enemies.push({ id: 90, kind: 'toaster', lane: 1, z: 8, hp: 3, flash: 0 },
                 { id: 91, kind: 'toaster', lane: 1, z: 14, hp: 3, flash: 0 },
                 { id: 92, kind: 'toaster', lane: 0, z: 6, hp: 3, flash: 0 })
  const ev = run(g, 0.3)
  expect(ev.find(e => e.type === 'enemyHit')).toMatchObject({ id: 90 })
  expect(g.enemies.find(e => e.id === 91)!.hp).toBe(3)
  expect(g.enemies.find(e => e.id === 92)!.hp).toBe(3)
})
it('a fast dart cannot skip through an enemy', () => {
  const g = createGame(1); g.spawnTimer = 999; g.player.fireCooldown = 999
  g.darts.push({ id: 1, lane: 1, z: 9.9 })
  g.enemies.push({ id: 90, kind: 'toaster', lane: 1, z: 10.2, hp: 3, flash: 0 })
  step(g, { steer: 0 }, [])
  expect(g.enemies[0].hp).toBe(2); expect(g.darts.length).toBe(0)
})
it('defeating an enemy scores and removes it', () => {
  const g = createGame(1); g.spawnTimer = 999
  g.enemies.push({ id: 90, kind: 'toaster', lane: 1, z: 5, hp: 1, flash: 0 })
  const ev = run(g, 0.3)
  expect(ev.some(e => e.type === 'enemyDefeated')).toBe(true)
  expect(g.score).toBe(CONFIG.toaster.points); expect(g.enemies.length).toBe(0)
})
it('an enemy reaching the line costs one heart, in any lane', () => {
  const g = createGame(1); g.spawnTimer = 999
  g.enemies.push({ id: 90, kind: 'toaster', lane: 0, z: 0.01, hp: 3, flash: 0 })
  step(g, { steer: 0 }, [])
  expect(g.player.hearts).toBe(2); expect(g.enemies.length).toBe(0)
})
it('several enemies arriving together cost one heart', () => {
  const g = createGame(1); g.spawnTimer = 999
  for (const lane of [0, 2]) g.enemies.push({ id: 90 + lane, kind: 'toaster', lane, z: 0.01, hp: 3, flash: 0 })
  step(g, { steer: 0 }, [])
  expect(g.player.hearts).toBe(2); expect(g.enemies.length).toBe(0)
})
it('ends at zero hearts and then stands still', () => {
  const g = createGame(1); g.spawnTimer = 999; g.player.hearts = 1
  g.enemies.push({ id: 90, kind: 'toaster', lane: 0, z: 0.01, hp: 3, flash: 0 })
  const ev: GameEvent[] = []; step(g, { steer: 0 }, ev)
  expect(g.over).toBe(true); expect(ev.some(e => e.type === 'gameOver')).toBe(true)
  const t = g.time; step(g, { steer: 1 }, []); expect(g.time).toBe(t); expect(g.player.lane).toBe(1)
})
it('spawns toasters at the far end, within lanes, and never above the cap', () => {
  const g = createGame(7); g.player.fireCooldown = 1e9; g.player.safe = 1e9
  run(g, 120)
  expect(g.enemies.length).toBeLessThanOrEqual(CONFIG.maxEnemies)
  for (const e of g.enemies) { expect(e.lane).toBeGreaterThanOrEqual(0); expect(e.lane).toBeLessThan(CONFIG.lanes) }
})
it('the same seed and inputs give the same game', () => {
  const a = createGame(5), b = createGame(5)
  for (let i = 0; i < 1200; i++) { const s = (i % 97 === 0 ? 1 : i % 61 === 0 ? -1 : 0) as Steer; step(a, { steer: s }, []); step(b, { steer: s }, []) }
  expect(a).toEqual(b)
})
```

- [ ] **Step 2: Run `npx vitest run src/prototypes/appliance-defiance`. Expected: FAIL, module not found.**
- [ ] **Step 3: Implement `config.ts`, `sim/types.ts` and `sim/game.ts` to the interfaces and rules above.**
- [ ] **Step 4: Run the same command. Expected: PASS, 13 tests.**

---

### Task 3: Characters and scene

**Files:**
- Create: `src/prototypes/appliance-defiance/render/parts.ts`, `render/characters.ts`, `render/scene.ts`
- Test: `src/prototypes/appliance-defiance/render/scene.test.ts` (layout maths only)

**Interfaces:**
- Consumes: `GameState`, `GameEvent`, `CONFIG` from Task 2.
- Produces:

```ts
// render/parts.ts
export function block(w: number, h: number, d: number, colour: number): THREE.Mesh   // flat-shaded box, origin at its centre
export function limb(w: number, h: number, d: number, colour: number): THREE.Group   // box hanging from a pivot at its top, so rotation swings it
export function blobShadow(radius: number): THREE.Mesh                               // dark translucent disc just above the road
export function disposeAll(root: THREE.Object3D): void

// render/characters.ts
export interface Character {
  root: THREE.Group
  /** Pose for this instant. `t` seconds, `flash` 0..1 white-out, `squash` 0..1. */
  animate(t: number, flash: number, squash: number): void
}
export function buildSarge(): Character
export function buildToaster(): Character

// render/scene.ts
export function laneX(lane: number): number        // world x of a lane centre; lane 1 is 0
export function playerX(p: Player): number         // eased between fromLane and lane by slide
export interface Rig {
  resize(width: number, height: number): void      // CSS pixels; ignores a zero width or height
  render(state: GameState, events: GameEvent[], alpha: number, reduced: boolean): void
  dispose(): void
}
export function createRig(host: HTMLElement): Rig  // throws if WebGL is unavailable
```

Character style, from spec 6.2 and the references in `_scratch/character ideas`:

- About two heads tall, head roughly 40% of total height. Sarge is about 1.5 units tall.
- `MeshLambertMaterial` with `flatShading: true`; boxes and low-segment cylinders only; no textures.
- **Sarge:** skin-coloured block head; a green helmet wider than the head, sitting low over the eyes; two dark block eyes; a block nose; a very large blond moustache made of two angled blocks wider than the face; green torso; stubby arms and legs from `limb`; block boots; a dart blaster block held forward. He faces up the road (away from the camera), so the helmet, shoulders and the moustache tips poking out either side are what reads from behind; make the moustache wide enough to be seen.
- **Toaster:** chrome-grey box body wider than tall, two bread-slice blocks sticking out of the top, a face on the front (angry block eyebrows, dot eyes, a lever for a nose), two stubby legs, two stub arms. It faces down the road, towards the camera.
- **Animation in `animate`:** walk cycle with legs and arms swinging in opposition and the body bobbing (Sarge at a running pace, the toaster a waddle with a side-to-side rock); `squash` scales the root wide and short; `flash` blends every material's emissive towards white. The toaster's slices jump up in proportion to `flash`.

Scene:

- Camera: perspective, `CONFIG.camera`. Positioned behind and above Sarge looking up the road, so the whole road length is in view with Sarge near the bottom. In `resize`, keep the three lanes in view at any aspect: when the window is narrower than portrait the field of view widens so the road's full width at Sarge's line still fits.
- Road: a dark strip `lanes * laneWidth` wide with two dashed lane lines and grass verges. Dashes and a few verge props (bushes, a gnome-free garden: flower blocks, fence posts) scroll towards the camera at `scrollSpeed` and wrap, driven by `state.time`.
- Light: one `DirectionalLight` plus `HemisphereLight`. No shadow maps; each character gets a `blobShadow`.
- Sky/background colour set on the renderer; fog matching it so the far end fades.
- `render` keeps a `Map<number, Character>` for enemies: build one for each new enemy id, remove (and dispose) those gone. Geometries and materials for toasters are created once and shared; per-enemy flash therefore uses a per-character colour multiplier or cloned material, builder's choice. Darts are small orange cylinders with a red suction cup, pooled.
- On `enemyDefeated`: if `reduced` is false, spawn 6 to 8 small blocks at that spot that fly out, fall, and are removed after about 0.6s; if `reduced`, nothing extra (the enemy simply goes). On `heartLost` with `reduced` false, a short camera shake. While `player.safe > 0` Sarge blinks (visible toggled about 10 times a second).
- `alpha` is the fraction of a step since the last one: draw enemies at `z - speed * step * alpha` and darts at `z + dartSpeed * step * alpha`.
- `dispose` removes the canvas, disposes renderer, geometries and materials.

- [ ] **Step 1: Write the failing test**

```ts
it('centres the middle lane and spaces lanes by laneWidth', () => {
  expect(laneX(1)).toBe(0)
  expect(laneX(2) - laneX(1)).toBeCloseTo(CONFIG.laneWidth)
  expect(laneX(0)).toBeCloseTo(-CONFIG.laneWidth)
})
it('slides the player between lanes', () => {
  const p = { ...createGame(1).player, fromLane: 1, lane: 2 }
  expect(playerX({ ...p, slide: 0 })).toBeCloseTo(laneX(1))
  expect(playerX({ ...p, slide: 1 })).toBeCloseTo(laneX(2))
  const mid = playerX({ ...p, slide: 0.5 })
  expect(mid).toBeGreaterThan(laneX(1)); expect(mid).toBeLessThan(laneX(2))
})
```

- [ ] **Step 2: Run `npx vitest run src/prototypes/appliance-defiance/render`. Expected: FAIL.**
- [ ] **Step 3: Implement `parts.ts`, `characters.ts`, `scene.ts`.** `laneX` and `playerX` must not touch WebGL so the test can import them.
- [ ] **Step 4: Run the test. Expected: PASS. Run `npx tsc --noEmit`. Expected: no errors.**

---

### Task 4: Shell, manifest and play-check

**Files:**
- Create: `src/prototypes/appliance-defiance/index.ts`, `input.ts`, `ApplianceDefiance.tsx`, `appliance.module.css`
- Test: `src/prototypes/appliance-defiance/input.test.ts`

**Interfaces:**
- Consumes: `createGame`, `step`, `CONFIG`, `createRig`, `createStepper`, `useFrameLoop` (`src/hero/useFrameLoop.ts`), `useWindowFrame` (`src/os/WindowManager/WindowContext.tsx`), `useReducedMotion` (`src/motion`).
- Produces:

```ts
// input.ts
export function steerFromKey(e: { key: string; repeat: boolean }): Steer   // ←/a/A → -1, →/d/D → 1, anything else or repeat → 0
export function steerFromPoint(x: number, width: number): Steer            // left half → -1, right half → 1
// ApplianceDefiance.tsx
export function ApplianceDefiance(props: PrototypeProps): JSX.Element
```

Manifest: `id: 'appliance-defiance'`, `title: 'Appliance Defiance'`, `icon: '🍞'`, `category: 'Games'`, `description: 'Hold the garden path against a march of angry toasters'`, `defaultWidth: 460`, `defaultHeight: 760`.

Shell behaviour:

- Screens: `'title' | 'playing' | 'paused' | 'over'`, held in React state. The game state, stepper, pending steer and event list live in refs so the loop never re-renders React.
- Title: the name, one line ("The appliances have had enough."), controls (← → or A D to move, P to pause), a Play button. Enter or Space starts.
- Playing: HUD over the canvas showing hearts and score. The HUD re-renders only when hearts or score change (compare in the loop, set state on change).
- Paused: "Paused", Resume button; P, Esc, Enter or Space resume.
- Over: "Toasted.", the score, Play again; Enter or Space restarts with `createGame(Date.now())` and `stepper.reset()`.
- Loop: `useFrameLoop(tick, visible && focused && screen === 'playing' && !failed)`. `tick` calls `stepper.advance(dt, () => { step(game, { steer: pending }, events); pending = 0 })`, then `rig.render(game, events, alpha, reduced)` and clears `events`. When `game.over` becomes true, switch to `'over'`.
- When `visible` or `focused` becomes false while playing, switch to `'paused'`.
- One frame is drawn whenever the size, the screen or `reduced` changes, so the title, paused and over screens show the scene behind them.
- Keyboard: the root element is focusable (`tabIndex={0}`), focuses itself on mount and on pointer down, and handles `onKeyDown`. Game keys call `preventDefault` so arrows and Space do not scroll. Pointer down on the playfield while playing steers with `steerFromPoint`.
- `createRig` in an effect, with try/catch setting `failed`; when failed, show "This game needs WebGL, which is not available here." Dispose on unmount.
- `rig.resize(width, height)` from `useWindowFrame()` whenever they change.
- Styling: HUD and screens use the project's theme variables for text and panels; hearts are drawn in CSS or as text glyphs, no images.

- [ ] **Step 1: Write the failing test**

```ts
it('maps arrows and A/D to a lane move', () => {
  expect(steerFromKey({ key: 'ArrowLeft', repeat: false })).toBe(-1)
  expect(steerFromKey({ key: 'd', repeat: false })).toBe(1)
  expect(steerFromKey({ key: 'A', repeat: false })).toBe(-1)
  expect(steerFromKey({ key: 'x', repeat: false })).toBe(0)
})
it('ignores a held key', () => {
  expect(steerFromKey({ key: 'ArrowRight', repeat: true })).toBe(0)
})
it('steers towards the half that was pressed', () => {
  expect(steerFromPoint(10, 400)).toBe(-1)
  expect(steerFromPoint(390, 400)).toBe(1)
})
```

- [ ] **Step 2: Run `npx vitest run src/prototypes/appliance-defiance/input.test.ts`. Expected: FAIL.**
- [ ] **Step 3: Implement `input.ts`, `index.ts`, `ApplianceDefiance.tsx`, `appliance.module.css`.**
- [ ] **Step 4: Run `npm test` and `npm run build`. Expected: all tests pass, build succeeds.**
- [ ] **Step 5: Play-check in the browser** with `npm run dev` (port 3000). Open the launcher, find Appliance Defiance under Games, and confirm each of these by looking:
  - Sarge and the toasters read clearly as characters; the road scrolls; darts fly; toasters flash, lose toast-jump, and pop into blocks.
  - One press moves one lane; holding a key moves one lane; edges hold.
  - Letting toasters through costs hearts, Sarge blinks, three losses reach "Toasted.", Play again works.
  - P pauses; clicking another window pauses; minimising pauses.
  - Resizing the window wide, narrow and very small keeps the three lanes in view and nothing breaks.
  - With "force reduced motion" on in the tuning panel: no shake, no block burst, game still plays.
  - No errors in the console.
- [ ] **Step 6: Fix anything the play-check found, re-run `npm test` and `npm run build`.**
