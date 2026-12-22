# Gates and Fences: Design

**Status:** draft, waiting for the owner's approval (owner's answers to the builder check included)
**Date:** 22 December 2026
**Where it lives:** `src/prototypes/gates-and-fences/`, replacing the "coming soon" placeholder on the Games shelf

## 1. Intent

A cosy turn-based fencing game for the owner's daughters. It is played on the Samsung Android phone, the iPad and desktop OZ. Two farmers take turns building one fence at a time between posts in a paddock. Whoever closes off a pen claims it and the animal inside, then goes again. The farmer with the most points when the paddock is full wins.

The rules underneath are dots-and-boxes, a public-domain pen-and-paper game. What makes it ours:

- The farmers walk to each fence they build.
- Each animal is worth a different number of points.
- Each player has one gate.

It should be learnable in one game by a young child, and still worth playing against the harder computer.

## 2. Decisions made by the owner

- **For the owner's daughters** (not older players).
- **Rules (option 1, "just for show"):** tap any gap to fence it. Your farmer runs over and builds it. Close a pen and you go again. The walking is animation only; it never limits where you can build.
- **Animals have different values:** sheep 1, cow 2, golden goose 3.
- **One gate per player per game,** usable at any time. It is meant to be a big comeback move near the end.
- **Opponents:** the computer at three levels, or a second player on the same device.
- **Later, not now:** an "Advanced" walk-and-build mode (the farmer can only build where they can walk), and paddocks with obstacles.

## 3. Goals, non-goals, anti-goals

**Goals**
- A full game takes 3 to 5 minutes on the middle board size.
- A child can play it on a phone in portrait without mis-tapping fences.
- Pass-and-play: two children sharing one iPad always know whose turn it is.
- Fun to watch: the farmer walks over, the fence goes up, and the animal hops when its pen closes.

**Non-goals**
- Online play, accounts, leaderboards.
- A walk-and-build mode, obstacles, board shapes other than rectangles (see §8, Later).
- Sound. No game in OZ has sound yet.
- Image, model or audio files. Everything is drawn in code.

**Anti-goals** (would make it a failure even if it works)
- A turn that is lost to a mis-tap.
- A computer that feels mean or unfair to a young child on its easy level.
- Rules that need a grown-up to explain twice.
- Anything recognisably taken from an existing game or brand. The repo is public.
- Animating while the window is hidden or minimised.

## 4. Approaches considered (how it is drawn)

| Approach | Trade-off |
|---|---|
| **SVG in React (picked)** | Crisp at any size. Each fence gap is a real element, so taps, focus and screen readers come for free. Animation uses Framer Motion and OZ's motion tokens; colours come from theme tokens. The board is small (at most 36 posts and 60 gaps), so performance is not a concern. |
| 2D canvas | More control over effects, but every hit test, focus state and accessible label has to be rebuilt by hand. Not worth it for a turn-based board. |
| three.js | Matches SnakeSnake's tilted camera, but taps on thin fence gaps in 3D are hard to make reliable on a phone. Too heavy for the job. |

## 5. Design

### 5.1 Screens

1. **Title**
   - Two big buttons: **Play the computer** and **Two players**.
   - Play the computer shows the three levels (Lamb, Sheepdog, Fox), each with a one-line description.
   - Board size: **Small** (3×3 pens), **Medium** (4×4, the default) or **Large** (5×5).
   - Each player picks their farmer's colour from four (see §5.7). The second player can't pick the first player's colour. Against the computer, the child picks and the computer takes the next free colour.
   - If a game was left unfinished, a **Carry on** button comes first.
2. **Game:** the scoreboard on top, the paddock in the middle, the gate button and Undo at the bottom.
3. **End**
   - Pens are counted up farmer by farmer, with the number-roll effect (OZ Motion Lab 6.2).
   - Then the winner: "Pip wins!", or "It's a tie! Both farms win." when the scores are equal.
   - Buttons: **Play again** (same settings) and **Menu**.

```
 ┌─────────────────────────────┐
 │ 🧑‍🌾 Pip  5   ·   Moss 🧑‍🌾 3  │  ← whose turn: that side glows, its farmer waves
 ├─────────────────────────────┤
 │  ●───●───●   ●   ●          │
 │  │ 🐑│ 🐄│                   │
 │  ●───●───●   ●   ●          │
 │  │ 🪿    🐑    🐄            │
 │  ●   ●   ●   ●   ●          │
 │      …                      │
 ├─────────────────────────────┤
 │  [ 🚪 Gate ]        [ ↶ Undo ]│
 └─────────────────────────────┘
```

### 5.2 Rules

- The paddock is a grid of posts. A **gap** is the space between two neighbouring posts, across or down. A Medium board has 5×5 posts, 40 gaps and 16 pens.
- The outer edge starts open. Every gap, the outer ones included, has to be fenced.
- **A turn:** you build one fence in any open gap.
  - If that fence closes one or two pens, they are yours, and you go again.
  - Otherwise, the turn passes to the other player.
- **Animals:** every pen holds one animal, visible from the start, and is worth that animal's value.

  | Animal | Points | Small (9 pens) | Medium (16) | Large (25) |
  |---|---|---|---|---|
  | Golden goose | 3 | 1 | 1 to 2 | 2 to 3 |
  | Cow | 2 | 3 | 5 | 7 to 8 |
  | Sheep | 1 | the rest | the rest | the rest |

  Animals are placed at random, but evenly enough that no corner of the board is all geese. The builder chooses how, within those numbers. *(Numbers for Small and Large: Claude's call.)*
- **Gate:** each player has one gate per game. Tap the **Gate** button, then a gap. A gate is a fence that **does not end your turn**: you build again straight away. It is the way out of a turn where every move would hand the other player a pen.
  - A gate that closes a pen claims it like a fence.
  - Once built, a gate counts as a fence for the rest of the game.
  - Tapping the Gate button again before choosing a gap puts the gate away unused.
  - **The gate is a big comeback move, on purpose (owner's decision).** Near the end, every fence opens a row (chain) of pens for the other player. A gate lets you open a chain yourself and then take all of it with your next build. There is no limit on when a gate can be used. The title screen's one-line hint says "Save your gate for the end!"
- **The end:** when every gap is fenced. The most points wins; equal points is a tie.
- **Who starts:** in Two players, the starter alternates each game, beginning with player one. Against the computer, the child always starts.

### 5.3 Tapping a gap

- Each gap's tap area is at least 44 × 44 px, even where the drawn fence is thin.
- **Press, then release on the same gap, to build.**
  - While pressed, a faint ghost fence shows in the player's colour.
  - Sliding off the gap before letting go cancels the build.
  - This is what makes a mis-tap cost nothing.
- On desktop, hovering shows the ghost fence. Clicking builds it.
- **Keyboard:**
  - Arrow keys move a highlight from gap to gap.
  - Enter or Space builds.
  - G arms the gate.
  - U is Undo.
- **Board size on screen:** the paddock scales to fill the window. If a 5×5 board would make tap areas smaller than 44 px, Large is greyed out on the title screen with the note "Needs a bigger screen".

### 5.4 The farmers and animals

- **Two farmers, drawn in SVG:** **Pip** and **Moss**. Each has a hat and a body in their player colour. In Two players, player 1 is Pip and player 2 is Moss. Against the computer, the child is Pip and the computer is Moss.
- **Building a fence:**
  - The farmer walks from wherever they stand to the new gap, along the posts, in about 300 to 450ms depending on distance.
  - They hammer once, and the fence pops up, using OZ's pop-scale (Motion Lab 3.4).
  - Input waits until the fence is up, about 0.6s at most. A tap during that time is ignored, not queued.
  - Only the farmer whose turn it is walks. The other one stands at the edge of the board.
- **Closing a pen:**
  - The animal hops once, and the pen fills with the owner's colour, as a soft tint.
  - A small "+2" floats up and fades.
  - The scoreboard number rolls up.
- **Idle animals:** sheep, cows and geese shuffle and bob a little inside their pens. Small, slow movements that stop when the window is hidden (`useFrameLoop`, or CSS animations paused through a class).
- **Whose turn:** that player's half of the scoreboard glows in their colour, and their farmer waves once at the start of the turn. In Two players, a short banner, "Moss's turn", slides in for 1s when the turn changes.

### 5.5 Computer opponents

The computer waits about 0.7s before each fence, so a child can follow, and its farmer walks like a child's farmer does.

| Level | How it plays |
|---|---|
| **Lamb** (easy) | Takes a pen it can close about half the time. Otherwise it builds at random, but avoids giving away a pen with a goose. It never uses its gate. |
| **Sheepdog** (medium) | Always takes a pen it can close. Otherwise it avoids building a third side on any pen. When it has to give something away, it gives the cheapest pens. It uses its gate the first time every move would give something away. It does not plan around the child's gate. |
| **Fox** (hard) | Plays like Sheepdog. Near the end, when only chains of pens are left, it plans with both gates in mind: its own and the child's, while unused. It saves its own gate for the chain endgame. It does not use the classic "leave the last two pens" trick when the child still has a gate that would turn it around. It weighs pens by animal value. Its endgame comes from a bounded search over the remaining chains and gates, not a fixed formula. |

**Undo** (against the computer only; off in Two players) takes back the child's whole last turn: every fence they built in it, any pens they closed, and their gate if they used it. It also takes back all the computer's moves after that turn. Undo is unlimited on every level, and wins after an undo still count in the record. These are young children, and they should win. *(Claude's call.)*

### 5.6 Saving

- **The game in progress** is saved to `localStorage` after every fence: board, scores, whose turn, gates used, level or mode. Reopening the game offers **Carry on**. Finishing or starting a new game clears it.
- **A record against each computer level:** wins, losses and ties. It is shown under each level on the title screen, for example "Beaten 3 times".
- The key name follows the other games' pattern, and each record is a small versioned JSON value. A value that won't read is thrown away quietly.

### 5.7 OZ integration

- It replaces the placeholder: the manifest keeps id `gates-and-fences`, title and 🐑 icon. The description becomes "Fence off pens and win the most animals."
- **Theme tokens for the interface:**
  - The paddock uses `--color-surface`, fences and posts use `--color-text` and `--color-muted`, and buttons follow OZ's controls.
  - It works in every theme, light and dark.
- **Farmer colours are part of the characters, not the theme.** Some themes' accent and secondary colours are too close to tell apart, for example Ember Clay. So the farmers get their own palette of four clearly different colours: tomato, teal, sunflower and violet (exact values for the builder). They are defined once in `config.ts` as drawing colours, like the animals' colours (white sheep, brown and white cow, gold goose).
  - Claimed pens get the owner's colour as a tint, plus a pattern: Pip's pens are dotted and Moss's are striped. So colour is never the only way to tell them apart.
  - Check each farmer colour's tint and outline against the paddock in all seven themes. *(Claude's call.)*
- **Pause:** the tablet nav bar's Pause (`usePauseRequest`) shows a pause card. A hidden window stops all idle animation. The computer never moves while paused.
- **Reduced motion:**
  - The farmer appears at the gap instead of walking.
  - Fences and claimed pens appear with a short fade.
  - No hops, no bobbing, no floating "+2".
  - Scores change without rolling.

### 5.8 Code shape

- `core/` is plain TypeScript with no React, fully unit-tested:
  - board model and rules (`placeFence`, `closedPens`, `isOver`, scoring, gate)
  - animal placement from a seed
  - undo history
  - the three computer levels
  - save and load
- The view is React and SVG (Board, Fence gap, Farmer, Animal, Scoreboard, Title, End), with CSS Modules.
- Game values live in one `config.ts`:
  - board sizes and animal mix
  - timings, expressed as multiples of motion tokens or as named constants
  - computer delay and Lamb's chance of taking a pen
- Tests:
  - rules (a pen closes, two pens close at once, a turn passes, a gate keeps the turn, the game ends)
  - computer behaviour (Sheepdog never builds a third side when another move exists; Fox wins a set chain endgame with and without gates in play; Fox uses its gate to take a chain it would otherwise lose)
  - save round-trip

## 6. What's left to the builder

- The exact animal-placement method, within §5.2's numbers.
- The SVG drawings of farmers and animals, kept simple and readable at small sizes, in the warm, rounded clay style.
- Fox's chain counting: how far to search. It must answer within about 50ms on a phone for a 5×5 board.
- Exact easing and timings, from OZ's motion tokens.
- File and component names.

## 7. Risks

- **Fox too strong or too slow.** Chain endgames are well understood; keep the search bounded, and test on the phone.
- **Thin gaps on a phone.** The 44px tap area may overlap neighbouring gaps near posts. Pick the nearest gap to the touch point, not the first element hit.
- **Pass-and-play confusion.** The turn banner and glow are the defence. Watch the children play once and adjust.

## 8. Later

- An "Advanced" walk-and-build mode: the farmer stands on a post and walks 1 to 3 steps, leaving fence behind.
- Paddocks with obstacles (a pond, a tree, a rock) and non-square shapes.
- More farmers to choose from, and sounds.
- The games hub for the children's devices.
