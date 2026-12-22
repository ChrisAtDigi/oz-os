# SnakeSnake — Design

**Status:** approved by the owner, 18 December 2026
**Date:** 18 December 2026
**Where it lives:** an OZ game prototype (replaces the "coming soon" placeholder in `src/prototypes/snake-game/`)

## 1. Intent

A snake game for OZ's Games shelf with two ways to play, chosen on the title screen:

- **Classic** plays as close as we can to the classic mobile-phone snake game: grid, steady pace, eat a dot, grow, don't hit the wall or yourself.
- **Wild** is the big swing: the snake explores dark caves with only its own glow to see by, eating glowing bugs to keep its light alive and growing a body that lights the way behind it, hunting for the way down to the next, deeper cave.

It will be played by the owner's daughters on a Samsung Android phone and an iPad (a game hub comes later), as well as on desktop OZ.

## 2. Decisions made by the owner

- Name: **SnakeSnake**. Title screen asks: Classic or Wild.
- Classic: as close to the original phone version as possible *in how it plays*.
- Wild: a limited view of the world; move round walls and objects in a cave, finding food in the dark (reference: `_scratch/game ideas/SnakeSnake/`, a top-down pixel dungeon GIF with a pool of light, faintly remembered explored ground, obstacles and an on-screen arrow pad; for ideas only).
- **Light is fuel:** the snake's glow slowly fades; eating glowing bugs brightens it.
- **The body glows:** each segment lights a little around it, so a longer snake leaves a longer trail of light.
- **Caves with an exit leading deeper**, each bigger and darker.
- **On the way down the snake keeps some length**: it squeezes through the crack and arrives about half as long.
- **Camera: from above, slightly tilted**, following the snake.
- **Build approach: one game, two modes** on one shared snake simulation and one renderer; **Classic is built first.**
- **Wild's snake always keeps moving**, like Classic; it stops only after bumping a wall, and the glow keeps fading while stopped.

## 3. Goals, non-goals, anti-goals

**Goals**
- Classic feels right: crisp grid turning, steady rhythm, honest collisions, "one more go".
- Wild's dark is the hook: steering by your own glow, the trail of light behind you, the relief of finding a bright bug or the open crack.
- Works well on touch (phone and iPad) and keyboard.
- The same look as our other games: low-poly 3D, cel shading, ink outlines, posed on twos, hand-drawn effects made in code.

**Non-goals (this build)**
- Multiplayer, online leaderboards, loot or shops.
- The critters in the dark (a later step; see 9).

**Anti-goals**
- **Copying the original phone game's look**: no copy of its pixel font, screen layout, creature art or name. Classic gets our own blocky take on a monochrome LCD.
- **Cheap deaths in the dark**: in Wild you must never die from something you could not see.
- **Scary for young players**: the dark is cosy and mysterious, not horror. No jump scares.

## 4. Approaches considered

1. **One game, two modes** (chosen): one tested grid simulation drives both modes; one three.js renderer draws both; Classic is a configuration (fixed board, lights on). Every rule written once; new ideas can appear in either mode. Costs a little more than a quick 2D Classic.
2. **Two separate games behind one menu** (2D Classic, 3D Wild): Classic soonest, but two sets of snake rules to keep in step and Classic would not share the look.
3. **Build on Chomp Run's engine**: has mazes, fog and glow, but moves a freely rolling orb, not a grid-stepping snake; we'd fight it. Its maze-making *idea* may still be borrowed for caves.

## 5. Design

### 5.1 Shared snake rules (both modes)

- The world is a grid. The snake moves one cell per **tick**. In **Classic** it jumps a whole cell per tick, as the original did (designer's call, from "as close to the original as possible"). In **Wild** it is drawn gliding smoothly between ticks; "posed on twos" applies to its wiggle, blinks and effects, not to the glide.
- **Camera**: Classic shows the whole board, tilted slightly, and does not move. Wild follows the snake, tilted slightly (the owner's choice applies to Wild; Classic shows the whole board as discussed).
- **Where it is played**: inside its OZ window for now, laid out to fit any size from a phone in portrait to a maximised desktop window, with safe-area insets respected (designer's call). Full-screen play on the phone and iPad is the games hub's job, later.
- Turning: arrow keys / WASD, swipes, or the on-screen arrow pad (5.6). One queued turn is remembered between ticks (two quick presses make an L-turn across two ticks). Reversing straight back into the neck is ignored.
- Eating food in the head's cell grows the snake by one segment (the tail stays put for a tick).
- The game pauses when its window loses focus or is hidden, and from a pause button.

### 5.2 Classic

- A fixed rectangular board (starting size about 20 × 13 cells, builder to tune for portrait and landscape), walled all round. Lights on; no darkness.
- Start: a short snake (4 segments) moving right.
- One dot on the board at a time, placed on a free cell.
- **Bonus critter**: after every 5 dots a critter appears for a short time; eating it scores more the quicker you reach it. Its look is ours.
- **Hitting a wall or your own body ends the game** (one life, as the original).
- **Speed level 1–9** chosen before starting; a higher level ticks faster and scores more per dot.
- **Look**: our own blocky monochrome-LCD take in 3D: a pale green-yellow board, dark chunky blocks for snake, dots and walls, a faint pixel-grid texture, score top left and speed level top right. Still cel-shaded with ink edges so it belongs with the others.
- Best Classic score saved per speed level.

### 5.3 Wild — one cave

- A cave is **generated fresh** (seeded) as winding tunnels opening into chambers, with rock walls and obstacles. Every open cell is reachable.
- **Movement** (owner's decision): the snake always keeps moving forward, as in Classic; the player steers. There is no deliberate stop. It stops only after a bump (below) until a new direction is chosen.
- **The snake's glow**: the head lights cells within a radius. The radius slowly fades with time, **including while stopped after a bump**, so stopping is never a free rest. It has a floor of about 1 cell (nearly blind, never fully dark).
- **Glow-bugs**: many small (small light boost, 1 point, +1 length) and a few big ones (big light boost, more points, +1 length), scattered through the cave. Bugs glow faintly, so a bug just outside your light can be glimpsed.
- **Glowing body**: each segment lights a small patch around itself.
- **Remembered ground**: cells you have seen stay drawn as a faint sketch (outline only, no colour) after the light leaves them.
- **Hearts**: 3, refilled at the start of every new cave (changed 2026-12-22; they used to carry over). One heart-bug in every cave from cave 2 gives one back (never above 3).
- **Bumping a wall or rock** costs a heart and the snake **stops**, waiting for a new direction (moving into the wall again does nothing). No cheap deaths.
- **Biting your own body** costs a heart; the bitten-off part of the tail falls away (designer's call, so the snake is free to move on).
- No hearts left ends the run.

### 5.4 Wild — the way down

- Each cave hides a **crack** in the floor. It is **sealed until you have eaten enough bugs in that cave** (starting at 5, rising with depth). Sealed, it is a dull crack seen only when lit; once open it glows brightly enough to be seen through the dark from anywhere, so the hunt becomes a dash.
- Entering the open crack **squeezes** the snake through: it stretches thin, the camera follows it down, and it pops out in the next cave **half as long (rounded up, minimum 3)**. The lost segments are banked as points.
- Each deeper cave is bigger, its glow fades a little faster, the seal needs more bugs, and the tick speeds up slightly.
- **New things with depth** (starting points, builder to tune): puddles that slow the snake (cave 3+); crystals that stay lit once brushed past (cave 5+).
- **Score**: bugs eaten, banked length from squeezes, and a bonus for each cave reached. Best score and deepest cave saved.

### 5.5 Title screen and HUD

- Title: the name, two big cards (Classic, Wild), best scores on each. Classic asks for the speed level.
- Classic HUD: score, speed level.
- Wild HUD: hearts, score, cave number, bugs needed to open the crack (e.g. "3 / 5"), and a light gauge.
- Game-over screen: score, best, cave reached (Wild), play again, back to title. Confirm keys are ignored for a moment after game over so a frantic tap doesn't skip it.

### 5.6 Controls

- Keyboard: arrows / WASD to turn, P or Escape to pause; keys only while the window is focused and without modifier keys.
- Touch: swipe anywhere to turn; plus an optional on-screen arrow pad (on by default on touch devices) for younger players. `touch-action: none` on the game area only.

### 5.7 Look

- Low-poly 3D, cel shading (toon bands), ink outlines, posed on twos, hand-drawn sprite effects drawn in code, as in Appliance Defiance; nothing from `_scratch/` is copied or traced, and no asset files are added.
- **The snake**: chunky rounded low-poly segments tapering to the tail, a cartoon head with big eyes and a flicking tongue, a warm glow (Wild).
- **Glow-bugs**: little firefly-like creatures that bob and blink.
- **Wild cave**: deep blue-violet rock in the dark, warm gold light pools; remembered ground as pale sketch lines; the open crack a bright seam.
- Effects: a "gulp" puff on eating, a bonk star on hitting a wall, a squeeze stretch and pop on the way down, sparkles when the crack opens.

### 5.8 Data and structure

- Same architecture as Appliance Defiance: a pure, deterministic simulation advanced in fixed ticks with seeded randomness and unit tests written first; a three.js renderer (`createRig` with `resize`, `render`, `dispose`); a React shell for input, loop, HUD and screens.
- The simulation knows nothing about modes beyond a configuration (board vs cave, walls deadly vs bump, light on/off).
- Best scores in localStorage under `oz.snakesnake.*`, errors swallowed.

## 6. Build order

Each step ends playable and is reviewed before the next.

1. **Classic**: shared snake rules, the Classic board, dots, bonus critter, speed levels, title screen, HUD, best scores, controls including the arrow pad, the look.
2. **Wild caves and dark**: cave generation, the glow and its fading, glow-bugs, glowing body, remembered ground, hearts, bumps and bites.
3. **Going deeper**: the sealed crack, opening, the squeeze, depth scaling, scoring and best depth.
4. **Depth features**: puddles and crystals.

## 7. Left to the builder

- All numbers (board size, tick speeds, light radii and fade rates, bug counts, cave sizes, seal counts), as starting points to tune by playing.
- How darkness is drawn, as long as it is smooth, cheap on a phone GPU and shows the remembered sketch.
- The cave generation method.
- The snake, bug, critter and cave model designs, within the style.

## 8. Constraints

- Public repo: no secrets, no asset files, no real brand names, nothing from `_scratch/`.
- Must run smoothly on a mid-range Samsung Android phone and an iPad (Safari): watch draw calls, per-frame allocations and texture sizes.
- Reduced motion respected: no fast flashing, gentler camera.

## 9. Later

- **Critters in the dark** (deeper caves): things you only see when they enter your light.
- Gates and Fences and the games hub for the owner's daughters are separate projects.
