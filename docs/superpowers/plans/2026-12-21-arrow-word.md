# Arrow Word Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An arrow-word puzzle game on OZ's Games shelf with endless seeded puzzles, drawn picture clues, hints, timer, streaks and racing by code.

**Architecture:** A pure, seeded TypeScript core in `src/prototypes/arrow-word/core/` (bank, grid rules, puzzle maker, codes, play reducer, saves), fully unit-tested with Vitest. A React shell renders the grid as DOM buttons, our own keyboard, the clue bar and the screens, styled with CSS Modules and OZ design tokens. Pictures are inline SVG components drawn in code.

**Tech Stack:** React 19, TypeScript strict, CSS Modules, Vitest (logic tests only; the repo has no DOM test library, so UI is verified in a browser).

**Spec:** `docs/superpowers/specs/2026-12-21-arrow-word-design.md`

## Global Constraints

- Folder `src/prototypes/arrow-word/`; manifest id `'arrow-word'`, title `'Arrow Word'`, icon `'🔤'`, category `'Games'`, `defaultWidth: 420`, `defaultHeight: 820`.
- No `Math.random`, `Date`, `performance` or timers anywhere in `core/`; randomness only via `nextRandom` from `src/game/random.ts`. The shell may use `Math.random` to pick a new seed and `Date` for today's date.
- UI colours, durations and easing come from OZ tokens only (`--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-accent`, `--color-accent-soft`, `--color-accent-text`, `--color-border`, `--radius-*`, `--motion-*`). Picture SVGs may use their own fixed palette.
- No asset files, no web fonts, no CDNs. No real people, brands, companies or publications in any word, clue, picture or code word. Nothing copied from `_scratch/`.
- Every animation has a reduced-motion fallback (`useReducedMotion` from `src/motion`).
- Keys are handled only while the window is focused and no Ctrl/Meta/Alt is held.
- Saves live under `oz.arrow-word.*`; storage failure never breaks play (pattern: `src/prototypes/snakesnake/best.ts`).
- `npm test` runs from PowerShell (vitest fails in Git Bash). `npm run build` must pass.
- Commit by path only (`git add -- <paths>` and `git commit -- <paths>`); never push; commits are GPG-signed, so run commits in the background and report a hang rather than bypassing signing.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Typing on a fully filled answer, and Backspace on its first square:** the cursor must never leave the active answer or skip into a clue square; reaching the end stays on the last square. Test in Task 5.
2. **A code typed carelessly** (lower case, spaces, missing dashes, `-sa` in lower case, unknown word, 3 digits): the forgiving ones load the right puzzle and the rest give a one-line reason, never a crash. Test in Task 4.
3. **Saved in-progress data that no longer matches** (a game update changed the puzzle for that code, or the JSON is junk): Continue must be dropped quietly, not load letters into the wrong grid. Test in Task 4.
4. **The timer across hide/show and across midnight:** hidden time never counts; the streak uses the local day the puzzle was finished, and a solve on the same day twice doesn't double the streak. Test in Tasks 4 and 5.
5. **Reveal and check on squares shared by two answers:** a revealed letter stays correct and locked for both answers; a check mark clears when that square is changed, from either direction. Test in Task 5.

---

## File map

```
src/prototypes/arrow-word/
  index.ts                 manifest (Task 6)
  ArrowWord.tsx            root: screens, keys, timer loop, saves (Task 6, 8)
  arrowWord.module.css     (Task 6)
  Board.tsx                grid of cells, zoom/pan (Task 6, 8)
  Keyboard.tsx             on-screen keyboard (Task 6)
  ClueBar.tsx, TopBar.tsx, Title.tsx, Finish.tsx (Task 6)
  pictures/                one SVG component per picture + index (Task 7)
  core/
    types.ts               shared types (Task 2)
    bank.ts                general words + clues (Task 1)
    bankSa.ts              South African words + clues (Task 1)
    pictureAnswers.ts      picture ids, answers, word lengths (Task 1)
    bank.test.ts
    rules.ts, rules.test.ts          grid rule checker (Task 2)
    maker.ts, maker.test.ts          puzzle maker (Task 3)
    fixed.ts                         fixed fallback puzzles (Task 3)
    codes.ts, codes.test.ts          puzzle codes (Task 4)
    saves.ts, saves.test.ts          bests, streak, clean, switch, in-progress (Task 4)
    play.ts, play.test.ts            play reducer (Task 5)
```

---

### Task 1: The clue bank and picture answers

**Files:**
- Create: `src/prototypes/arrow-word/core/bank.ts`, `core/bankSa.ts`, `core/pictureAnswers.ts`, `core/bank.test.ts`

**Interfaces:**
- Produces:
  - `export interface BankWord { word: string; level: 1 | 2; clues: string[]; sa?: true }` (`word` is A–Z only, no spaces; `level` 1 = common, 2 = harder)
  - `export const GENERAL: BankWord[]` (bank.ts), `export const SA_WORDS: BankWord[]` (bankSa.ts, every entry `sa: true`, every clue ends `"(SA)"`)
  - `export interface PictureAnswer { id: string; answer: string; lengths: number[] }` (`answer` A–Z only, `lengths` sums to `answer.length`, e.g. HOTDOG → `[3,3]`)
  - `export const PICTURES: PictureAnswer[]` (pictureAnswers.ts), 24 entries, ids kebab-case (`'giraffe'`, `'hot-dog'`)
  - `export const CLUE_MAX = 28`, `export const CLUE_LINE = 10` (bank.ts)

- [ ] **Step 1: Write the failing tests** in `core/bank.test.ts`:
  - `GENERAL.length >= 700` and `SA_WORDS.length >= 80`; `PICTURES.length === 24`.
  - every word matches `/^[A-Z]{2,9}$/`; at most 40 words of length 2; at least 60% of GENERAL has length 3–6.
  - no word appears twice across GENERAL + SA_WORDS + picture answers.
  - every word has 1–3 clues; every clue is non-empty, `length <= CLUE_MAX`, and wraps into at most 3 lines of `CLUE_LINE` characters with `wrapClue` (below).
  - every SA clue ends with `"(SA)"`; no GENERAL clue does.
  - no clue contains its own answer (case-insensitive).
  - picture answers match `/^[A-Z]{3,7}$/` and `lengths` sum to the answer length.
  - both levels are present in GENERAL, with at least 450 level-1 words.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/arrow-word/core/bank.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `export function wrapClue(text: string, width = CLUE_LINE): string[]` in bank.ts (greedy word wrap; a single word longer than `width` is split with a hyphen), then write the bank. Clues are our own, plain and fair, mixing definitions ("Sleep", "Feline pet"), fill-ins ("___ and void") and light wordplay. No real people, brands, companies, publications, place names other than countries/continents/cities, slurs or rude words. SA set: everyday South African English and loan words (OUMA, BRAAI, LEKKER, BAKKIE, ROBOT (traffic light), BOET, VELD, KOPPIE, EISH, …), and currencies/places in general knowledge (LOTI, RAND).
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(arrow-word): clue bank, SA set and picture answers`.

---

### Task 2: Puzzle types, the grid rule checker and one hand-made puzzle

**Files:**
- Create: `core/types.ts`, `core/rules.ts`, `core/rules.test.ts`, `core/fixed.ts`

**Interfaces:**
- Consumes: `BankWord`, `PictureAnswer` (Task 1).
- Produces (types.ts):
  ```ts
  export type Size = 'small' | 'medium'
  export const SIZES: Record<Size, { cols: number; rows: number; pictures: number }> =
    { small: { cols: 9, rows: 13, pictures: 1 }, medium: { cols: 11, rows: 15, pictures: 2 } }
  export type Dir = 'across' | 'down'
  /** How the arrow is drawn: straight right/down, or bent (edge only). */
  export type Arrow = 'right' | 'down' | 'down-then-across' | 'right-then-down'
  export type Cell =
    | { kind: 'letter'; solution: string }
    | { kind: 'clue'; answerIds: number[] }          // 1 or 2
    | { kind: 'picture'; pictureId: string; top: number; left: number } // every cell of the 3×3 block
    | { kind: 'title' }                              // the corner, when no picture covers it
  export interface Answer {
    id: number; row: number; col: number; dir: Dir; length: number
    word: string; clue: string; lengths: number[]     // lengths: [n] or e.g. [3,3]
    from: { kind: 'clue'; row: number; col: number; arrow: Arrow } | { kind: 'picture'; pictureId: string }
  }
  export interface Puzzle { size: Size; sa: boolean; seed: number; rows: number; cols: number; cells: Cell[][]; answers: Answer[]; fixed: boolean }
  ```
- Produces (rules.ts): `export function checkPuzzle(p: Puzzle): string[]` — empty when legal; each problem is a short sentence naming the cell, e.g. `"r3c4: letter in no answer"`.
- Produces (fixed.ts): `export const FIXED: Record<Size, Puzzle[]>` (one hand-made Small and one hand-made Medium in this task; Task 3 adds more).

The rules (spec 5.2), each one a check in `checkPuzzle`:
1. Row 0 and column 0 hold no letter cells; (0,0) is `title` or `picture`.
2. Every maximal run of ≥2 letters, across or down, is exactly one `Answer` with matching `row/col/dir/length`, and every `Answer` is such a run; `word` matches the cells' solutions; `lengths` sums to `length`.
3. Every letter cell is in at least one answer.
4. An answer's `from` is legal: straight `right` from the clue cell directly left (across) / `down` from directly above (down); `down-then-across` only from a clue cell in row 0 at (0,c) to an across answer starting (1,c); `right-then-down` only from a clue cell in column 0 at (r,0) to a down answer starting (r,1); `picture` only to an answer starting directly right of the block's middle row and running across, or directly below the block's middle column and running down.
5. A clue cell holds 1 or 2 answers, at most one using a "right"-type arrow (`right`, `right-then-down`) and at most one using a "down"-type arrow (`down`, `down-then-across`); every id in `answerIds` points back to it.
6. Each picture block is 3×3 and complete, clues exactly one answer, and the number of blocks equals `SIZES[size].pictures`.
7. No answer word appears twice.

- [ ] **Step 1: Write the failing tests** in `core/rules.test.ts`: a tiny legal 5×5 fixture (built in the test with a helper `fromRows(rows: string[], answers: …)`) gives `[]`; then one test per rule, each breaking exactly one thing in a copy of the fixture and asserting the problem list contains a message for that cell (e.g. `expect(checkPuzzle(p).some((m) => m.startsWith('r2c3')))`). Plus: `checkPuzzle(FIXED.small[0])` and `checkPuzzle(FIXED.medium[0])` equal `[]`, and every FIXED answer word not from a picture exists in GENERAL.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/arrow-word/core/rules.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** types.ts, `checkPuzzle`, and the two hand-made puzzles (words from the bank; clues copied from the bank entries; one picture per Small, two per Medium). The size check (rule 6 count) does not apply to the 5×5 test fixture: `checkPuzzle` only checks the picture count when `rows/cols` match `SIZES[size]`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(arrow-word): puzzle types and grid rule checker`.

---

### Task 3: The puzzle maker and the fixed fallbacks

**Files:**
- Create: `core/maker.ts`, `core/maker.test.ts`; Modify: `core/fixed.ts`

**Interfaces:**
- Consumes: Task 1 bank, Task 2 types and `checkPuzzle`, `nextRandom`.
- Produces:
  - `export function makePuzzle(size: Size, sa: boolean, seed: number): Puzzle` — always returns a legal puzzle; `fixed: true` when it fell back.
  - `export function tryMake(size: Size, sa: boolean, seed: number): Puzzle | null` — the maker without the fallback (for tests and tuning).
  - `export const MAKER = { density: number; tries: number; stepBudget: number }` — tuned constants.

Approach (spec 5.3 and section 4): frame (row 0 / col 0 clue cells, corner title) → place picture block(s) at seeded positions that leave the edges legal → place interior clue cells to `MAKER.density` (seeded), avoiding 2×2 clumps of clue cells and runs longer than 9 → resolve the pattern (find runs; assign each run its clue: straight from the cell before, bent from the edge, or the picture) and reject any pattern with an orphan letter or an empty clue cell → fill by backtracking: slots ordered most-constrained first, candidates from a length+position index (`Map<string, string[]>` keyed `${len}:${pos}:${letter}`), seeded shuffle, SA words tried first when `sa`, level-2 words excluded for Small, no repeats, stop after `stepBudget` steps → pick each answer's clue with the seed → `checkPuzzle` must be `[]`. On failure, raise density slightly and retry up to `MAKER.tries`; then fall back to `FIXED[size][seed % FIXED[size].length]` (with `sa`/`seed` set from the request).

- [ ] **Step 1: Write the failing tests** in `core/maker.test.ts`:
  - `makePuzzle('small', false, 42)` deep-equals a second call with the same arguments; seed 43 differs.
  - for seeds 1–100, `checkPuzzle(makePuzzle(size, false, s))` is `[]` for both sizes.
  - for seeds 1–100, `tryMake(size, false, s) !== null` at least 95 times for each size.
  - Small puzzles contain no level-2 words; with `sa: true`, across seeds 1–50 Small puzzles average at least 2 SA answers.
  - every picture answer in a puzzle comes from `PICTURES`, and its clue is the enumeration only (e.g. `"(3,3)"`), since the picture is the clue.
  - `FIXED.small.length >= 3` and `FIXED.medium.length >= 3`, all passing `checkPuzzle`.
  - timing: log (do not assert) the mean and worst `makePuzzle` time per size over seeds 1–100, using `performance.now()` in the test only.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/arrow-word/core/maker.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `makePuzzle`, `tryMake`, `MAKER`. Tune `MAKER` until the 95-of-100 test passes. If Medium can't reach 95 with the bank as written, add words to `bank.ts` (rule from spec section 7) and note the count in the commit message.
- [ ] **Step 4: Freeze fallbacks.** Add two generated puzzles per size to `FIXED` (from seeds you choose, stored as literal data with `fixed: true`), so each size has at least 3.
- [ ] **Step 5: Run** the test file. Expected: PASS. Record the logged timings in the ledger; **if worst-case desktop time is over 25 ms** (≈100 ms on a phone), Task 8 must move `makePuzzle` into a Web Worker.
- [ ] **Step 6: Commit** `feat(arrow-word): seeded puzzle maker with fixed fallbacks`.

---

### Task 4: Puzzle codes and saves

**Files:**
- Create: `core/codes.ts`, `core/codes.test.ts`, `core/saves.ts`, `core/saves.test.ts`

**Interfaces:**
- Consumes: `Size` (Task 2).
- Produces (codes.ts):
  - `export const CODE_WORDS: string[]` — exactly 100 friendly A–Z words of 4–7 letters (animals, fruit, weather; no brands or people).
  - `export interface CodeParts { size: Size; sa: boolean; seed: number }` with `seed` in `0 … 999_999` (`seed = wordIndex * 10_000 + digits`).
  - `export function toCode(p: CodeParts): string` — `S-ZEBRA-4821`, `M-…`, plus `-SA` when `sa`. Digits always 4 wide.
  - `export function parseCode(text: string): { ok: true; parts: CodeParts } | { ok: false; reason: string }` — forgiving: trims, upper-cases, accepts spaces or no separators between parts (`s zebra 4821 sa`, `SZEBRA4821`). Reasons, exact copy: `"Start with S or M"`, `"That word isn't one of ours"`, `"End with four digits"`, `"That doesn't look like a puzzle code"`.
- Produces (saves.ts), every function taking an optional `storage` like `snakesnake/best.ts`:
  - `loadBestTime(size): number | null`, `saveBestTime(size, ms): number` (lower is better; returns the best to show).
  - `loadStreak(): { count: number; lastDay: string | null }`, `recordSolve(day: string): { count: number; lastDay: string }` — `day` is `'YYYY-MM-DD'` local; same day: unchanged; next calendar day: +1; any gap: 1.
  - `loadClean(): number`, `addClean(): number`.
  - `loadSa(): boolean`, `saveSa(on: boolean): void`.
  - `export interface InProgress { code: string; entries: string[][]; elapsedMs: number; hints: number; checked: boolean[][]; revealed: boolean[][]; answersHash: string }`
  - `saveInProgress(p: InProgress | null): void`, `loadInProgress(): InProgress | null` (junk → null).
  - `export function hashAnswers(p: Puzzle): string` — short stable hash of the answer words in order, so a save made against a different puzzle is dropped (Review Focus 3).
  - Keys: `oz.arrow-word.best.small`, `oz.arrow-word.best.medium`, `oz.arrow-word.streak`, `oz.arrow-word.clean`, `oz.arrow-word.sa`, `oz.arrow-word.progress`.

- [ ] **Step 1: Write the failing tests.**
  - codes: round trip for 200 seeded parts (both sizes, both `sa`); `toCode({size:'small',sa:false,seed:42})` is `'S-' + CODE_WORDS[0] + '-0042'`; `parseCode` accepts `' s-zebra-4821 '`, `'S ZEBRA 4821'`, `'szebra4821'`, `'M-ZEBRA-4821-sa'` (using a real CODE_WORDS entry in place of ZEBRA); rejects `'X-…'`, an unknown word, `…-482`, `''` and `'🦒'` with the exact reasons above; `CODE_WORDS` has 100 unique entries matching `/^[A-Z]{4,7}$/`.
  - saves: a memory `storage` stub; best time keeps the lower value and returns it when storage throws; streak `2026-12-21` → 1, same day again → 1, `2026-12-22` → 2, `2026-12-31` → 1 (gap), and `2026-12-31` → `2027-01-01` → +1 across the year; clean increments; SA switch round trips; in-progress round trips, and junk JSON, a wrong shape, or throwing storage all give `null`; `hashAnswers` differs when one answer word differs.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/arrow-word/core/codes.test.ts src/prototypes/arrow-word/core/saves.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both files.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(arrow-word): puzzle codes and saves`.

---

### Task 5: The play reducer

**Files:**
- Create: `core/play.ts`, `core/play.test.ts`

**Interfaces:**
- Consumes: `Puzzle`, `Answer`, `Dir` (Task 2).
- Produces:
  ```ts
  export const HINT_MS = { letter: 10_000, word: 30_000, check: 5_000 }
  export interface PlayState {
    puzzle: Puzzle
    entries: string[][]          // '' or 'A'–'Z'
    revealed: boolean[][]        // revealed squares are correct and locked
    wrong: boolean[][]           // marked by the last check, cleared when that square changes
    cursor: { row: number; col: number } | null
    dir: Dir
    activeAnswerId: number | null
    started: boolean             // true after the first letter typed or revealed
    elapsedMs: number            // includes hint time
    hints: number
    done: boolean
    notQuite: boolean            // every square filled, some wrong
  }
  export type PlayAction =
    | { type: 'tapCell'; row: number; col: number }
    | { type: 'type'; letter: string }
    | { type: 'backspace' }
    | { type: 'move'; dr: -1 | 0 | 1; dc: -1 | 0 | 1 }
    | { type: 'switchDir' }
    | { type: 'hintLetter' } | { type: 'hintWord' } | { type: 'check' }
    | { type: 'tick'; ms: number }
  export function newPlay(puzzle: Puzzle): PlayState
  export function play(s: PlayState, a: PlayAction): PlayState   // pure
  export function activeCells(s: PlayState): Array<{ row: number; col: number }>
  export function answerAt(p: Puzzle, row: number, col: number, dir: Dir): Answer | null
  ```

Behaviour (spec 5.5, 5.6):
- `tapCell` on a letter: select it, across first if it is in an across answer, else down; tapping the selected square again switches direction if it is in answers both ways. On a clue cell: select its first answer (cursor on its first empty square, else its first square); again cycles to its second answer. On a picture cell: select the picture's answer. On the title cell: nothing.
- `type` (A–Z only, case-insensitive; anything else ignored): ignored before a cursor or after `done`; ignored on a revealed square, which just advances; writes, clears that square's `wrong`, sets `started`, then moves to the next empty square **later in the active answer**; if none, the next square; at the last square, stays.
- `backspace`: if the square has a non-revealed letter, clear it; else step back one square in the answer and clear that (unless revealed). Never leaves the answer.
- `move`: arrow keys; skips over non-letter cells in that direction; stops at the edge; sets `dir` to the axis moved along when that square is in an answer that way.
- `hintLetter`: reveal the cursor square (or the first wrong/empty square of the answer if the cursor square is already right), add `HINT_MS.letter`, `hints + 1`, set `started`. `hintWord`: reveal the whole active answer, `HINT_MS.word`. `check`: mark every filled wrong square, `HINT_MS.check`. Hints with nothing to do are ignored and cost nothing.
- `tick`: adds `ms` to `elapsedMs` only while `started && !done`.
- After any change: `done` when every letter square equals its solution; `notQuite` when every square is filled and not `done`.

- [ ] **Step 1: Write the failing tests** on a small fixture puzzle (reuse the Task 2 helper): every behaviour line above as its own test, plus Review Focus 1 (typing fills to the end and stays; backspace at the first square stays in the answer), Review Focus 4 part (`tick` before the first letter and after `done` adds nothing), Review Focus 5 (a revealed square shared by an across and a down answer stays locked when typing in either direction; a `wrong` mark clears when the square is typed over from the other direction), finishing via the last letter sets `done` and stops the timer, and filling everything with one wrong letter sets `notQuite` and keeps the timer running.
- [ ] **Step 2: Run** `npx vitest run src/prototypes/arrow-word/core/play.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `play.ts`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(arrow-word): play rules`.

---

### Task 6: The playable game in OZ

**Files:**
- Create: `index.ts`, `ArrowWord.tsx`, `arrowWord.module.css`, `Board.tsx`, `Keyboard.tsx`, `ClueBar.tsx`, `TopBar.tsx`, `Title.tsx`, `Finish.tsx`
- Modify: none outside the folder (the Games shelf lists `category: 'Games'` automatically)

**Interfaces:**
- Consumes: everything in `core/`; `useWindowFrame` (`src/os/WindowManager/WindowContext.tsx`: `width`, `height`, `visible`, `focused`, `windowId`); `useReducedMotion` from `src/motion`; `useFrameLoop` from `src/hero/useFrameLoop.ts` for the timer tick (pass `frame.visible && !document.hidden && screen === 'playing'` as its active flag, as SnakeSnake does).
- Produces: a playable game; Tasks 7 and 8 extend `Board.tsx` and `ArrowWord.tsx`.

Screens (spec 5.1): **Title** (Small / Medium buttons, "South African words" `role="switch"`, "Enter a code" field with a one-line error from `parseCode`, "Continue" only when a valid in-progress save matches, best time per size and streak + clean solves) → **Playing** (TopBar: timer `m:ss` with tabular figures, hints used, menu with code + Copy, New puzzle, Pause; Board; ClueBar: arrow, clue text, `(n)` or `(3,3)`; Keyboard: three rows Q–P, A–L, ⇄ Z–M ⌫, each key a `<button>` at least 32 px wide on a 360 px wide window, plus a hint row: Letter, Word, Check) → **Finish** (time, hints, streak, clean solves, best for size, the result line `S-ZEBRA-4821 · 3:12 · 1 hint` / `… · 2 hints` / `… · no hints` with Copy, New puzzle, Back to start).

- Board: CSS grid of `<button>` cells sized `min(floor(width / cols), floor(available height / rows))`; letter cells show the entry, a corner dot for `revealed`, a strike mark plus colour for `wrong`; clue cells show 1 or 2 clues (wrapped with `wrapClue`, font as large as fits, at least 7 px, otherwise cut with "…") with a drawn CSS/SVG arrow per `Answer.from.arrow`; picture blocks render one placeholder (a soft panel showing the picture id) spanning 3×3 until Task 7; the title cell shows the code. Selected square: `--color-accent`; active answer: `--color-accent-soft`; clue cells: `--color-surface`.
- Keys: A–Z, Backspace, arrows, Space/Tab = switch direction, only when `frame.focused` and no Ctrl/Meta/Alt; `preventDefault` on handled keys.
- New puzzle seed: `Math.floor(Math.random() * 1_000_000)` in the shell. Finish: `saveBestTime`, `recordSolve(localDay)` with `localDay` from `new Date()` formatted `YYYY-MM-DD` in local time, `addClean()` when `hints === 0`, clear the in-progress save.
- Save in progress (`saveInProgress`) after each entry change and every 5 s of play; drop it on finish.
- Motion: the selection highlight moves with a `--motion-fast` transition and the Finish screen has a short celebration (a pop of the time, `--motion-normal`); with reduced motion both are instant.
- Manifest per Global Constraints, `description: 'Arrow-word puzzles with picture clues: race a friend by sharing a code'`.

- [ ] **Step 1: Build the screens and wire the reducer.**
- [ ] **Step 2: Verify** `npm test` (PowerShell) passes and `npm run build` passes.
- [ ] **Step 3: Verify in a browser** at http://localhost:3000: open Arrow Word from the Games shelf; play a Small puzzle to the end using the keyboard and the on-screen keys; use each hint; copy and re-enter a code and get the same grid; switch theme to a light and a dark one and confirm the grid reads in both; resize the window to 360 × 740 and confirm everything fits without scrolling on Small.
- [ ] **Step 4: Commit** `feat(arrow-word): playable game on the Games shelf`.

---

### Task 7: Drawn picture clues

**Files:**
- Create: `pictures/index.ts`, one `pictures/<Name>.tsx` per picture (or grouped files of about six each)
- Modify: `Board.tsx`

**Interfaces:**
- Consumes: `PICTURES` (Task 1).
- Produces: `export const PICTURE_ART: Record<string, ComponentType<{ size: number }>>` keyed by every `PICTURES` id, each an inline `<svg viewBox="0 0 120 120">` drawing.

House style: flat colour, three-band shading (light, mid, shadow of the same hue), a dark ink outline about 4 units wide with round joins, a slight wobble in curves, no text, no gradients, no external images. Readable at 90 px (a 3×3 block on a phone). The picture must make the answer guessable from the drawing plus the enumeration.

- [ ] **Step 1: Write the failing test** in `core/bank.test.ts` or a new `pictures/pictures.test.ts`: every `PICTURES` id has an entry in `PICTURE_ART` and vice versa.
- [ ] **Step 2: Run** it. Expected: FAIL.
- [ ] **Step 3: Draw** the 24 pictures and render them in the picture block (replacing the Task 6 placeholder), with an `aria-label` of "Picture clue, N letters" (never the answer).
- [ ] **Step 4: Run** `npm test` and `npm run build`. Expected: PASS.
- [ ] **Step 5: Verify in a browser:** a picture gallery check (temporarily render all 24 at 90 px, look, then remove) and a played puzzle on each size.
- [ ] **Step 6: Commit** `feat(arrow-word): drawn picture clues`.

---

### Task 8: Phone fit, zoom, full screen and resume

**Files:**
- Modify: `ArrowWord.tsx`, `Board.tsx`, `arrowWord.module.css`
- Create (only if Task 3's timing triggered it): `core/maker.worker.ts`

**Interfaces:**
- Consumes: `useWindowStore` (`src/stores/windowStore.ts`: `setWindowState(id, 'maximized')`), `useWindowFrame`.

- **Maximise on narrow screens:** on first mount, if `window.innerWidth < 600`, call `setWindowState(frame.windowId, 'maximized')` once.
- **Full-screen button** in the TopBar: `root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.()` on the game's root element; toggles off with `document.exitFullscreen`; hidden when neither is available (`document.fullscreenEnabled || document.webkitFullscreenEnabled` is false). Layout uses the root's own size while full screen.
- **Zoom and pan (Medium, and Small if cells would fall under 28 px):** pinch with two pointers and drag with one on the Board; `+`/`−` buttons and Ctrl+wheel on desktop; scale clamped 1–3; panning clamped to the grid; when the active answer changes, scroll it into view. A tap that moved less than 8 px is a tap, otherwise a pan. Reduced motion: no smooth scrolling.
- **Pause:** `frame.visible === false`, `document.hidden`, or the Pause button stops the timer (already via the loop flag) and the paused screen hides the grid letters.
- **Resume:** Title shows Continue when `loadInProgress()` returns a save whose `hashAnswers(makePuzzle(...parseCode(code)))` equals `answersHash`; otherwise the save is cleared quietly.
- **Worker:** only if Task 3 recorded worst-case > 25 ms: move `makePuzzle` to `core/maker.worker.ts` (Vite `new Worker(new URL(...), { type: 'module' })`), show "Setting your puzzle…" with the empty grid outline meanwhile.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Run** `npm test` and `npm run build`. Expected: PASS.
- [ ] **Step 3: Verify in a browser** with the window at 360 × 740 and device emulation: Medium pinch-zoom and pan, tap vs drag, the active answer scrolling into view, full screen on and off, hide the window (minimise) and confirm the timer stops, reload mid-puzzle and Continue with entries and time intact.
- [ ] **Step 4: Commit** `feat(arrow-word): phone fit, zoom, full screen and resume`.

---

### Task 9: Final review

- [ ] **Step 1:** whole-branch review of the Arrow Word commits by a fresh reviewer against the spec and this plan's Review Focus.
- [ ] **Step 2:** fix Critical and Important findings test-first; list minors for the owner.
- [ ] **Step 3:** owner checks on their Samsung phone: readability of clue squares and the clue bar, keyboard size, full screen, a full Small solve, and spot-checks the clue bank.
