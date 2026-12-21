# Arrow Word: Design

**Status:** approved by the owner, 21 December 2026
**Date:** 21 December 2026
**Where it lives:** a new OZ game prototype, `src/prototypes/arrow-word/`, on the Games shelf

## 1. Intent

An arrow-word puzzle (a Scandinavian-style crossword) for OZ's Games shelf. The clues sit inside the grid: shaded clue squares hold one or two short clues, each with an arrow that shows where its answer starts and which way it runs, and a drawn picture square is itself a clue. Puzzles are made endlessly from a seed, so there is always a fresh one, and two people can solve the same grid by sharing its code.

It is for the owner first, played mostly on a phone in portrait, and also on desktop OZ. What makes it more than a plain crossword is the picture clues and the race against a friend.

## 2. Decisions made by the owner

- **Picture clues: both, drawn pictures first.** Pictures are drawn in code in our house style, each with a known answer. The owner's own photos, loaded from their device and never committed, come later and use the same picture slot.
- **Words and clues: our own bank plus a South African set.** A clue bank written for this game and checked by the owner, plus a tagged set of South African words that the player can switch on or off.
- **The design in section 5 was approved as played back:** two sizes (Small, Medium), tap to select and tap again to switch direction, our own on-screen keyboard, three hints that add time, a timer that pauses when hidden, a streak of days, a no-hint solve count, and racing by sharing a code (no server).
- **Lives inside OZ** (designer's call, not objected to), like Chomp Run.

## 3. Goals, non-goals, anti-goals

**Goals**
- Every puzzle is fair: every white square belongs to a clued answer, every clue points at exactly one answer, and nothing points off the grid.
- It plays comfortably on a phone in portrait: the grid, the active clue and the keyboard all fit with no system keyboard.
- Endless: a new puzzle is one tap away, and the same code always gives the same puzzle.
- Sharing a code with a friend and comparing results takes seconds.

**Non-goals (this build)**
- Live racing (needs a server; OZ has none).
- The owner's own photos (a later phase; the picture slot is designed for it).
- An Afrikaans edition, a kids' version, make-your-own puzzles.

**Anti-goals**
- **Copying a real magazine's puzzle:** the format is generic; never use a publication's name, layout, clues or pictures.
- **Real people or brands in clues or pictures:** no celebrities, no living people, no company or product names (CLAUDE.md: the repo is public).
- **Unfair grids:** an unclued square, an answer with two clues, or a clue that reads two ways is a bug, not a quirk.
- **A frozen window:** making a puzzle must never lock the window up (5.3).

## 4. Approaches considered (how the puzzle maker works)

1. **Pattern first, then fill by search** (chosen): lay out the frame, the picture block and the clue squares, then fill the answer slots with words from the bank by trying and backing up, most-constrained slot first. If a pattern won't fill within its budget, make a new pattern with more clue squares and try again. Well understood, testable from a seed, and the clue-square density is a direct dial on how hard it is to fill.
2. **Grow the grid word by word:** place a word, then place crossing words and add clue squares where they're needed. More organic grids, but much harder to keep every square crossed and every rule legal.
3. **Hand-made puzzles only:** reliable and good-looking, but not endless. Kept only as the fallback (5.3).

## 5. Design

### 5.1 What the player sees

```
┌───────────────────────────┐
│ ⏱ 2:14      💡 2     ⋯    │  top bar: timer, hints used, menu
│ ▓▓ ▓→ □ □ □ ▓↓ □ □ □      │
│ ▓↓ □ □ ┌───┐ □ □ □ □      │  the grid
│ □ □ □ ▓│ 🦒│ □ ▓→ □ □     │
│ ...    └───┘ ...          │
├───────────────────────────┤
│ ↓  Tall spotted animal (7)│  clue bar: the active clue, large
├───────────────────────────┤
│ Q W E R T Y U I O P       │
│  A S D F G H J K L        │  our keyboard
│ ⇄  Z X C V B N M  ⌫       │  ⇄ switches across/down
└───────────────────────────┘
```

- **Opening screen:** pick **Small** or **Medium**, a **South African words** switch, **Enter a code**, and **Continue** if a puzzle is in progress. Best time per size and the streak are shown here.
- **Small** is 9 columns × 13 rows and fits the width with no zoom. **Medium** is 11 × 15; pinch to zoom and drag to move on touch, zoom buttons and the mouse wheel on desktop.
- The **clue bar** is the readable path. Clue squares show their text as large as fits (it will be tiny on a phone); the clue bar always shows the active clue at a comfortable size, with its arrow and the answer's letter count, for example "(7)" or "(3,4)".
- **Window:** opens 420 × 820, portrait, like Chomp Run; lays out to fit any window from phone portrait to maximised desktop, respecting safe-area insets.
- **Full screen on the phone** (designer's call, after the builder check): inside OZ's frame, a phone loses about a third of its height to OZ's top bar, the window's title bar and the dock. The game therefore opens maximised on narrow screens and has a **full-screen button** that puts just the game on the whole screen, using the browser's full-screen mode on the game's own root element. This needs no change to OZ itself. It works on Android Chrome and iPad; where the browser can't do it (iPhone Safari), the button is hidden. The kids' games hub will bring a proper full-screen way in later.
- **Look:** a clean paper-puzzle grid that follows the current OZ theme (light and dark) using design tokens only: the selected square uses the accent, the active answer uses the soft accent, clue squares use a surface tone. Pictures are drawn in code as inline SVG in our house style (flat colour, three-band shading, ink outline); a picture's own small fixed palette is art, not a UI colour, and is allowed.

### 5.2 Grid rules

- Cells are **letter**, **clue** or **picture**. A picture covers a 3 × 3 block.
- **The corner square** (0,0) is always a clue square (or covered by a picture). Any other square, edges included, may be a letter. (Corrected 21 December during the build: an earlier version kept row 0 and column 0 free of letters, which made a legal Small grid impossible; real arrow-words put letters on the edges.)
- An **answer** is every maximal run of 2 or more letter squares, across or down. Single letters in one direction are fine if the square is in an answer the other way. **Every letter square is in at least one answer.**
- **Every answer has exactly one clue**, in one of two places: the square immediately before it (to the left for across, above for down) with a straight arrow, or the square beside its first letter on the other side with a bent arrow (above it for an across answer, "down then across"; to the left of it for a down answer, "right then down"). A clue square holds at most two clues: one pointing right (across) and one pointing down. **A clue square with no answer to point at is not allowed.**
- **Bent arrows anywhere** (designer's call, after the builder check, widened during the build): they are how answers start on the top row and left column, and they let clue squares sit next to each other. A bent clue counts as that clue square's one "down" clue ("down then across") or one "right" clue ("right then down").
- **A picture clues exactly one answer**, which starts beside or below the block and runs away from it. Any other run that would start against a picture edge must instead start after a clue square.
- **No answer appears twice** in a grid.
- **Pictures per size:** Small has one, Medium has two.

### 5.3 Making a puzzle

- **Seeded:** a puzzle comes from (size, South African set on/off, seed). The same three always give the same puzzle, on the same version of the game. Use the repo's existing seeded random (`src/game/random.ts`); no `Math.random`, `Date` or timers in the puzzle maker.
- **Steps:** frame → place the picture block(s) → place clue squares to a target density → check the pattern against 5.2 → fill answers from the bank by backtracking search (most-constrained slot first, seeded word order, a step budget) → attach a clue to every answer (seeded pick among the word's clues).
- **On failure:** a new pattern with slightly more clue squares, up to a fixed number of tries; then **a hand-made puzzle** for that size, picked by the seed. The hand-made set (at least 3 per size) also keeps the game playable while the maker is built.
- **Difficulty:** Small draws from common words only; Medium also uses harder words.
- **Never freeze the window:** if making a puzzle takes more than about 100 ms on a phone, it runs in a Web Worker, and the player sees "Setting your puzzle…" with the grid's outline. The builder measures and decides; the requirement is a responsive window.

### 5.4 The clue bank and pictures

- **South African switch on** (designer's call, after the builder check): South African words are added to the pool **and tried first** when filling, so most puzzles carry several of them. There is no guaranteed minimum, so the fill rate isn't put at risk.
- **Words:** about 700 general words of 2 to 9 letters (mostly 3 to 6; only a small set of 2-letter words), plus about 80 South African words tagged `sa`. Each word has a level (common or harder) and one to three clues.
- **Clues:** our own writing; short enough for a clue square (at most 3 lines of about 10 characters, so roughly 28 characters). No real people, brands or companies. South African clues end with "(SA)", for example "Granny (SA)". Multi-word answers show their word lengths, "(3,4)".
- **Checking:** the owner spot-checks the bank. A test enforces the length limits, uppercase A–Z answers, no duplicate answers and no empty clue lists.
- **Pictures:** about 24 to start, drawn in code (animals, food, everyday things), each with an answer of 3 to 7 letters (one word, or a two-word answer such as "HOT DOG" shown "(3,3)"). Each picture has an id, its answer, its word lengths and its drawing. The slot is built so a later "own photo" picture (an image the player loads, stored only on their device) fits the same shape.

### 5.5 Playing

- **Tap a letter square** to select it, with the direction it belongs to (across first if both). **Tap it again** to switch direction. **Tap a clue square** to select its answer; if it holds two clues, tapping again switches between them. **Tap a picture** to select its answer.
- **Typing** fills the square and moves to the next empty square in the answer; at the end of the answer it stays. **⌫** clears the square, or steps back and clears if it was already empty.
- **Desktop:** letters, Backspace, arrow keys to move, Space or Tab to switch direction; only while the window is focused and no modifier key is held (as in our other games).
- **Finished:** the moment every square is correct, the timer stops and the finish screen shows. If every square is filled but some are wrong, a short "Not quite: something's wrong" line appears, and the timer keeps running.

### 5.6 Hints, timer, streak

- **Hints:** reveal a letter (+10 s), reveal the active word (+30 s), check the grid (+5 s; marks wrong letters until they're changed, with a mark plus colour, never colour alone). Each is counted.
- **Timer:** starts on the first letter typed, pauses when the window is hidden or minimised, the page is in the background, or the player pauses. Shown with tabular figures.
- **Best time** per size, with hint time included.
- **Streak:** days in a row (on the device's local calendar) with at least one puzzle solved. **Clean solves:** a running count of puzzles solved with no hints.
- **In progress:** the current puzzle, entries, time and hints are saved as you go; closing the window and reopening offers **Continue**.

### 5.7 Race a friend (by code)

- **Every puzzle has a code** such as `S-ZEBRA-4821`: size letter, a word from a short list of friendly code words, and four digits, with `-SA` added when the South African set is on. The code turns back into (size, set, seed).
- **Sharing:** the menu and the finish screen show the code with a **Copy** button. **Enter a code** on the opening screen loads that exact puzzle. A bad code says what's wrong in one line.
- **Comparing:** the finish screen shows a one-line result to copy and send, such as `S-ZEBRA-4821 · 3:12 · 1 hint`. There is no server, so each player shares their own line.
- Codes only match between players on the same version of the game; that is fine for now.

### 5.8 Saving

On the device only, under `oz.arrow-word.*`: best times per size, streak, clean solves, the South African switch, and the in-progress puzzle. Saving fails quietly in private browsing (the game still plays), as in our other games.

### 5.9 Accessibility and motion

- Every control is a real `<button>`; the switch is `role="switch"`; the grid is reachable by keyboard and focus is always visible.
- Contrast 4.5:1 for text in every theme.
- The only motion is small: the selected square's highlight, a brief finish celebration. Each has a reduced-motion fallback (instant change).

## 6. What's left to the builder

- DOM grid or canvas for the grid (DOM is the expected choice for crisp text and accessibility).
- The clue-square density target, step budgets and retry counts, tuned so that at least 95 of 100 test seeds per size fill without the hand-made fallback.
- Exactly how clue text shrinks to fit, and the minimum size before it is cut short with "…" (the clue bar always shows it whole).
- The friendly code-word list.
- Which 24 pictures to draw.

## 7. Risks

- **The puzzle maker** is the hardest part; the bank may need to grow past 700 words for Medium to fill well. The hand-made fallback keeps the game playable meanwhile.
- **Tiny clue text on a phone:** the clue bar is the answer; the owner checks readability on their phone early.
- **Clue quality:** written by Claude, checked by the owner.

## 8. Later

The owner's own photos as picture clues (and "a crossword of our family"); live racing; an Afrikaans edition; a kids' version; hosting on a wider game platform.
