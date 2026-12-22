# Gates and Fences Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Gates and Fences "coming soon" placeholder with a playable turn-based fencing game for young children: a computer at three levels and two-player pass-and-play, on phone, iPad and desktop OZ.

**Architecture:** Two parts. A pure TypeScript `core/` holds the rules, animals, match and undo, computer players, tap geometry and saving; it has no React and all of its tests run in node. A React + SVG view draws the paddock, farmers and animals with Framer Motion and OZ motion tokens. A single shell component, `GatesAndFences.tsx`, owns the screens, the computer's timing, pausing and saving.

**Tech Stack:** React 19, strict TypeScript, Framer Motion 12, CSS Modules, Vitest 5 (node environment; components are tested with `renderToStaticMarkup`, as in `src/prototypes/arrow-word/ClueBar.test.tsx`). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-gates-and-fences-design.md` (approved 22 Dec 2026). Read it before starting any task.

## Global Constraints

- Everything lives in `src/prototypes/gates-and-fences/`. The manifest keeps id `gates-and-fences`, title `Gates and Fences` and icon `🐑`. Its description becomes `Fence off pens and win the most animals.`
- **Interface colours are theme tokens only:** `--color-surface` (paddock), `--color-text` and `--color-muted` (fences, posts), and OZ controls for buttons.
- **Farmer and animal colours are drawing colours,** defined once in `config.ts` and nowhere else.
- **Timings come from `useMotion()`** (`t.fast`, `t.base`, `t.move`, `t.spring.*`, `t.seconds(ms)`) or from named constants in `config.ts`. Never inline numbers in components.
- **Reduced motion** (`reduced` from `useMotion()`):
  - The farmer appears at the gap instead of walking.
  - Fences and claimed pens fade in.
  - No hops, no bobbing, no floating "+N".
  - Scores change without rolling.
- **Nothing animates while hidden:** nothing runs while the window is hidden (`useWindowFrame().visible`) or the page is hidden. The computer never moves while paused or hidden.
- **Tap area:** at least 44 × 44 px per gap. The cell size must be at least `MIN_CELL_PX` = 56 px.
- **Computer delay:** 700 ms before each of its fences.
- **The input lock** after a build is at most 600 ms. Taps during the lock are ignored, not queued.
- **Copy, exactly:**
  - `Play the computer`, `Two players`, `Small`, `Medium`, `Large`, `Carry on`
  - `Save your gate for the end!`, `Needs a bigger screen`
  - `Lamb`, `Sheepdog`, `Fox`
  - `{name} wins!`, `It's a tie! Both farms win.`, `{name}'s turn`
  - `Play again`, `Menu`, `Gate`, `Undo`
- **Farmers:** `Pip` (player 0) and `Moss` (player 1).
- **Public repo:** no image, model or audio files; nothing from `_scratch/`; nothing that looks like an existing game or brand.
- **Where to work:** the main checkout is shared with another session. Build on a branch in a separate worktree made from `origin/main`. Commit each task by path.

## Review Focus

1. **Paused or hidden during the computer's turn:** the computer's pending fence is cancelled. It resumes with a fresh 700 ms delay when play resumes. (Task 10)
2. **The game saved mid-way through the computer's turn, then reopened with Carry on:** the computer carries on its turn. It is not skipped, and it does not stall. (Tasks 5, 10)
3. **Undo after a long child turn** (closed pens, then a gate, then more fences): the scores, owners, all of those fences and the gate come back exactly. (Task 5)
4. **The window shrinks mid-game so a Large board no longer meets `MIN_CELL_PX`:** the game keeps going at the smaller size. Only the title screen greys Large out. (Tasks 6, 9)
5. **A finger lands near a post, where several gaps' tap areas meet:** the nearest gap wins, and sliding onto a different gap cancels. (Task 6)

---

### Task 1: Board, rules and config

**Files:**
- Create: `src/prototypes/gates-and-fences/config.ts`
- Create: `src/prototypes/gates-and-fences/core/board.ts`
- Test: `src/prototypes/gates-and-fences/core/board.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // config.ts
  export type Size = 'small' | 'medium' | 'large'
  export const PENS: Record<Size, number> = { small: 3, medium: 4, large: 5 } // pens per side
  export type AnimalKind = 'sheep' | 'cow' | 'goose'
  export const ANIMAL_POINTS: Record<AnimalKind, number> = { sheep: 1, cow: 2, goose: 3 }
  export const ANIMAL_MIX: Record<Size, { goose: [number, number]; cow: [number, number] }> =
    { small: { goose: [1, 1], cow: [3, 3] }, medium: { goose: [1, 2], cow: [5, 5] }, large: { goose: [2, 3], cow: [7, 8] } }
  export const MIN_CELL_PX = 56
  export const COMPUTER_DELAY_MS = 700
  export const INPUT_LOCK_MAX_MS = 600
  export const WALK_MS = { min: 300, perStep: 30, max: 450 }
  export const FARMER_COLOURS = { tomato: '#E5533D', teal: '#1E9E8F', sunflower: '#E8A800', violet: '#7B5CD6' } // starting values; contrast-checked in Task 7
  export type FarmerColour = keyof typeof FARMER_COLOURS
  export const ANIMAL_COLOURS = { /* wool, cowBody, cowPatch, gooseGold, outline */ }
  export const LAMB_TAKE_CHANCE = 0.5

  // core/board.ts
  export type Player = 0 | 1
  export interface Gap { dir: 'h' | 'v'; r: number; c: number } // h: r 0..n, c 0..n-1; v: r 0..n-1, c 0..n
  export type GapKey = string // `${dir}${r},${c}`
  export const gapKey: (g: Gap) => GapKey
  export interface Fence { by: Player; gate: boolean }
  export interface Game {
    n: number
    animals: AnimalKind[]            // index r * n + c
    fences: Record<GapKey, Fence>
    owners: (Player | null)[]        // per pen
    scores: [number, number]
    turn: Player
    gates: [boolean, boolean]        // true = still has its gate
  }
  export function emptyGame(n: number, animals: AnimalKind[], starter: Player): Game
  export function allGaps(n: number): Gap[]
  export function openGaps(g: Game): Gap[]
  export function sides(g: Game, pen: number): number
  export function pensOf(n: number, gap: Gap): number[]           // 1 or 2 pens
  export function build(g: Game, gap: Gap, gate: boolean): { game: Game; closed: number[] }
  export function isOver(g: Game): boolean
  export function winner(g: Game): Player | 'tie'
  export function fromFences(n: number, keys: GapKey[], animals?: AnimalKind[], turn?: Player): Game // test helper, exported
  ```
- `build` returns a new `Game` and never mutates its input. It throws `Error('gap taken')` or `Error('no gate')`.

- [ ] **Step 1: Write the failing tests** in `board.test.ts`:
  - `allGaps(4).length === 40` and `allGaps(3).length === 24`
  - `pensOf(4, {dir:'h', r:0, c:2})` is `[2]`; `pensOf(4, {dir:'v', r:1, c:2})` is `[5, 6]`
  - building a fence that closes nothing passes the turn: `turn` goes 0 → 1
  - closing one pen: `owners[pen] === 0`, the score adds that animal's points, and `turn` stays 0
  - one fence closing two pens claims both and adds both values
  - a gate that closes nothing keeps the turn, sets `gates[0] = false`, and the fence has `gate: true`
  - a gate that closes a pen claims it and keeps the turn
  - `build` on a taken gap throws `gap taken`; a gate with `gates[p] === false` throws `no gate`
  - after all 40 gaps on a 4×4: `isOver` is true, and the scores sum to the total animal points
  - `winner` returns `'tie'` on equal scores
  - `build` leaves the input game unchanged (deep-equal to a clone taken before)
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/board.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `config.ts` and `core/board.ts` with the interfaces above.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): board and rules`.

### Task 2: Seeded animal placement

**Files:**
- Create: `src/prototypes/gates-and-fences/core/rng.ts`
- Create: `src/prototypes/gates-and-fences/core/animals.ts`
- Test: `src/prototypes/gates-and-fences/core/animals.test.ts`

**Interfaces:**
- Consumes: `Size`, `PENS`, `ANIMAL_MIX`, `AnimalKind` (Task 1).
- Produces:
  - `export type Rng = () => number` (0 ≤ x < 1)
  - `export function makeRng(seed: number): Rng` (mulberry32)
  - `export function placeAnimals(size: Size, rng: Rng): AnimalKind[]`

- [ ] **Step 1: Write the failing tests.** Run 200 seeds for each size and assert:
  - the length is `PENS[size] ** 2`
  - the goose and cow counts are within `ANIMAL_MIX[size]`
  - the rest are sheep
  - the same seed gives the same result
  - **spread:** no two geese share a pen or are side-by-side neighbours. On Large, no 2×2 block of pens holds more than one goose.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/animals.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Pick the goose and cow counts uniformly within their ranges.
  - Place the geese one by one on a random pen that obeys the spread rule. Retry the whole placement (bounded at 50 attempts) if one gets stuck.
  - Then shuffle the cows and sheep into the remaining pens.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): seeded animal placement`.

### Task 3: Lamb and Sheepdog

**Files:**
- Create: `src/prototypes/gates-and-fences/core/computer.ts`
- Create: `src/prototypes/gates-and-fences/core/analysis.ts`
- Test: `src/prototypes/gates-and-fences/core/computer.test.ts`

**Interfaces:**
- Consumes: Task 1 board API, `Rng` (Task 2), `LAMB_TAKE_CHANCE`.
- Produces:
  - `export type Level = 'lamb' | 'sheepdog' | 'fox'`
  - `export interface Move { gap: Gap; gate: boolean }`
  - `export function chooseMove(g: Game, level: Level, rng: Rng): Move` (one fence; the shell calls it again while it is still the computer's turn). The `'fox'` case calls `foxMove` from Task 4. Until Task 4 lands, it falls back to the Sheepdog logic.
  - In `analysis.ts`:
    - `closingGaps(g)`: gaps that close at least one pen
    - `safeGaps(g)`: gaps that bring no pen to 3 sides
    - `giveaway(g, gap): number`: the points the other player could take straight after this fence, following the chain of forced captures

- [ ] **Step 1: Write the failing tests.** Build every board with `fromFences`.
  - **Lamb:**
    - over 400 rng draws on a board with one closable pen, it takes it 35–65% of the time
    - when no closable pen exists and a safe gap exists, it never builds a gap that gives a goose pen its third side
    - it never returns `gate: true`
  - **Sheepdog:**
    - it always closes a closable pen, choosing the highest-value one
    - with safe gaps available, it never builds a third side
    - with no safe gaps and its gate unused, it returns `gate: true` on the gap that opens the highest-value chain
    - with no safe gaps and no gate, it picks the gap with the lowest `giveaway`
  - **`giveaway`** on a hand-built chain of three pens (sheep, cow, goose) returns 6
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/computer.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `analysis.ts`, then `chooseMove`. Ties break with `rng`.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): Lamb and Sheepdog`.

### Task 4: Fox

**Files:**
- Create: `src/prototypes/gates-and-fences/core/fox.ts`
- Modify: `src/prototypes/gates-and-fences/core/computer.ts` (route `'fox'`)
- Test: `src/prototypes/gates-and-fences/core/fox.test.ts`

**Interfaces:**
- Consumes: Task 1 board API and Task 3 `analysis.ts`.
- Produces:
  - `export function foxMove(g: Game, rng: Rng): Move`
  - `export interface Component { pens: number[]; loop: boolean; values: number[] }`, with values in taking order
  - `export function components(g: Game): Component[]`, valid when `safeGaps(g)` is empty
  - `export function solveEndgame(comps: Component[], gates: [boolean, boolean], toMove: Player, me: Player): number` (best final point margin for `me` from here)

**Behaviour:**
- **While safe gaps exist:** play like Sheepdog, but never spend the gate.
- **When a pen can be closed:**
  - If safe gaps remain, close it.
  - If none remain, decide with `solveEndgame` whether to take the whole chain or double-deal, that is leave the last 2 pens (4 in a loop) so the other player has to open the next one.
- **When no safe gaps remain and nothing can be closed:** choose, using `solveEndgame`, which component to open and whether to open it with the gate.

**The algorithm `solveEndgame`** (the tests do not determine it):

```
state = (sorted multiset of components as (len, loop, totalValue, keepBackValue), gates, toMove)
memoised minimax on the margin for `me`.
Mover opens component C (it must; no safe moves exist):
  - option A (plain fence): the other player P' chooses:
      take all of C, then P' must move again in the remaining state, or
      double-deal: P' takes C minus keepBack, the mover gets keepBack pens' value and must move again
      (double-dealing is only possible when C.len >= 2 for a chain, >= 4 for a loop)
  - option B (mover has its gate): the mover opens C with the gate and takes it all,
      then chooses again on the rest (any capture keeps the turn).
Opponent's unused gate is part of the state, so Fox never relies on double-dealing
the child can undo with a gate.
keepBackValue = the value of the 2 (or 4) pens the taker leaves; the taker eats from the end that
leaves the cheaper ones.
```

The search must return within 50 ms for any 5×5 position. The memo key is the canonical sorted tuple of components, the gates and the mover.

- [ ] **Step 1: Write the failing tests** with hand-built boards:
  - **`components`:**
    - a 4×4 position of two chains (lengths 3 and 5) returns two chains of those lengths
    - a 2×2 ring returns one loop of 4
  - **No gates:** in the textbook position with two long chains and Fox to receive the first, Fox takes all but 2 of the first chain and wins the second.
  - **The child holds a gate:** in the same position, Fox does not double-deal when the child's gate would let them take the leftover pens and keep control. The assertion is the move compared with the no-gate case.
  - **Fox holds its gate:** in a position where every opening loses, Fox opens the most valuable chain with its gate and takes it all.
  - **Speed:** `solveEndgame` on the largest component set from 20 random 5×5 endgames finishes in under 50 ms each (`performance.now()`).
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/fox.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `fox.ts` and route the `'fox'` case in `chooseMove`.
- [ ] **Step 4: Run** `npx vitest run src/prototypes/gates-and-fences/core`. Expected: all PASS, including Task 3's tests.
- [ ] **Step 5: Commit** `feat(gates-and-fences): Fox endgame`.

### Task 5: Match, turns and undo

**Files:**
- Create: `src/prototypes/gates-and-fences/core/match.ts`
- Test: `src/prototypes/gates-and-fences/core/match.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  ```ts
  export type Mode = { kind: 'computer'; level: Level } | { kind: 'two' }
  export interface Match {
    mode: Mode
    size: Size
    seed: number
    colours: [FarmerColour, FarmerColour]
    game: Game
    gateArmed: boolean
    turnStarts: Game[]   // snapshot at the start of each of the human's turns (computer mode only)
    lastClosed: number[] // pens closed by the last build, for the hop / "+N"
  }
  export function newMatch(o: { mode: Mode; size: Size; seed: number; colours: [FarmerColour, FarmerColour]; starter: Player }): Match
  export type MatchAction = { type: 'build'; gap: Gap } | { type: 'toggleGate' } | { type: 'undo' } | { type: 'computer'; move: Move }
  export function reduce(m: Match, a: MatchAction): Match
  export function isComputerTurn(m: Match): boolean   // computer mode and game.turn === 1 and not over
  export function canUndo(m: Match): boolean
  export function nextStarter(prev: Player): Player   // Two players alternates
  ```
- In computer mode the child is always player 0 and always starts.
- `build` uses `gateArmed` as the gate flag and then disarms.
- `toggleGate` is ignored when the player has no gate or it is the computer's turn.
- Illegal actions return `m` unchanged; they never throw.

- [ ] **Step 1: Write the failing tests:**
  - **Long child turn:**
    - the child closes 2 pens, then arms the gate and builds, then builds a plain fence that passes the turn, and then the computer moves twice
    - `undo` restores exactly the `game` from before the child's first fence: fences, owners, scores and `gates[0] === true`
    - `canUndo` is false at the very first turn
  - **Undo in two-player mode** is a no-op.
  - **Taps ignored:** `build` during `isComputerTurn` returns the same object.
  - **Gate button:** `toggleGate` twice leaves `gateArmed` false and `gates[0]` true.
  - **Who starts:** `nextStarter(0) === 1`; in computer mode `newMatch(...).game.turn === 0` whatever `starter` is.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/match.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Push a `turnStarts` snapshot whenever the turn becomes player 0's in computer mode, including at the start.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): match, turns and undo`.

### Task 6: Geometry and the press rule

**Files:**
- Create: `src/prototypes/gates-and-fences/core/geometry.ts`
- Create: `src/prototypes/gates-and-fences/core/press.ts`
- Test: `src/prototypes/gates-and-fences/core/geometry.test.ts`
- Test: `src/prototypes/gates-and-fences/core/press.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // geometry.ts
  export interface Layout { cell: number; x0: number; y0: number } // px, board top-left post at (x0, y0)
  export function layoutFor(n: number, w: number, h: number, pad: number): Layout
  export function fits(n: number, w: number, h: number, pad: number): boolean   // layout cell >= MIN_CELL_PX
  export function nearestGap(n: number, l: Layout, x: number, y: number): Gap | null // null when farther than cell/2 from every gap midpoint
  export function gapMid(l: Layout, gap: Gap): { x: number; y: number }
  export function walkMs(fromPost: { r: number; c: number }, to: Gap): number // clamp(min + perStep * manhattan steps, min, max)
  export function nearestPost(to: Gap): { r: number; c: number }               // where the farmer stands after building
  // press.ts
  export type Press = { state: 'idle' } | { state: 'down'; gap: Gap } | { state: 'cancelled' }
  export function pressDown(gap: Gap | null): Press
  export function pressMove(p: Press, gap: Gap | null): Press   // a different gap (or null) → cancelled
  export function pressUp(p: Press, gap: Gap | null): Gap | null // the gap to build, or null
  ```

- [ ] **Step 1: Write the failing tests:**
  - **Fit:** `fits(5, 360, 520, 16)` is true; `fits(5, 300, 300, 16)` is false.
  - **Nearest gap:** a point 3 px from a post, slightly toward the right-hand gap, returns that gap, not the one below.
  - **Away from the board:** a point beyond `cell/2` from the board returns null.
  - **Walk time:** `walkMs` returns 300 for 0 steps and 450 for 10 steps.
  - **Press:**
    - down, move to the same gap, then up builds that gap
    - down, move to another gap, then back, then up returns null (once cancelled, it stays cancelled until the next down)
    - down on null, then up returns null
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/geometry.test.ts src/prototypes/gates-and-fences/core/press.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): tap geometry and press rule`.

### Task 7: Paddock, farmers and animals (view)

**Files:**
- Create: `src/prototypes/gates-and-fences/view/Paddock.tsx` (SVG board: pens with tint and pattern, posts, fences, gates, ghost fence, keyboard highlight)
- Create: `src/prototypes/gates-and-fences/view/Farmer.tsx`
- Create: `src/prototypes/gates-and-fences/view/Animal.tsx`
- Create: `src/prototypes/gates-and-fences/gates.module.css`
- Test: `src/prototypes/gates-and-fences/view/Paddock.test.tsx`

**Interfaces:**
- Consumes: `Game`, `Gap`, `Layout`, `FARMER_COLOURS`, `ANIMAL_COLOURS`.
- Produces:
  - `export function Paddock(p: { game: Game; layout: Layout; colours: [FarmerColour, FarmerColour]; ghost: Gap | null; ghostBy: Player; focus: Gap | null; lastClosed: number[]; reduced: boolean; animate: boolean }): JSX.Element`
  - `export function Farmer(p: { colour: FarmerColour; at: { x: number; y: number }; walkMs: number; hammer: number; wave: number; reduced: boolean }): JSX.Element` (`hammer` and `wave` are counters: a change plays the action once)
  - `export function Animal(p: { kind: AnimalKind; x: number; y: number; size: number; hop: boolean; idle: boolean; reduced: boolean }): JSX.Element`

**Look:**
- The drawings use rounded clay shapes with a 2 px outline in `ANIMAL_COLOURS.outline`. They must read clearly at a 56 px cell.
- **Claimed pens** get a 25% tint of the owner's colour, plus a pattern: `<pattern id="gf-dots">` for player 0 and `<pattern id="gf-stripes">` for player 1.
- **The gate** is drawn as a fence with a latch, in the builder's colour.
- **Idle bob** uses CSS keyframes. It is paused when `animate` is false.
- **Hop and pop** use Framer Motion with `t.spring.bouncy` and `t.fast`.
- **Closed pens:** each pen in `lastClosed` hops its animal and floats a `+{points}` that rises and fades. Both are skipped when `reduced`.

- [ ] **Step 1: Write the failing tests** with `renderToStaticMarkup`:
  - a game with one pen owned by each player renders `url(#gf-dots)` and `url(#gf-stripes)` once each
  - a gate fence renders an element with `data-gate="true"`
  - with `reduced`, no element carries the bob class
  - every gap has an `aria-label` like `Fence between posts 1,2 and 1,3`
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/view`. Expected: FAIL.
- [ ] **Step 3: Implement.** Then check the four `FARMER_COLOURS` against `--color-surface` in all seven themes: the outline and tint must be distinguishable, and the outline must have at least 3:1 contrast against the surface colour. Adjust the values in `config.ts` and note the final values in the commit message.
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): paddock, farmers and animals`.

### Task 8: Scoreboard, turn banner and action bar (view)

**Files:**
- Create: `src/prototypes/gates-and-fences/view/Scoreboard.tsx`
- Create: `src/prototypes/gates-and-fences/view/ActionBar.tsx`
- Test: `src/prototypes/gates-and-fences/view/Scoreboard.test.tsx`

**Interfaces:**
- Produces:
  - `Scoreboard({ names: [string, string]; colours; scores: [number, number]; turn: Player; banner: boolean; reduced })`: the active side glows. A `role="status"` region announces `{name}'s turn` and score changes. The banner shows for 1 s on a turn change in two-player mode.
  - `ActionBar({ gateLeft: boolean; gateArmed: boolean; canUndo: boolean; showUndo: boolean; onGate; onUndo })`: buttons `Gate` (with `aria-pressed`) and `Undo`.
  - Score digits roll (Motion Lab 6.2 style) unless `reduced`.

- [ ] **Step 1: Write the failing tests:**
  - the markup contains `Moss's turn` when `turn === 1`
  - the Gate button is `disabled` when `gateLeft` is false
  - Undo is absent when `showUndo` is false
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/view/Scoreboard.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): scoreboard and action bar`.

### Task 9: Saving and the title and end screens

**Files:**
- Create: `src/prototypes/gates-and-fences/core/save.ts`
- Create: `src/prototypes/gates-and-fences/view/Title.tsx`
- Create: `src/prototypes/gates-and-fences/view/End.tsx`
- Test: `src/prototypes/gates-and-fences/core/save.test.ts`
- Test: `src/prototypes/gates-and-fences/view/Title.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export const GAME_KEY = 'oz.gates-and-fences.game'
  export const RECORD_KEY = 'oz.gates-and-fences.record'
  export type Record3 = { won: number; lost: number; tied: number }
  export function saveMatch(m: Match, s?: Pick<Storage, 'setItem'>): void        // { v: 1, match }
  export function loadMatch(s?: Pick<Storage, 'getItem'>): Match | null           // null on junk / wrong v / blocked storage
  export function clearMatch(s?: Pick<Storage, 'removeItem'>): void
  export function loadRecord(s?): Record<Level, Record3>
  export function addResult(level: Level, r: 'won' | 'lost' | 'tied', s?): Record<Level, Record3>
  ```
- **Title** props:
  - `{ resumable: boolean; largeFits: boolean; record; onStart(o: { mode; size; colours }); onResume() }`
  - **Steps:** first pick the mode, then the level (computer only), then the colours, then the size and Play.
  - The child picks a colour. In two-player mode, player 2 picks from the remaining three. In computer mode, the computer gets the next free colour in the `FARMER_COLOURS` order.
  - **Record line:** `Beaten {n} times` (`Beaten once` for 1) under each level, if it has any wins.
  - The gate hint `Save your gate for the end!` is shown.
- **End** props: `{ names; colours; scores; result: Player | 'tie'; onAgain(); onMenu() }`. The scores count up, then the winner line.
- **Storage** failures are swallowed, the same pattern as `src/prototypes/snakesnake/best.ts`.

- [ ] **Step 1: Write the failing tests:**
  - **Save and load:** a save/load round-trip of a mid-game match (including `turnStarts`, with the computer to move) is deep-equal.
  - **Bad saves:** `loadMatch` returns null for `'{"v":2}'`, for `'nope'`, and when `getItem` throws.
  - **Record:** `addResult('fox','won')` twice gives `fox.won === 2`.
  - **Title:** with `largeFits` false, it renders `Needs a bigger screen` and Large is `disabled`; with `resumable` true, `Carry on` appears.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/core/save.test.ts src/prototypes/gates-and-fences/view/Title.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the same command.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(gates-and-fences): saving, title and end screens`.

### Task 10: The game shell, wired into OZ

**Files:**
- Modify: `src/prototypes/gates-and-fences/GatesAndFences.tsx` (replace `ComingSoon`)
- Modify: `src/prototypes/gates-and-fences/index.ts` (description; `defaultWidth: 420`, `defaultHeight: 640`)
- Create: `src/prototypes/gates-and-fences/shell.ts` (pure helpers the component uses)
- Test: `src/prototypes/gates-and-fences/shell.test.ts`

**Interfaces:**
- Consumes: everything above, plus:
  - `useWindowFrame` (`src/os/WindowManager/WindowContext`)
  - `usePauseRequest` (`src/os/WindowManager/usePauseRequest`)
  - `useMotion` (`src/motion`)
- Produces, in `shell.ts`:
  - `export function computerMayMove(o: { computerTurn: boolean; paused: boolean; visible: boolean; pageHidden: boolean; locked: boolean }): boolean`
  - `export function lockMs(walk: number, reduced: boolean): number`: `min(walk + popMs, INPUT_LOCK_MAX_MS)`, or a single fade when `reduced`
  - `export function resultFor(m: Match): 'won' | 'lost' | 'tied' | null`: from the child's side, computer mode only

**Behaviour:**
- **Screens:** `title | playing | paused | end`.
- **Pointer events on the SVG:**
  - Pointer events feed the press rule (Task 6) through `nearestGap`. Use `setPointerCapture`, so that sliding off the board still cancels.
  - Hover shows the ghost on desktop (`pointerType === 'mouse'`).
- **Keyboard:**
  - The arrow keys move `focus` between gaps.
  - Enter or Space builds.
  - `G` toggles the gate.
  - `U` undoes.
  - The board root takes focus when the window is focused and the screen is `playing`.
- **Farmers:** only the active player's farmer walks. The other farmer stands just outside the board, on its own side (player 0 bottom-left, player 1 top-right). At the start of each turn, the active farmer waves once.
- **After every build:**
  - The farmer walks there (`walkMs`), hammers and waves.
  - Input is locked for `lockMs`.
  - `saveMatch` runs.
  - On `isOver`: `clearMatch`, then `addResult` in computer mode, then the `end` screen.
- **The computer's turn:**
  - When `computerMayMove`, set a single `setTimeout(COMPUTER_DELAY_MS)` that dispatches `{type:'computer', move: chooseMove(...)}`.
  - Clear it whenever any input to `computerMayMove` changes. This covers Review Focus 1 and 2: Carry on into a computer turn simply starts the timer.
- **Pausing:**
  - `usePauseRequest` → `paused`.
  - Idle animation runs only when `frame.visible && !pageHidden && screen === 'playing'`.
- **Layout:**
  - `layoutFor` is recomputed from the window frame size.
  - A Large game keeps going even if `fits` turns false (Review Focus 4). `largeFits` is only passed to Title.
- **Who starts:** in two-player mode, the starter alternates through `nextStarter` across **Play again**.

- [ ] **Step 1: Write the failing tests** in `shell.test.ts`:
  - **`computerMayMove`:** true only when `computerTurn` is true and all four blockers (`paused`, `visible` false, `pageHidden`, `locked`) are clear; each blocker alone makes it false
  - **`lockMs`:** `lockMs(450, false) <= 600`
  - **`resultFor`:** a finished computer match where player 0 has more points returns `'won'`; a two-player match returns null
- [ ] **Step 2: Run** `npx vitest run src/prototypes/gates-and-fences/shell.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `shell.ts`, then `GatesAndFences.tsx` and the manifest change.
- [ ] **Step 4: Run all checks:** `npx tsc -b`, `npx vitest run`, `npx vite build`. Expected: no type errors, all tests pass, and the build succeeds.
- [ ] **Step 5: Verify in the browser** (`npm run dev`). Checks:
  - a full Medium game against Lamb, and one against Fox
  - two-player mode, including the turn banner and alternating starters
  - Undo after a turn that closed pens and used the gate
  - Pause from the tablet nav bar during the computer's turn, then resume
  - close and reopen the window mid-game, then Carry on
  - Reduce motion on
  - the Ember Clay and Midnight Neon themes, light and dark
  - shrink the window during a Large game
  - phone width, about 360 px, in the browser's device toolbar
  - no console errors
- [ ] **Step 6: Commit** `feat(gates-and-fences): playable game`.
