# Lane Game ("Appliance Defiance") — Design

Date: 18 December 2026
Status: draft, awaiting the owner's approval
Related: `docs/superpowers/specs/2026-12-18-oz-workbench-design.md` (how prototypes, windows and frame loops work in OZ)

Throughout, "owner's decision" marks what the owner said. Everything else is the designer's proposal and can be changed.

---

## 1. Intent

Add the first finished little game to OZ: a lane runner-shooter of the kind seen in mobile game adverts, played in a browser window.

A small soldier runs up a three-lane road. Enemies come down the lanes towards him. He fires on his own; the player only steers him left and right. Crates also come down the road, and shooting one open gives an upgrade. Time spent on a crate is time not spent on the enemies in the next lane, and that choice is the game.

Why: the owner has wanted to build this game for some time, and wants OZ to hold finished games to play, not only studies of game feel. It is the first of several games, so the way it is put together should be a pattern the next ones can follow.

## 2. Goals, non-goals, anti-goals

**Goals**

1. A complete game: title screen, levels made of waves, a boss, a score, a win screen and a lose screen, and a way to play again.
2. Funny and quirky. The humour is carried by the cast and their behaviour, in the spirit of classic cartoon lawn-defence games (owner's decision: tone and character charm only, no mechanics or characters taken from any existing game).
3. Low-poly 3D characters built in code from simple blocks (owner's decision), in the style of the references in `_scratch/character ideas`.
4. Plays well with keyboard or mouse in a resizable OZ window.
5. It appears in the launcher under a new "Games" category by adding one folder, like every other prototype.

**Non-goals** (for this build)

- A layout designed for phones. Touch should work where it is free (pointer events), but the target is a desktop browser.
- Squad-multiplier gates ("x2", "+10"), a shop, unlocks or progress carried between runs, other than a saved best score.
- A level editor, online leaderboards, multiplayer.
- Model files, image files or audio files. Everything is made in code.
- Tuning sliders in the OZ tuning panel. Game values live in one config file.

**Anti-goals** (would make this a failure even if it works)

- Any character, name, sound or look recognisably taken from an existing game. The repo is public.
- Hits the player could not have avoided. Every source of damage must be visible in time to react to.
- Game speed that depends on frame rate, so it plays differently on a fast and a slow machine.
- A game that keeps drawing or simulating while its window is minimised, closed or not in focus.
- Characters so small or so steeply viewed that their designs cannot be read. The cast is the point.

## 3. What the builder starts from

- React 19, Vite 7, strict TypeScript, Zustand 5, CSS Modules, Vitest. `three` (0.187) is already a dependency. No new dependencies are expected.
- **Registry.** A folder `src/prototypes/<id>/` with an `index.ts` that default-exports a `PrototypeManifest` (see `src/prototypes/manifest.ts`) is discovered automatically. `category` is free text; "Games" does not exist yet and needs no setup.
- **Window frame.** `useWindowFrame()` (`src/os/WindowManager/WindowContext.tsx`) gives the content area's `width` and `height` in CSS pixels, plus `visible` (false while minimised) and `focused`.
- **Frame loop.** `useFrameLoop(tick, active)` (`src/hero/useFrameLoop.ts`) calls `tick(dt, elapsed)` every animation frame while `active`, with `dt` capped at 0.05s.
- **three.js precedent.** `src/prototypes/hero-exploded/` shows the house pattern: a `scene.ts` exporting a `createRig(host, config)` that returns `{ resize, render, dispose }`; a React component that creates it once, falls back to a message if WebGL is unavailable, and caps device pixel ratio at 2.
- **Reduced motion.** `src/motion` exposes the user's preference, including the "force reduced motion" switch in the tuning panel.

## 4. Approaches considered

**A. Real 3D, characters built in code (chosen by the owner).** three.js, each character assembled from simple faceted shapes with flat shading and animated in code. Every character is original, there is nothing to license, and a new enemy is a new recipe of parts. Trade-off: more work per character than a drawing, and the look is limited to blocky shapes, which is the look wanted.

**B. Flat 2D drawn to look low-poly.** Faster to get moving. Rejected: the characters become flat pictures and lose the chunky 3D charm of the references.

**C. Real 3D with ready-made model files.** Potentially the richest look. Rejected: sourcing or generating models, licence checks for a public repo, larger downloads, and a slow loop every time a character changes.

## 5. Decisions made by the owner

- Build this game first, ahead of the other game ideas pitched.
- Finished games to play, not game-feel studies.
- Core play as described in section 1: top-down-ish third-person view, 2 or 3 lanes, a small soldier, enemies coming down, shoot enemies and shoot crates for upgrades.
- The lawn-defence influence is tone and character design only.
- Low-poly character design like the references in `_scratch/character ideas`; real 3D, built in code.

## 6. Design

### 6.1 Theme and cast

Working title: **Appliance Defiance**. The household appliances have had enough and are marching up the garden path. One small soldier with a very large moustache stands in their way.

Appliances are chosen because they are naturally made of boxes, they are funny with stubby legs and cross little faces, and nobody else's characters look like them. The theme is a costume: enemies are data (section 6.6), so a different cast is a change of recipes, not of the game.

Nobody is hurt. The soldier fires suction-cup darts. A defeated appliance pops apart into its blocks, which bounce and fade.

| Character | Role | Behaviour | Look |
|---|---|---|---|
| **Sarge** | The player | Runs on the spot, fires up his lane | Green helmet too big for his head, huge blond moustache, stubby limbs |
| **Toaster** | Basic enemy | Walks straight down its lane | Two slices of toast that jump when it is hit |
| **Fridge** | Tank | Slow, takes many hits | Tall, door swings open when defeated |
| **Robot vacuum** | Fast enemy | Quick, weak, switches lane now and then | Flat disc, spinning brushes, tiny angry eyes |
| **Microwave** | Shooter | Stops part-way down and lobs popcorn down its lane; the player dodges by changing lane | Door glows before each shot, as the warning |
| **Kettle** | Rusher | Slow at first; once damaged it whistles and speeds up | Steam puffs from the spout |
| **Washing machine** | Boss | Fills the road, has a health bar, throws socks down lanes it signals first | Drum spins faster as it loses health |
| **Buddy** | Helper (upgrade) | A smaller recruit who stands beside Sarge and fires for a while | Same build as Sarge, no moustache yet |

### 6.2 Character style

Taken from the four references:

- **Proportions.** Head about 40% of total height. Short thick limbs, block hands and feet, no fingers. Characters are about two heads tall.
- **Surfaces.** Flat shading, visible facets, no textures. Shapes are boxes and low-segment cylinders, with corners chamfered where it helps a silhouette.
- **Faces.** A few dark blocks: dot or slit eyes, block eyebrows for mood, a block nose. One bold feature per character (moustache, helmet, toast).
- **Colour.** Bright, saturated, one main colour per character plus one accent, so each reads at a glance from above.
- **Light.** One directional light and a soft ambient fill, so facets read clearly. A soft round shadow blob under each character, not real shadow maps.
- **Movement.** All in code: a bouncy walk with swinging arms and legs, a squash when hit, a brief white flash on damage, a pop into blocks on defeat. Each enemy type has one signature movement (the toast jumps, the door glows).

Characters are built by a small set of part-builder functions (head, torso, limb, face block) so that a new character is a short recipe.

### 6.3 View and playfield

```
┌───────────────────────────┐
│ Level 1 · Wave 3/6  ♥♥♥  1240 │   HUD (DOM, over the canvas)
│        ╱   │   │   ╲       │
│       ╱ 🍞 │   │ 🧊 ╲      │   far end: enemies appear
│      ╱     │[📦]│     ╲     │   crate with its hit count
│     ╱  🍞  │   │      ╲    │
│    ╱       │ · │       ╲   │   darts
│   ╱        │ · │        ╲  │
│  ╱         │🪖 │         ╲ │   Sarge, near the bottom
└───────────────────────────┘
```

- The camera sits behind and above Sarge, tilted to look up the road, so characters are seen from a three-quarter angle and the road narrows with distance. Sarge stays near the bottom of the view.
- The road and its scenery (grass verges, garden bits) scroll towards the camera so Sarge appears to run forwards. Enemies move down the road faster than the scenery; crates move with the scenery.
- Three lanes.
- The playfield is portrait. The window opens at about 460 × 760. In a wider window the playfield stays portrait and centred, with scenery filling the sides; it never stretches. Minimum playable size is left to the builder.

### 6.4 Rules

**Steering.** Sarge is always in one of the three lanes. A steer input moves him one lane, with a quick slide (about 0.12s) during which he counts as being in the lane he is moving to. Inputs given during a slide are remembered (one deep).

**Firing.** Sarge fires up his own lane automatically at a steady rate. A dart hits whichever enemy or crate in its lane is nearest to Sarge and is used up.

**Enemies and crates in the same lane.** They do not block each other. Enemies are faster than crates, so an enemy that catches a crate hops over it and carries on. While the enemy is behind the crate, the crate takes the darts; once it is in front, the enemy does. This is deliberate: a crate is briefly cover for whatever is behind it, which is part of deciding whether to shoot it.

**Enemies.** Each has health, speed and a behaviour. An enemy that reaches Sarge's line costs one heart and is removed, whichever lane it is in. Popcorn and socks cost a heart only if they land in Sarge's lane.

**Hearts.** Three. After losing one, Sarge blinks and cannot be hurt for about 1.5s. At zero the run ends.

**Crates.** A crate shows its remaining hit count as a number on its face. Shot open, it gives its upgrade at once. A crate that reaches Sarge's line unopened is lost and does no harm. Crates and enemies are never placed so that a crate hides an enemy behind it in the same lane at spawn.

**Upgrades.** The crate's colour and icon say what is inside before it is opened.

| Upgrade | Effect | Limit |
|---|---|---|
| Rapid fire | Fire rate up one step | 4 steps |
| Double dart | One more dart per volley, side by side in the same lane | 3 darts |
| Buddy | A helper stands in a neighbouring lane and fires for 15s, following when Sarge moves | One at a time; a second crate resets the timer |
| Heart | Restores one heart | Max 3 |

Rapid fire and double dart last until the end of the run.

**Levels and waves.** Three levels to begin with, each about two minutes: five or six waves, then the washing machine at the end of level three. Levels one and two end with a larger mixed wave. A wave is a scripted list of what appears, in which lane, and when; level data is plain data in its own file. New enemy types are introduced one at a time: toaster first, then vacuum, fridge, kettle, microwave.

A wave is over when everything in its script has appeared and none of its enemies are left on the road. The next wave starts after a short breather (about 2s). Waves never overlap, so the HUD's "Wave 3/6" is always true. Every ordinary enemy reaches Sarge's line eventually: the microwave stops, lobs three bags of popcorn, then walks on down.

**The boss.** The washing machine is the last wave of level three. It stands across all three lanes near the far end and does not advance, so darts from any lane hit it. It throws socks down lanes it signals first, and at set points in its health it lets out a few toasters. The level ends when its health reaches zero. There is no time limit.

**A run.** A run is all three levels in order. Rapid fire and double dart carry from level to level. One heart is restored between levels. After game over, "Play again" starts a new run from level one with the score at zero, so the best score is the best single run.

**Score.** Points per enemy by type, a bonus for each heart left at the end of a level. The best score is saved in the browser.

**Screens.** Title (name, "Play", controls, best score), playing, paused, level cleared, game over, and you win. Every screen can be driven by keyboard.

### 6.5 Controls

| Input | Action |
|---|---|
| ← / → or A / D | Move one lane |
| Click or tap on the left or right half of the playfield | Move one lane that way |
| P or Esc | Pause and resume |
| Enter or Space | Confirm on menus |
| M | Mute |

The game pauses itself when its window is minimised or loses focus, and shows the pause screen so the player resumes on purpose. Keyboard input is taken only while the game's window is focused.

### 6.6 How it is put together

Three layers, each knowing nothing about the one above it:

1. **Simulation** (plain TypeScript, no React, no three.js). Holds the whole game state and one function that advances it by a fixed step given the player's input. All randomness comes from a seeded generator held in the state, so the same seed and inputs always give the same game. It emits a list of events each step (dart fired, enemy hit, crate opened, heart lost) for the layers above to react to. This is where every rule in 6.4 lives, and it is fully unit-testable.
2. **Renderer** (three.js). Follows the `createRig` pattern from `hero-exploded`: build once, `resize`, `render(state, alpha)`, `dispose`. It owns the scene, the character builders and all visual animation. It reads simulation state and events and never changes them.
3. **Shell** (React). Hosts the canvas, draws the HUD and screens as DOM over it, gathers input, runs the loop, plays sound, and saves the best score.

**Loop.** `useFrameLoop` drives it, active only while the window is visible, focused and the game is in the playing state. Real time is fed into an accumulator and the simulation advances in fixed steps of 1/60s; the renderer draws between steps using the leftover fraction so movement is smooth on any display.

**Data.** Enemy types, upgrade types and levels are tables in their own files. Every tunable number (speeds, fire rates, health, timings, camera angle) lives in one config file, with no numbers buried in logic.

**Sound.** Short effects made with the Web Audio API (dart, pop, crate open, heart lost, level cleared), no audio files, no music in this build. Sound starts only after the player's first input, and there is a mute control whose setting is saved.

**Performance.** Geometries and materials are shared between characters of the same type. At most about 40 enemies and 60 darts exist at once; the wave scripts stay within that. Device pixel ratio is capped at 2. Everything is disposed when the window closes.

**Reduced motion.** With reduced motion on, screen shake, flashes and the block-burst on defeat are replaced by a simple fade. The game itself still moves, because movement is the game.

**No WebGL.** A plain message in place of the game, as the hero prototypes do.

**Where it lives.** `src/prototypes/appliance-defiance/`, with a manifest in category "Games". Anything a second game will obviously need again (the fixed-step loop helper, the seeded random generator) may go in `src/game/`; nothing else is generalised until a second game asks for it.

## 7. Build order

Each step ends with something the owner can open and play, and is reviewed before the next begins.

1. **First playable.** The road, three lanes, Sarge, the toaster, auto-fire, steering, hearts, pause, and an endless stream of toasters. Characters are in their real style from the start, because the look is half the point.
2. **Crates and upgrades.** The four upgrades, including Buddy.
3. **The cast.** Vacuum, fridge, kettle, microwave, and the washing machine boss.
4. **The whole game.** Three levels of scripted waves, score and best score, all screens, sound.

## 8. Checking the work

- Simulation rules get unit tests, written first: steering and its input memory, dart hits, crate opening and each upgrade's effect and limit, each enemy behaviour, heart loss and the safe period after it, wave scripts running to completion, win and lose, and that the same seed gives the same game.
- Look, feel and humour are checked by playing in OZ after each step.
- Each step also checks: the game pauses when minimised or unfocused; it plays at the same speed on a throttled frame rate; `npm run build` and `npm test` pass.

## 9. Constraints

- Strict TypeScript. No new dependencies unless the builder finds a clear need.
- No asset files of any kind in the game. Nothing from `_scratch/` is copied into `src/`; that folder is reference only and is not in the repo.
- Size against the window (`useWindowFrame`), never the browser viewport.
- Target 60 frames per second on an ordinary laptop.

## 10. Left to the builder

- File and function names inside the game's folder.
- Exact numbers: speeds, health, fire rates, points, wave contents, camera angle and field of view. The values in this document are starting points to be tuned by playing.
- Exact colours and block layouts of each character, within 6.2.
- The scenery beside the road.
- How the sound effects are synthesised.
- The minimum window size, and what is shown below it.
- Whether shared helpers go in `src/game/` now or stay in the game's folder.

## 11. Open to the owner's taste

These are the designer's calls most likely to be a matter of taste. Any of them can change without changing the structure:

- The appliance theme and the name "Appliance Defiance".
- Suction-cup darts and enemies popping into blocks, in place of anything more violent.
- Three hearts, three levels, one boss.
- A lost run restarts from level one, not from the level you were on.
- Enemies hop over crates, and a crate shields whatever is behind it.
- Sound effects but no music.
