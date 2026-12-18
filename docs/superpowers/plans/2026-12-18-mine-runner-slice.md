# Mine Runner — First Browser Slice — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable slice of the tuxedo mine roguelite: tight movement and combat, a run through 8–12 shuffled rooms to a stuck lift, three creatures and an elite, loot and levelling, the starting cave with the Company Store, and the bleeped safety announcer.

**Architecture:** A pure, deterministic simulation at a fixed 60 steps a second (seeded, unit-tested first): tile collision, a hand-tuned platformer controller, combat, mobs, run assembly, meta progression. A three.js renderer in the house style seen side-on (`createRig`). A React shell for input (keyboard and gamepad), loop, HUD, screens and the announcer banner.

**Tech Stack:** React 19, TypeScript strict, Vite 7, three 0.187, CSS Modules, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-18-mine-runner-design.md` (approved), including section 6a.

## Global Constraints

- Our own world: nothing from Dungeon Crawler Carl (characters, names, places, story, particular inventions); not recognisable as that series.
- Humour limits (spec 6a): swears are always bleeped and never written out in code or text (write `{bleep}` in line text; the banner draws a censor bar); no slurs, no real companies or brands, no real-world tragedies, no self-harm jokes. Violence cartoonish.
- Public repo: no asset files, no web fonts or CDNs, nothing from `_scratch/`.
- Every enemy attack has a visible tell of at least 0.4s.
- Keys only while the OZ window is focused and without modifiers; the gamepad read only while focused.
- Reduced motion: no screen shake, gentler effects, nothing flashing faster than about 3 times a second.
- Saves in localStorage under `oz.mine.*` with a version number; errors swallowed; scrip and unlocks saved as they are earned.
- House-look helpers imported from `src/prototypes/appliance-defiance/render/` (`flatMaterial`, `addOutlines`, `shadedMaterials`, `disposeAll`, `canvasTexture`, `onTwos`, `effectFrame`); never call its `disposeShared`. Draw only when something changed is not required here (this is a desktop-first, always-moving game).
- No `Math.random`, `Date` or `performance` in `sim/`.
- Commits by path, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, GPG-signed (never bypassed), never pushed.

## Review Focus

1. **Rolling onto or off a thin platform, or into a ladder**: the roll never clips into solid tiles or drops through a thin platform unless down+jump was pressed. Pinned in Task 1.
2. **Inputs during hit pause**: a jump or attack pressed during the freeze is buffered and happens when it ends, not lost. Pinned in Task 2.
3. **Dying while a level-up choice or the store is open, or during a hit pause**: no soft-lock; death wins and the run ends cleanly. Pinned in Tasks 3 and 4.
4. **Closing the window mid-run**: scrip earned so far is already saved; reopening starts in the cave. Pinned in Task 4.
5. **A gamepad unplugged mid-run**: the game pauses instead of the hero running on with a stuck input. Pinned in Task 1.

---

## File structure

```
src/prototypes/manifest.ts              gains audience?: 'all' | 'older'
src/prototypes/mine-runner/
  index.ts                              id 'mine-runner', title 'Mine Runner', icon ⛏️, category 'Games', startMaximized, audience 'older'
  config.ts                             every number
  sim/types.ts, sim/level.ts            tiles, rooms parsed from text, collision
  sim/body.ts                           AABB vs tiles, one-way platforms, ladders
  sim/player.ts                         the controller: run, jump, coyote, buffer, roll, ladders, drop-through
  sim/combat.ts                         weapons, combos, hitboxes, damage, hit pause, flask
  sim/mobs.ts                           ant, mole, cricket, Foreman (elite)
  sim/run.ts                            room pieces → one level per run; loot; levelling; skills
  sim/meta.ts                           scrip, tokens, store, benefits, saves (pure parts)
  sim/announcer.ts, sim/achievements.ts line pools and achievement rules
  sim/game.ts                           createGame, step
  rooms/*.ts                            room pieces as text grids
  input.ts                              keyboard and gamepad mapping (pure)
  MineRunner.tsx, Hud.tsx, Banner.tsx, Store.tsx, LevelUp.tsx, screens, CSS modules
  render/rig.ts, render/hero.ts, render/creatures.ts, render/mine.ts, render/effects.ts
```

## Shared interfaces

```ts
export type Tile = 0 | 1 | 2 | 3            // empty, solid, thin platform (one-way), ladder
export interface Level { width: number; height: number; tiles: Uint8Array; spawn: { x: number; y: number }; lift: { x: number; y: number } }
export interface Body { x: number; y: number; w: number; h: number; vx: number; vy: number; onGround: boolean; onLadder: boolean }
export interface Input { left: boolean; right: boolean; up: boolean; down: boolean; jumpHeld: boolean; jump: boolean; attack: boolean; secondary: boolean; dodge: boolean; interact: boolean; flask: boolean }   // one-shot flags are true for one step
export function parseRoom(text: string): { tiles: Tile[][]; exits: Exit[] }   // '#' solid, '.' empty, '-' thin, 'H' ladder, edge letters mark exits
export function moveBody(body: Body, level: Level, dt: number, dropThrough: boolean): void
export function createGame(seed: number, meta: MetaSave): GameState
export function step(state: GameState, input: Input, events: GameEvent[]): void   // one 1/60s step
```

Units: 1 tile = 1 unit; y up. `config.ts` starting values (to tune by playing): hero 0.7 × 1.6; run 8 t/s, ground accel 80, air accel 45, ground decel 90; gravity 60, jump velocity 18 (~2.7 tiles), release while rising multiplies `vy` by 0.5, max fall 22; coyote 0.1s; jump buffer 0.12s; roll 0.35s at 12 t/s, invulnerable 0.3s, recharge 0.6s; ladder 5 t/s; hit pause 0.06s.

---

### Task 1: Movement (spec step 1)

**Files:** `manifest.ts` (+ test), `index.ts`, `config.ts`, `sim/types.ts`, `sim/level.ts`, `sim/body.ts`, `sim/player.ts`, `input.ts`, `rooms/test.ts` (three hand-made test rooms), `MineRunner.tsx`, `render/rig.ts` (plain toon blocks, side camera with look-ahead and vertical damping, fixed ~11 tiles tall, letterboxed below a minimum aspect).

- [ ] **Step 1: Failing tests.** `level.test.ts`: parses solids, thin platforms, ladders and exits. `body.test.ts`: lands on solid; stops at walls; a thin platform holds when falling onto it, lets you jump up through it, and drops you through only with `dropThrough`; never tunnels through a 1-tile wall at max speed. `player.test.ts`: reaches run speed; a held jump goes higher than a tapped one; coyote jump works 0.08s after leaving a ledge and not at 0.15s; a jump pressed 0.1s before landing fires on landing; the roll moves 12 t/s for 0.35s, is invulnerable for 0.3s and recharges; rolling onto a thin platform does not drop through (Review Focus 1); ladders climb and stop gravity. `input.test.ts`: keyboard map; gamepad standard-layout mapping with a deadzone; a disconnected pad reports `lost` (Review Focus 5). `manifest.test.ts`: `audience` is optional and accepts 'older'.
- [ ] **Step 2:** Run `npm test` (PowerShell) — FAIL. **Step 3:** Implement. **Step 4:** PASS; `npm run build`; play-check the test rooms with keyboard (and a pad if available): feel, camera, letterboxing, pause on blur and on pad loss.
- [ ] **Step 5:** Commit `feat(mine-runner): movement`.

### Task 2: Combat (spec step 2)

**Files:** `sim/combat.ts`, `sim/mobs.ts` (ant), `sim/game.ts`, `config.ts`, `Hud.tsx`, render updates; tests.

Weapons as tables of attacks: `{ windup, active, recovery, hitbox, damage, knockback }` per combo hit; a combo continues if attack is pressed during recovery. Health 100; flask heals 50 (one per run, more with benefits). Hit pause freezes the whole simulation for `hitPause` on any hit; inputs pressed during it are buffered (Review Focus 2). Ant: hp 30, patrols, notices within 8 tiles, rears up (tell 0.45s), lunges. One secondary to start: the thrown hard hat (returns).

- [ ] **Step 1: Failing tests:** combo timing and cancel windows; a hit deals damage and knockback once per swing; hit pause freezes and buffered inputs survive it; the roll's invulnerability dodges an ant bite; the ant always tells at least 0.4s; the flask heals and is used up; the hard hat flies out and returns.
- [ ] **Step 2–3:** Run — FAIL; implement. **Step 4:** `npm test`, `npm run build`; play-check fighting ants in the test rooms. **Step 5:** Commit `feat(mine-runner): combat and the ant`.

### Task 3: The run (spec step 3)

**Files:** `sim/run.ts`, `rooms/*.ts` (at least 12 room pieces: shafts, galleries, rail tunnels, collapsed chambers, ladders; a start piece at the cave mouth and an end piece with the lift), `sim/mobs.ts` (mole, cricket, Foreman), `config.ts`, `LevelUp.tsx`, render updates; tests.

Assembly (spec 6a): pieces joined by matching exits into one continuous level: a main route of 8–12 pieces from the start piece to the lift piece, plus 1–2 side branches ending in loot or the Foreman; seeded. Mole: hp 90, burrows, a moving dirt mound and rumble (tell 0.6s), erupts. Cricket: hp 25, crouches (tell 0.45s), leaps. Foreman: a mole ×2.5 hp in a hard hat, plus a ground-pound shockwave both ways (tell 0.6s); drops Safety Bonus tokens. Loot: weapons and secondaries (dynamite hurts you too; safety whistle stuns) with small modifiers; experience from kills; each level offers 3 skills from a table of at least 10. Dying while the level-up choice is open ends the run cleanly (Review Focus 3).

- [ ] **Step 1: Failing tests:** every room piece's exits are reachable from each other by a jump-feasible path (a reachability search over standing cells with the configured jump height and gap); a run's lift is reachable from the spawn; same seed, same run; side branches never block the main route; mole and cricket tells ≥ 0.4s; the Foreman drops tokens; dynamite hurts the hero; level-up offers 3 different skills; death during a level-up choice ends the run.
- [ ] **Step 2–3:** Run — FAIL; implement. **Step 4:** `npm test`, `npm run build`; play a full run to the lift. **Step 5:** Commit `feat(mine-runner): the run — rooms, creatures, loot and levelling`.

### Task 4: The loop (spec step 4)

**Files:** `sim/meta.ts`, `sim/game.ts`, `Store.tsx`, screens, render updates; tests.

The starting cave (hub room): wake-up, the workbench with the random starting weapon (two to choose from with the benefit), the Company Store vending machine, the achievements noticeboard, the tunnel mouth. Death and closing the window return you here (spec 6a); scrip and tokens are saved the moment they are earned. Store: scrip unlocks weapons, secondaries and skills into the pools; tokens buy capped benefits (flask to 3, health 3 ranks, starting-weapon choice). Saves versioned under `oz.mine.save`.

- [ ] **Step 1: Failing tests:** scrip is saved when earned, not at the run's end (Review Focus 4); unlocks enter the random pools; benefits stop at their caps; a save from an older version loads with defaults; blocked storage keeps the game running; dying with the store open is impossible (the store is only in the cave) and dying mid-purchase cannot double-spend.
- [ ] **Step 2–3:** Run — FAIL; implement. **Step 4:** `npm test`, `npm run build`; play-check: die, spend, start again, see an unlock appear. **Step 5:** Commit `feat(mine-runner): the cave, the Company Store and what you keep`.

### Task 5: The voice (spec step 5)

**Files:** `sim/announcer.ts`, `sim/achievements.ts`, `Banner.tsx`; tests.

Line pools per event (wake, return, pickup per item kind, kill, near-death, death, level-up, achievement, tuxedo, lift); a line is picked by the seed, never the same line twice in a row, at most one banner every few seconds unless it is an achievement. `{bleep}` in text is drawn as a censor bar with a short static flicker (steady under reduced motion). About 15 achievements as rules over run stats (for example "Die within 10 seconds of waking", "Kill an ant with a thrown hard hat", "Get hit by your own dynamite"), some paying tokens; shown on the cave noticeboard. All copy drafted to spec 6a's limits; never explains the waking.

- [ ] **Step 1: Failing tests:** pools cover every event; no immediate repeats; the rate limit holds; `{bleep}` splits into censor segments; no line contains anything outside the limits (a test over all pools that rejects a small list of banned patterns and any raw swear the writer might slip in); each achievement fires once and pays once.
- [ ] **Step 2–3:** Run — FAIL; implement. **Step 4:** `npm test`, `npm run build`; play-check the banner and a few achievements. **Step 5:** Commit `feat(mine-runner): the safety announcement system`.

### Task 6: The look (spec step 6)

**Files:** `render/hero.ts`, `render/creatures.ts`, `render/mine.ts`, `render/effects.ts`, `render/rig.ts`.

The tuxedo hero (bow tie, spotless always), posed on twos for attacks and hits; the ant, mole (and its dirt mound), cricket and Foreman (hard hat) in the house style; the mine (timber supports, rails, ore seams, hanging lanterns, loudspeakers on posts, a darker parallax layer); comic effects (impact stars, burst words, speed lines on the roll, dust on landing); light screen shake (off under reduced motion). Shared geometries and materials, instancing for repeated set pieces, everything disposed on close.

- [ ] **Step 1:** Failing tests for any pure helpers you extract (camera framing, letterboxing).
- [ ] **Step 2–3:** Implement. **Step 4:** `npm test`, `npm run build`; play-check a full run maximised and in a smaller window, screenshots judged honestly (readable, funny, not busy); reduced motion. **Step 5:** Commit `feat(mine-runner): the look`.

### Task 7: Review and fixes

- [ ] Dispatch a fresh reviewer over the `src/prototypes/mine-runner/` diff (and the manifest change) with this plan, the spec and the Review Focus list; also the humour limits across all copy.
- [ ] Fix Critical and Important findings test-first; record deferred minors.
- [ ] `npm test`, `npm run build`, a final full run to the lift with keyboard. Commit fixes.
