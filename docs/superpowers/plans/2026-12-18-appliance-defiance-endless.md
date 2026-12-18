# Appliance Defiance: Endless Run Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Appliance Defiance into one endless high-score run with health, upgrade loss on hits, six appliances (three of which shoot), stages with changing scenery, and new weapons and abilities.

**Architecture:** The pure simulation in `sim/` is split into focused modules and extended through data tables (enemy types, stages, upgrades); the renderer in `render/` picks models, scenery themes and drawn effects from matching tables; the React shell gains a HUD component. Every rule is unit-tested first; look and feel are checked by playing.

**Tech Stack:** React 19, TypeScript (strict), three 0.187, Vitest, CSS Modules. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-18-appliance-defiance-endless-design.md` (and, for anything it does not change, `docs/superpowers/specs/2026-12-18-lane-game-design.md`).

All paths below are under `src/prototypes/appliance-defiance/` unless they start with `src/` or `docs/`.

## Global Constraints

- Branch `lane-game-step-1`, local only. Never push. Commit each task with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, committing by path (`git commit -- <paths>`).
- No asset files. Models, scenery, effects and HUD art are made in code. Nothing from `_scratch/` is copied into `src/`.
- Simulation stays pure (no three.js, no React, no DOM), deterministic from its seed, advanced in fixed steps of `CONFIG.step`.
- Every tunable number lives in `config.ts`.
- Look: low-poly blocks, `flatMaterial` cel shading, `addOutlines` ink outlines, poses through `onTwos`, effects drawn on canvas in `render/effects.ts` and played at 12 drawings a second.
- Reduced motion: no shake, no full-screen flashes, effects smaller; the game itself still moves.
- Every source of damage is announced before it lands (spec 3, anti-goals).
- `npm test` and `npm run build` pass at the end of every task.

## Review Focus

1. **A hit during the 1.5s safe period** removes no health and no upgrade, including kettle blasts and projectiles. Pinned in Task 2 (`hurt` test "ignores hits while safe").
2. **Two damage sources in the same step** (a projectile and an appliance at the line together) cost one hit, not two. Pinned in Task 2.
3. **Losing the current weapon mid-volley**: darts already in the air keep flying; the next volley uses the weapon underneath. Pinned in Task 6.
4. **A kettle blast that kills another kettle** sets off that kettle too, in the same step, without looping for ever. Pinned in Task 3.
5. **The best score with storage blocked** (private mode): the game still runs and simply does not save. Pinned in Task 2 (`loadBest`/`saveBest` swallow errors).

---

## File structure after the plan

| File | Responsibility |
|---|---|
| `sim/types.ts` | All state, input and event types |
| `sim/game.ts` | `createGame`, `step` (order of rules only) |
| `sim/player.ts` | Steering, dash, firing per weapon, buddy |
| `sim/upgrades.ts` | The upgrade list: grant, lose newest, derived boosts/weapon/abilities |
| `sim/damage.ts` | `hurt`, `blast` |
| `sim/enemies.ts` | Enemy table and per-kind behaviour |
| `sim/projectiles.ts` | Projectile movement and hits |
| `sim/stages.ts` | Stage table, stage clock, lap scaling, spawning of enemies and crates |
| `render/appliances.ts` | Model builders for kettle, vacuum, microwave, fridge, blender (toaster stays in `characters.ts`) |
| `render/themes.ts` | Scenery themes and the sweep between them |
| `render/effects.ts` | Gains the new drawn effects |
| `Hud.tsx` + `hud.module.css` | Health bar, upgrade row, score, stage |
| `best.ts` | Best score in `localStorage` |

---

### Task 1: Split the simulation (no behaviour change)

**Files:** Create `sim/player.ts`, `sim/upgrades.ts`, `sim/damage.ts`, `sim/enemies.ts`, `sim/stages.ts`; modify `sim/game.ts`.

**Interfaces:** Produces the modules above, each exporting the functions it takes from `game.ts`. `game.ts` keeps exporting `createGame`, `step`, `buddyLane`, `fireInterval` (re-exported) so callers do not change.

- [ ] **Step 1:** Move each function of `sim/game.ts` into the module named in the file table. No logic changes.
- [ ] **Step 2:** Run `npx vitest run src/prototypes/appliance-defiance` — Expected: the same count as before the move, all passing. Run `npx tsc --noEmit` — Expected: clean.
- [ ] **Step 3:** Commit `refactor(appliance-defiance): split simulation into modules`.

---

### Task 2: Health, the upgrade list, health crates, best score (spec step 1)

**Files:** Modify `sim/types.ts`, `sim/upgrades.ts`, `sim/damage.ts`, `sim/game.ts`, `config.ts`, `render/crate.ts`, `render/scene.ts`, `ApplianceDefiance.tsx`; create `sim/upgrades.test.ts`, `sim/damage.test.ts`, `Hud.tsx`, `hud.module.css`, `best.ts`, `best.test.ts`. Update existing tests that use `hearts`.

**Interfaces (produces):**

```ts
// sim/types.ts
export type BoostKind = 'rapid' | 'double'
export type WeaponKind = 'dart' | 'spread' | 'water' | 'bomb'
export type AbilityKind = 'shield' | 'magnet' | 'dash'
/** What a crate can hold. Only the first three groups go on the list. */
export type UpgradeKind = BoostKind | Exclude<WeaponKind, 'dart'> | AbilityKind | 'buddy' | 'health'
// Player: remove hearts, fireLevel, dartCount. Add:
//   health: number                // 0..CONFIG.health.max
//   upgrades: UpgradeKind[]       // oldest first; never holds 'buddy' or 'health'
export type DamageSource = 'line' | 'projectile' | 'blast'
// GameEvent: remove heartLost. Add:
//   | { type: 'damaged'; amount: number; source: DamageSource; health: number; lost: UpgradeKind | null }
//   | { type: 'shieldPopped' }
//   | { type: 'upgradeLost'; upgrade: UpgradeKind }

// sim/upgrades.ts
export function fireLevel(p: Player): number            // count of 'rapid'
export function dartCount(p: Player): number            // 1 + count of 'double'
export function currentWeapon(p: Player): WeaponKind    // newest weapon in the list, else 'dart'
export function hasAbility(p: Player, a: AbilityKind): boolean
export function canUse(p: Player, u: UpgradeKind): boolean   // false when at its limit / already held / health full
export function grant(state: GameState, u: UpgradeKind, events: GameEvent[]): void
export function loseNewest(p: Player): UpgradeKind | null

// sim/damage.ts
export function hurt(state: GameState, amount: number, source: DamageSource, events: GameEvent[]): void

// best.ts
export const BEST_KEY = 'oz.appliance-defiance.best'
export function loadBest(storage?: Pick<Storage, 'getItem'>): number
export function saveBest(score: number, storage?: Pick<Storage, 'getItem' | 'setItem'>): number  // returns the best after saving
```

`config.ts`: replace `hearts` with `health: { max: 100, line: 20, projectile: 12, blast: 15, crate: 30 }`; crate tables gain `health` and lose `heart`.

Rules (spec 5.1, 5.2): `hurt` does nothing while `player.safe > 0` or the game is over. If the shield is held, it is removed from the list, `shieldPopped` is emitted, `safe` is set, and no health is lost. Otherwise health drops by `amount` (not below 0), the newest upgrade is removed, `damaged` is emitted, `safe = CONFIG.safeTime`; at 0 health `over = true` and `gameOver` is emitted. An appliance reaching the line calls `hurt(state, CONFIG.health.line, 'line', events)`.

- [ ] **Step 1: Write the failing tests.**
  - `upgrades.test.ts`: `fireLevel`/`dartCount`/`currentWeapon` read the list (`['rapid','spread','rapid']` → 2, 1, `'spread'`; `[]` → 0, 1, `'dart'`); `grant('health')` adds `CONFIG.health.crate` capped at max and leaves the list alone; `grant('buddy')` sets the buddy timer and leaves the list alone; `canUse('rapid')` is false at `rapidFireMax`; `canUse('health')` is false at full health; `canUse('shield')` false when already held.
  - `damage.test.ts`: "loses health and the newest upgrade" (`['rapid','double']`, `hurt(20)` → health 80, list `['rapid']`, event `lost: 'double'`); "costs only health with an empty list"; "ignores hits while safe"; "two sources in the same step cost one hit" (an appliance at the line and a `hurt` call in the same step → health 80); "a shield takes the whole hit" (list `['rapid','shield']` → health 100, list `['rapid']`, `shieldPopped`); "ends the run at zero health".
  - `best.test.ts`: saves only when higher; `loadBest` returns 0 for missing or junk values; both swallow a storage that throws.
  - Update `game.test.ts` heart tests to health.
- [ ] **Step 2:** Run `npx vitest run src/prototypes/appliance-defiance` — Expected: the new tests FAIL.
- [ ] **Step 3:** Implement the interfaces above. Crates offer only `canUse` kinds, weighted so `health` weighs more as health falls (weight × (1 + 2 × missing fraction)).
- [ ] **Step 4:** `Hud.tsx`: props `{ health: number; max: number; upgrades: UpgradeKind[]; buddyTime: number; score: number; stage: number }`. Health bar per spec 5.5: round heart badge with ink outline, segmented bar (10 segments), lost part flashes white then drains (CSS transition on a trailing bar, none under reduced motion). Upgrade row: an icon per held kind with segment pips for `rapid` and `double`, the newest item marked with a small "next to lose" notch. Score and "STAGE n" on the right. `ApplianceDefiance.tsx` replaces the hearts and chips with `<Hud>`, updating state only when a shown value changes. Title and game-over screens show the best score; game over calls `saveBest` and says "New best!" when beaten.
- [ ] **Step 5:** Health crate model in `render/crate.ts`: red with a white plus (the old heart crate's look), keyed `health`.
- [ ] **Step 6:** Run `npm test` and `npm run build` — Expected: all pass. Play-check: hits drain the bar and drop the newest upgrade; health crates refill; best score survives a reload.
- [ ] **Step 7:** Commit `feat(appliance-defiance): health bar, upgrade loss on hits, best score`.

---

### Task 3: Kettles (spec step 2)

**Files:** Modify `sim/types.ts`, `sim/enemies.ts`, `sim/damage.ts`, `sim/stages.ts`, `config.ts`, `render/scene.ts`, `render/effects.ts`; create `render/appliances.ts`, `sim/enemies.test.ts`.

**Interfaces (produces):**

```ts
export type EnemyKind = 'toaster' | 'kettle' | 'vacuum' | 'microwave' | 'fridge' | 'blender'
// Enemy gains: kind: EnemyKind; maxHp: number; state: 'walk' | 'sidestep' | 'tell' | 'fire'; timer: number; shots: number; fromLane: number
// GameEvent gains: | { type: 'blast'; lane: number; z: number; radius: number } ; enemyDefeated gains kind: EnemyKind
export function blast(state: GameState, lane: number, z: number, events: GameEvent[]): void   // sim/damage.ts
export function enemyDamaged(state: GameState, enemy: Enemy, amount: number, events: GameEvent[]): void  // sim/enemies.ts; the one way any weapon or blast hurts an enemy
export function buildKettle(): Character   // render/appliances.ts
```

`config.ts`: `enemies: { toaster: {...}, kettle: { hp: 4, speed: 3.4, angrySpeed: 6, points: 25 } }` (move `toaster` in here), `blast: { radius: 2.6, damage: 3 }` (radius in metres, measured with lanes `laneWidth` apart; damage to appliances and crates).

Rules (spec 5.3): a kettle below full health is "angry" and moves at `angrySpeed`. When a kettle's hp reaches 0 it calls `blast` at its position. `blast` emits `blast`, damages every appliance and crate within `radius` through `enemyDamaged` / crate hits, and calls `hurt(state, CONFIG.health.blast, 'blast', events)` if Sarge's line position (lane, z = 0) is within `radius`. A kettle reaching the line costs the usual `line` damage only and still blasts appliances and crates. Chains: a kettle killed by a blast blasts in turn; each kettle blasts once (mark it before blasting).

- [ ] **Step 1: Failing tests** in `enemies.test.ts`: "a damaged kettle speeds up"; "a destroyed kettle damages nearby appliances and crates but not far ones"; "a kettle destroyed near Sarge hurts him"; "a kettle destroyed far away does not"; "a blast that destroys a kettle sets it off, each kettle once" (three kettles in a row, finite events, all gone); "a kettle reaching the line costs line damage once".
- [ ] **Step 2:** Run tests — Expected: FAIL.
- [ ] **Step 3:** Implement. Stage 1 spawns kettles among toasters (about 1 in 4) after the first 15 seconds.
- [ ] **Step 4:** Render: `buildKettle` — a chunky faceted kettle body, spout, handle, lid knob, cross face, stubby legs; steam puffs from the spout and a rattling lid when angry (pass `flash` and an `angry` flag through `animate`; extend `Character.animate` with an optional 5th parameter `mood = 0`). A blast ring drawn on the road (flat ring mesh of the blast radius, pulsing) under any kettle at or below half health, so the danger zone is visible before it is shot. Effect `blast` in `effects.ts`: the boom, larger, with a white steam ring; reduced motion → smaller, no shake.
- [ ] **Step 5:** `npm test`, `npm run build`; play-check kettles, the ring, chains, and self-damage. Commit `feat(appliance-defiance): kettles that explode`.

---

### Task 4: Stages, the street, the vacuum (spec step 3)

**Files:** Modify `sim/types.ts`, `sim/stages.ts`, `sim/enemies.ts`, `config.ts`, `render/scene.ts`, `render/appliances.ts`, `render/effects.ts`, `Hud.tsx`; create `sim/stages.test.ts`, `render/themes.ts`.

**Interfaces (produces):**

```ts
// GameState gains: stage: number (1-based, unbounded); stageTime: number
// GameEvent gains: | { type: 'stageStarted'; stage: number; theme: ThemeId }
export type ThemeId = 'garden' | 'street' | 'junkyard' | 'showroom' | 'factory'
export interface StageSpec { theme: ThemeId; newcomer: EnemyKind | null; mix: Partial<Record<EnemyKind, number>> }
export const STAGES: StageSpec[]                     // sim/stages.ts, five entries, spec 5.4 table
export function stageSpec(stage: number): StageSpec  // wraps after 5; from stage 6 `mix` includes every kind
export function lapScale(stage: number): { hp: number; speed: number; spawn: number; fire: number }  // 1 for stages 1–5, rising each lap
export interface Theme { sky: number; fog: number; ground: number; path: number; line: number; kerb: number; build(parent: THREE.Group, z0: number): void }
export const THEMES: Record<ThemeId, Theme>          // render/themes.ts
```

`config.ts`: `stageLength: 75`, `lap: { hp: 0.25, speed: 0.08, spawn: 0.12, fire: 0.15 }` (added per lap), `newcomerSolo: 2` (the newcomer appears alone this many times first), `enemies.vacuum: { hp: 2, speed: 6.5, points: 20, laneChangeEvery: 2.2, windUp: 0.35 }`.

- [ ] **Step 1: Failing tests** in `stages.test.ts`: "a new stage starts every stageLength seconds and emits stageStarted"; "stage 2 brings the vacuum, alone at first"; "stageSpec wraps after five and mixes everything"; "lapScale is 1 in the first lap and grows after"; "the spawn interval steps up between stages". In `enemies.test.ts`: "a vacuum winds up before changing lane and never leaves the road".
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement; the vacuum's lane change is `state: 'sidestep'` with `fromLane`, taking `windUp` seconds, visible to the renderer.
- [ ] **Step 4:** Render: `themes.ts` with `garden` (today's scenery, moved here) and `street` (kerbs, lamp posts, letterboxes, hedges, grey road with yellow centre dashes). The scene keeps the scenery as a strip of periods; when `stageStarted` arrives, new periods are built in the new theme at the far end so the change sweeps towards the camera, and sky, fog and ground colours blend over 3 seconds. `buildVacuum`: a flat disc with a bumper, spinning side brushes, tiny angry eyes; it leans into a sidestep. Effect `stageWord`: a comic burst shape with "STAGE n" lettering drawn on canvas, shown centre screen for 1.5s (a DOM overlay in the shell is acceptable instead; builder's choice). HUD shows the stage.
- [ ] **Step 5:** `npm test`, `npm run build`; play-check a stage change (temporarily shorten `stageLength` to check, then restore). Commit `feat(appliance-defiance): stages, street scenery and the vacuum`.

---

### Task 5: Projectiles, the junkyard, the microwave (spec step 4)

**Files:** Modify `sim/types.ts`, `sim/enemies.ts`, `sim/game.ts`, `config.ts`, `render/*`; create `sim/projectiles.ts`, `sim/projectiles.test.ts`.

**Interfaces (produces):**

```ts
export type ProjectileKind = 'popcorn' | 'ice' | 'spray'
export interface Projectile { id: number; kind: ProjectileKind; lane: number; z: number; age: number }
// GameState gains projectiles: Projectile[]
// GameEvent gains: | { type: 'shotWarned'; id: number; lane: number } | { type: 'shotFired'; id: number; kind: ProjectileKind; lane: number }
export function moveProjectiles(state: GameState, events: GameEvent[]): void
```

`config.ts`: `projectiles: { popcorn: { speed: 11 }, ice: { speed: 8 }, spray: { length: 6, life: 0.6 } }`, `shooting: { tell: 0.8, minTell: 0.6, sidestep: 0.35 }`, `enemies.microwave: { hp: 5, speed: 3.2, points: 35, stopAt: 18, shots: 3, between: 1.1 }`.

Rules (spec 5.3 as amended in section 10): a shooter walks to its stop point; if Sarge is not in its lane it sidesteps into his lane (`'sidestep'`, `shooting.sidestep` seconds); then `'tell'` for `shooting.tell` (never below `minTell`, also after lap scaling), emitting `shotWarned`; then fires down its own lane (`shotFired`) and repeats from the sidestep check until `shots` are used, then walks on. Destroying it during a tell cancels the shot. A projectile hits Sarge (`hurt(..., 'projectile')`) when it reaches z ≤ 0 in the lane Sarge is in; otherwise it is removed harmlessly. Darts pass through projectiles.

- [ ] **Step 1: Failing tests** in `projectiles.test.ts`: "a microwave stops, warns at least minTell, then fires down its lane"; "it sidesteps into Sarge's lane first"; "killing it mid-tell cancels the shot"; "popcorn hurts Sarge only in its lane"; "a dodged projectile does nothing"; "the warning is never shorter than minTell at any lap".
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** Render: `junkyard` theme (tyre stacks, scrap piles, chain-link fence, dirt road). `buildMicrowave`: box body, dark window door with a light inside that glows during the tell, a keypad, a cross face above the door. Popcorn: a small white faceted cluster tumbling down the lane with a drawn speed-streak trail. A warning marker on the road at Sarge's line in the threatened lane during every tell (a flashing chevron). 
- [ ] **Step 5:** `npm test`, `npm run build`; play-check. Commit `feat(appliance-defiance): projectiles, junkyard and the microwave`.

---

### Task 5b: Jump, duck and holes (spec section 11)

**Files:** Modify `sim/types.ts`, `sim/player.ts`, `sim/damage.ts`, `sim/projectiles.ts`, `sim/stages.ts`, `sim/game.ts`, `config.ts`, `input.ts`, `ApplianceDefiance.tsx`, `render/*`; create `sim/moves.test.ts`, `sim/holes.ts`, `sim/holes.test.ts`; extend `input.test.ts`, `sim/projectiles.test.ts`.

**Interfaces (produces):**

```ts
export type Move = 'run' | 'jump' | 'duck'
// Player gains: move: Move; moveTime: number   (seconds left in the current jump or duck; 0 when running)
// Input gains: jump: boolean; duck: boolean     (one-shot presses, like steering)
export interface Hole { id: number; lane: number; z: number; length: number; sprung: boolean }
// GameState gains holes: Hole[]
// DamageSource gains 'hole'
// GameEvent gains: | { type: 'jumped' } | { type: 'landed' } | { type: 'ducked' } | { type: 'fellIn'; lane: number }
export const PROJECTILE_HEIGHT: Record<ProjectileKind, 'high' | 'low' | 'lane'>   // popcorn high, ice low, spray lane
export function moveHoles(state: GameState, events: GameEvent[]): void
export function moveFromKey(e: { key: string; repeat: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): 'jump' | 'duck' | null   // input.ts
export function moveFromSwipe(dx: number, dy: number): 'jump' | 'duck' | null   // input.ts: vertical-dominant swipe of at least 30px; otherwise null
```

`config.ts`: `moves: { jump: 0.6, duck: 0.6, jumpHeight: 1.4 }`, `damage.hole: 20`, `holes: { length: 1.6, every: [5, 9], stage1From: 0.5 }` (`stage1From` = fraction of stage 1 before holes start).

Rules (spec 11): a jump or duck starts only from `'run'`; a press during a move is ignored. Steering and firing work in every move. Holes scroll at `scrollSpeed` and spawn seeded, never overlapping another hole in the same lane and never leaving all three lanes covered at one z. When a hole spans Sarge's line in his lane and he is not jumping, he falls in once per hole (`sprung`), via `hurt(state, 'hole', events)` (the safe period applies as for any hit). A projectile reaching Sarge's line misses if it is `high` and he is ducking, or `low` and he is jumping. Kettle blasts and appliance contact ignore moves. If Space or the arrows already do something in `input.ts` or the shell, rule on it in the ledger (pause should stay reachable by its existing key).

- [ ] **Step 1: Failing tests.** `moves.test.ts`: "a jump lasts moves.jump and then lands"; "a jump pressed mid-duck is ignored"; "Sarge can steer while airborne"; "touching an appliance hurts while jumping". `holes.test.ts`: "a hole hurts a grounded Sarge in its lane once"; "jumping clears a hole"; "a hole in another lane does nothing"; "holes never cover all three lanes at once" (seeded long run); "no holes in the first half of stage 1". `projectiles.test.ts`: "ducking avoids popcorn"; "jumping does not avoid popcorn". `input.test.ts`: Up, W and Space jump; Down and S duck; repeats and modified keys are ignored; a short or sideways swipe is not a move.
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** Render: Sarge's jump arc (`jumpHeight * 4t(1−t)`), stretch on take-off, squash and a `dust` effect on landing, the shadow shrinking while airborne; duck squashes him (about 0.55 height, helmet leading). All posed with `onTwos`. Holes per theme: garden molehill or puddle, street pothole, junkyard crater, showroom open trapdoor, factory conveyor gap, each a dark recess with an ink rim, built in code. A drawn "fall" effect when Sarge falls in. Title screen lists the new controls.
- [ ] **Step 5:** `npm test`, `npm run build`; play-check jumping a hole, ducking popcorn, a fall. Commit `feat(appliance-defiance): jump, duck and holes`.

---

### Task 6: Weapons and abilities (spec step 5)

**Files:** Modify `sim/types.ts`, `sim/player.ts`, `sim/upgrades.ts`, `sim/game.ts`, `config.ts`, `input.ts`, `render/*`, `Hud.tsx`; create `sim/player.test.ts`.

**Interfaces (produces):**

```ts
// Input gains: dash: boolean
// Dart gains: weapon: WeaponKind; pierced: number[] (ids already hit, for the water stream)
// Player gains: dashCooldown: number; dashTime: number
// GameEvent gains: | { type: 'dashed'; lane: number } | { type: 'bombLanded'; lane: number; z: number }
export function dashFromKey(e: { key: string; repeat: boolean; shiftKey: boolean }, lastSteer: { key: string; at: number } | null, now: number): Steer   // input.ts: Shift+direction, or the same direction twice within 0.25s
```

`config.ts`: `weapons: { spread: { interval: 0.42 }, water: { interval: 0.12, damage: 0.4 }, bomb: { interval: 0.9, radius: 2.4, damage: 3 } }`, `dash: { time: 0.4, cooldown: 3 }`, magnet halves crate hits (`Math.ceil`).

Rules (spec 5.2): rapid fire scales every weapon's interval by `rapidFireFactor ** fireLevel`; double dart affects only darts. Spread: one band up each of Sarge's lane and the two neighbours (those that exist). Water: a dart that does not stop at its first target; it damages each enemy and crate in the lane once (`pierced`), at `water.damage`. Bomb: flies to the first target in the lane, then calls a blast-like area hit of `bomb.radius` that damages appliances and crates only (never Sarge) and sets off kettles. Shield: handled in `hurt` (Task 2). Magnet: crate hits needed halved, rounded up, applied when the crate is hit. Dash: moves one lane immediately with `safe = max(safe, dash.time)`, then `dashCooldown = dash.cooldown`; only when the dash ability is held. Darts in flight keep their weapon when the weapon is lost.

- [ ] **Step 1: Failing tests** in `player.test.ts`: one per weapon behaviour above; "rapid fire speeds up every weapon"; "double dart only affects darts"; "losing the weapon mid-volley leaves darts in flight alone and the next volley uses the weapon underneath"; "magnet halves crate hits, rounded up"; "dash moves a lane and grants safety, then waits for its recharge"; "dash does nothing without the ability". In `input.test.ts`: Shift+arrow dashes; a double tap within 0.25s dashes; a slow double tap steers twice.
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** Render: crate looks for the six new kinds (colour + block icon each); rubber bands (thin loops), water stream (a pale-blue beam of short segments with drawn droplet sparks at hits), bombs (round black block with a fuse, arcing, landing in a `blast`-style effect without the steam ring), shield bubble round Sarge (translucent faceted sphere with ink outline; a drawn "pop" effect when used), dash (a drawn speed-line smear behind Sarge). HUD shows the weapon icon and abilities, and the dash recharge.
- [ ] **Step 5:** `npm test`, `npm run build`; play-check each weapon and ability (temporarily make crates frequent; restore). Commit `feat(appliance-defiance): new weapons and abilities`.

---

### Task 7: Showroom and fridge, factory and blender, the endless loop (spec step 6)

**Files:** Modify `sim/enemies.ts`, `sim/projectiles.ts`, `sim/stages.ts`, `config.ts`, `render/*`; extend `sim/projectiles.test.ts`, `sim/stages.test.ts`.

`config.ts`: `enemies.fridge: { hp: 12, speed: 2.2, points: 60, stopAt: 20, shots: 2, between: 1.6 }`, `enemies.blender: { hp: 6, speed: 3.6, points: 50, stopAt: 16, shots: 1, between: 0 }`.

Rules: the fridge shoots `ice` like the microwave shoots popcorn, with its door opening as the tell. The blender's tell paints a warning stripe down its lane all the way to Sarge's line; its shot is a `spray` that covers the whole lane from the blender to the line for `spray.life` seconds and hurts Sarge if he is in that lane at any moment of it. From stage 6 the five themes repeat and `lapScale` applies.

- [ ] **Step 1: Failing tests:** "the fridge opens before it fires ice"; "jumping avoids ice, ducking does not"; "neither jumping nor ducking avoids the spray"; "the blender's spray covers the lane for its life"; "the spray misses a Sarge who left the lane during the tell"; "stage 6 uses the garden again with every kind and higher hp".
- [ ] **Step 2–3:** Run — FAIL; implement.
- [ ] **Step 4:** Render: `showroom` theme (pale tiled floor, display plinths with price-tag blocks, bright walls) and `factory` theme (conveyor-edge kerbs, yellow-and-black warning stripes, pipes, dark floor). `buildFridge` (tall, two doors, top door swings open for the tell, magnets as eyebrows) and `buildBlender` (jug on a motor base, blades that spin up, lid that rattles). Ice cube (faceted pale-blue block sliding). Spray (drawn smoothie splash effect along the lane) and the warning stripe on the road.
- [ ] **Step 5:** `npm test`, `npm run build`; play a long run past stage 5 (temporarily short stages), confirm the loop. Commit `feat(appliance-defiance): fridge, blender, showroom, factory and the endless loop`.

---

### Task 7b: Speed rises with every stage (spec section 12)

**Files:** Modify `sim/stages.ts`, `sim/enemies.ts`, `sim/game.ts` (wherever `scrollSpeed` and appliance speed are read), `config.ts`, `render/scene.ts` (stride rate); extend `sim/stages.test.ts`.

**Interfaces (produces):**

```ts
export function stageSpeed(stage: number): { road: number; enemies: number }   // multipliers; stage 1 → { road: 1, enemies: 1 }
// GameState exposes the current road speed (e.g. scroll: number) so the renderer and holes/crates read one value
```

`config.ts`: `speedRamp: { road: 0.06, roadMax: 1.6, enemies: 0.08 }`. Road multiplier `min(roadMax, 1 + road*(stage-1))`; enemy multiplier `1 + enemies*(stage-1)`. Remove the speed part of `lapScale` (keep its hp, numbers and fire-rate parts) so they don't stack.

- [ ] **Step 1: Failing tests:** "stage 1 runs at base speed"; "stage 3 road and appliances are faster than stage 2"; "the road stops at roadMax"; "appliance speed keeps rising past stage 10"; "lap scaling no longer changes appliance speed"; "tells stay at least minTell at stage 12".
- [ ] **Step 2–3:** Run — FAIL; implement. Crates, holes and scenery scroll at the current road speed; the speed change happens at the stage start (with the burst word), eased over about 2 seconds so nothing jumps.
- [ ] **Step 4:** Render: Sarge's stride rate scales with the road multiplier.
- [ ] **Step 5:** `npm test`, `npm run build`; play-check stages 1→3 with short stages (revert after). Commit `feat(appliance-defiance): speed rises with every stage`.

---

### Task 7c: Hand-drawn surfaces for the road and surroundings (owner's request, from `_scratch/texture ideas`)

Ideas only: nothing from the reference images is traced, sampled or copied (no logos, signatures, handles or product labels). Every texture is drawn in code on a canvas once, greyscale where possible so the theme colour blend still tints it, power-of-two size with mipmaps, anisotropy ≤ 4, shared and disposed in the theme disposer.

**Files:** Modify `render/themes.ts`, `render/parts.ts` (a `canvasTexture(size, draw)` helper), `render/scene.ts`; create `render/surfaces.ts` (one draw function per surface) and `render/surfaces.test.ts` (each draw function returns a power-of-two canvas, and is deterministic for a seed).

1. **Garden path:** rounded cobbles and stepping stones with a lighter top face and ink gaps; scrolls with the road (`map.offset.y` by distance).
2. **Street pavement and showroom floor:** running-bond flagstones with mottled patches and ink grout, replacing the per-slab joint boxes (fewer draw calls).
3. **Verge edge:** a torn grass strip (jagged edge via `alphaTest`, never alpha blending) with darker grass dashes, along the kerbs in the garden and street.
4. **Junkyard and factory ground:** painterly crack lines (wobbly hand-drawn strokes) over two-tone patches.
5. **Holes:** a jagged rim with short radiating cracks; factory and junkyard holes get a glowing orange seam (MeshBasic, no bloom).
6. **Bushes and hedges:** three tones (light, mid, dark lumps) instead of one.

- [ ] **Step 1:** Failing tests in `surfaces.test.ts`; Step 2–3: run, implement.
- [ ] **Step 4:** Play-check every theme in portrait and maximised: no shimmer while scrolling, the theme colour blend still works, frame rate unchanged. Reduced motion unaffected.
- [ ] **Step 5:** `npm test`, `npm run build`. Commit `feat(appliance-defiance): hand-drawn road and surroundings`.

---

### Task 8: Whole-branch review and fixes

- [ ] Dispatch a fresh reviewer over `git diff main...HEAD -- src` with this plan, the spec and the Review Focus list.
- [ ] Fix Critical and Important findings test-first; record deferred minors.
- [ ] `npm test`, `npm run build`, final play of a full run. Commit fixes.
