# Mine Runner (working title) — Design for the first browser slice

**Status:** approved by the owner, 18 December 2026
**Date:** 18 December 2026
**Where it lives:** an OZ game prototype on the Games shelf; **not** part of the future kids' games hub.

## 1. Intent

A 2D side-scrolling action roguelite in the Dead Cells mould (fast, tight combat; runs end in death; a fresh layout each run; some progress kept between runs), with the complete ridiculousness the owner loves in Dungeon Crawler Carl: humour everywhere, loads of loot, level progression, skills, gear, weapons and mobs.

This document covers the **first browser slice**: enough to prove the combat feels tight and the jokes land. If the game outgrows OZ it may move to Unity or Godot later; the design carries over.

## 2. Decisions made by the owner

- Play style: Dead Cells-like roguelite Metroidvania, side-scrolling.
- Inspiration: Dungeon Crawler Carl's ridiculousness, humour, loot, progression, skills, gear, weapons and mobs. **Our own world and cast**: nothing from the books (characters, names, places, story, particular inventions) is used, and the game must not be recognisably that series under another name. The repo is public.
- Audience: **the owner and older players.** Sharper humour, more bite. Kept out of the kids' hub.
- Lives inside OZ for now; build a browser slice first.
- Look: **our house style turned sideways**: low-poly 3D characters, cel shading, ink outlines, posed on twos, comic effects (impact stars, burst words, speed lines), side-on camera.
- Premise: **you wake in a cave, no memory, wearing a tuxedo** for no known reason. You step out into old abandoned mining tunnels. Near the start lies a random starting weapon (as Dead Cells' first room). The mine is full of gigantic creatures: dog-sized ants, cow-sized moles and so on.
- The voice: **the mine's old safety announcement system**: crackly loudspeakers on the tunnel walls, still running the mining company's cheerful safety programme decades after everyone left; it hands out "Safety Achievements" and describes loot in company-speak.
- What you keep: **both, with limits**: scrip unlocks new things at the Company Store; a few capped Employee Benefits from a rarer currency; within a run you level up and pick skills, reset on death.
- Story: every death returns you to the same starting cave, **unexplained and confusing**; the goal is simply to find a way out of the mine.
- Build approach: **our own platformer engine** (hand-tuned tile-based movement), drawn with three.js in the house style.

## 3. Goals, non-goals, anti-goals

**Goals**
- Movement and combat that feel tight: responsive, readable, with weight on hits.
- Funny on every screen: the announcer, item text, achievements, mobs, the tuxedo.
- A loop that pulls you back: die, spend scrip, see something new next run.

**Non-goals (this slice)**
- More than one zone, bosses, a real ending, touch controls, sound, a name.

**Anti-goals**
- Anything recognisably from Dungeon Crawler Carl.
- Floaty or slippery controls.
- Unfair hits: every enemy attack has a visible warning (a "tell").
- Gore and cruelty for its own sake: the bite is in the jokes; violence stays cartoonish (splats, knockouts, burst words).

## 4. Approaches considered

1. **Our own platformer engine** (chosen): a small, tested, deterministic platformer core (tile collision, hand-tuned movement) drawn with three.js. Tight feel comes from hand-tuning; fits how the other OZ games are built and tested.
2. **The physics engine OZ already has (matter-js)**: faster to start, but physics-engine characters feel floaty; the time saved goes into fighting it.
3. **Phaser for logic, three.js for drawing**: tilemaps and simple physics come free, but it is a second large engine alongside three.js, heavier, with two ways of doing everything.

## 5. Design

### 5.1 The run

- **The starting cave** is the hub between runs: where you wake, the **Company Store** (a rusty vending machine), a noticeboard of achievements, and the tunnel mouth.
- **The starting weapon**: just outside the cave, a weapon lies on an old workbench, picked at random from the unlocked starting weapons (with the "better choice" benefit, two lie there and you pick one).
- **The Upper Workings** (the slice's one zone): about 8–12 rooms assembled per run from hand-built room pieces (shafts, galleries, rail tunnels, collapsed chambers, ladders), seeded, so the layout differs every run but every room is designed by hand. The zone ends at an old **lift shaft** whose cage is stuck: the end of the slice ("Lift out of service. We apologise for any inconvenience." The announcer is delighted you got this far).
- **Death** returns you to the cave, waking again, the tuxedo still spotless. Run levels and skills are lost; scrip is kept.

### 5.2 The hero

- In a tuxedo with a bow tie; low-poly, cel-shaded, inked. The suit never gets dirty (a running gag).
- **Moves**: run, variable-height jump (hold for higher), coyote time (jump just after leaving a ledge), jump buffering (a jump pressed just before landing still happens), wall-slide is **not** in the slice, a **dodge roll** with brief invulnerability and a short recharge, drop through thin platforms, climb ladders.
- **Health** bar; one **healing flask** per run (refilled at the cave).
- **Hit pause**: a split-second freeze when a hit lands, both ways; a light screen shake (off under reduced motion).
- **Combat**: a main weapon (attack button, with a short combo) and a secondary slot (throwable or gadget, with charges or a recharge).

### 5.3 Weapons and loot (slice)

- **Starting weapons** (4 to start, more unlocked at the store): pickaxe (slow, heavy, 3-hit combo), rusty shovel (wide sweep), lantern on a chain (reach, sets things alight), and one more of the builder's design in the same spirit.
- **Secondaries**: thrown hard hat (comes back), a stick of dynamite (big blast, **hurts you too**), a safety whistle (stuns nearby mobs).
- **Loot** drops from mobs and crates: new weapons and secondaries with small random modifiers, each with a company-speak description from the announcer ("Shovel, rusty. Approved for light digging and moderate self-defence. Tetanus not included.").
- **Levelling within a run**: kills give experience; each level offers a choice of **three skills** (passives with silly names and real effects, for example "Aggressive Networking": +damage to the last thing that hit you). Reset on death.

### 5.4 The creatures (slice)

All gigantic, funny-looking, and dangerous; every attack has a tell of at least about 0.4s.
- **Dog-sized ant**: comes in groups, skitters, lunges with a bite after rearing up.
- **Cow-sized mole**: tanky; burrows, travels under the floor as a moving mound of dirt, and erupts beneath you (the mound and a rumble are the tell).
- **A third of the builder's choice** in the same spirit (for example a giant cave cricket that leaps across rooms), so the slice has three kinds.

### 5.5 The safety announcement system

- Shown as a crackly subtitle banner with a small loudspeaker icon (no voice audio in the slice), triggered by events: waking up, picking up items, kills, near-deaths, deaths, achievements, returning to the cave ("Welcome back, valued employee. Your attendance record is exemplary."), the tuxedo ("Reminder: formal wear is not approved personal protective equipment.").
- **Safety Achievements** for absurd things (about 15 in the slice), each with a title and a line of corporate praise, some awarding the rare currency.
- Lines never repeat too often; a pool per event, picked by the seed.
- Never explains why you keep waking in the cave.

### 5.6 What you keep (meta progression)

- **Scrip** (the mine's old pay tokens) drops from mobs and crates and is kept on death. Spent at the **Company Store** to unlock new weapons, secondaries and skills into the random pool.
- **Safety Bonus tokens** (rare: some achievements, a tough optional fight) buy **Employee Benefits**, each capped: an extra healing flask (to 3), more maximum health (3 ranks), and a choice of two starting weapons instead of one.
- Saved in localStorage under `oz.mine.*`, errors swallowed.

### 5.7 Look and camera

- Side-on camera with slight perspective, following the hero with look-ahead in the direction of travel and a little vertical damping.
- Rooms built from chunky low-poly blocks: timber supports, rails, ore seams, hanging lanterns, loudspeakers on posts; a darker parallax layer behind.
- Comic effects: impact stars, burst words ("THWACK!", "CRUNCH!"), speed lines on the roll, dust on landing, posed on twos for attacks and hits.
- Reduced motion: no screen shake, gentler effects, no flashing faster than about 3 times a second.

### 5.8 Controls

- **Keyboard**: A/D or arrows to move, W / Up / Space to jump, S / Down to drop through or climb down, J attack, K secondary, L or Shift dodge, E interact, F flask, P / Escape pause. Keys only while the window is focused.
- **Game controller** via the browser's Gamepad API (standard layout).
- Touch: not in the slice.

### 5.9 Data and structure

- Same architecture as the other OZ games: a pure, deterministic simulation at a fixed 60 steps a second with seeded randomness and unit tests written first; a three.js renderer (`createRig`); a React shell for input, loop, HUD and screens.
- Room pieces defined as text grids in code; weapons, secondaries, skills, mobs, achievements and announcer lines in tables; every number in config.
- The manifest marks the game as for older players, so the kids' hub can leave it out.

## 6. Build order (slice)

Each step ends playable and is reviewed before the next.

1. **Movement**: the platformer core (collision, run, jump, coyote time, buffering, roll, ladders, thin platforms), a few test rooms in plain blocks, the camera.
2. **Combat**: health, a weapon with a combo, hit pause, the ant, a secondary.
3. **The run**: room pieces assembled per run, the other two creatures, loot drops, levelling and skills.
4. **The loop**: the starting cave, the starting weapon bench, death and waking, scrip, the Company Store, Employee Benefits, saves.
5. **The voice**: the announcer banner, line pools, achievements.
6. **The look**: the tuxedo hero, the creatures, the mine, the comic effects.
7. **Review and fixes.**

## 6a. Designer's calls after the builder review

- **How rooms connect:** as Dead Cells, the room pieces join into **one continuous level** the camera scrolls through (no screen transitions). A main route runs from the cave mouth to the lift shaft, with one or two side branches holding loot or the optional fight. You can go back through rooms you have passed; enemies you killed stay dead for the run. No map in the slice.
- **Window:** opens **filling the workspace** (`startMaximized`). The camera shows a fixed height of about 11 tiles; wider windows show more of the mine sideways, narrower ones less, down to a minimum aspect where the view letterboxes rather than squeezing.
- **Closing the window or reloading mid-run** ends the run as if you died: scrip and unlocks are kept (they are saved as they are earned), the run itself is not resumed.
- **The tough optional fight** is an **elite**: a bigger, tougher version of one of the creatures (for example "the Foreman", a mole in a hard hat) with one extra attack, not a new boss.
- **Humour limits (owner's decision):** the announcer swears and its own system bleeps it out (drawn as a censor bar, "Employee is a complete ████"); the swear words themselves never appear in the code or text. Jokes about workplace accidents and death are fair game (it is the premise). Off-limits: slurs, real companies or brands, real-world tragedies, and self-harm jokes.
- **Older-players marker:** the prototype manifest gains an optional `audience?: 'all' | 'older'` field; this game sets `'older'` so the future kids' hub can leave it out.

## 7. Left to the builder

- All numbers (speeds, jump heights, timings, damage, health, drop rates, prices), as starting points to be tuned by playing.
- The room pieces, the fourth starting weapon, the third creature, the skill list, item modifiers.
- Model designs within the house style.
- The first draft of all announcer lines, item descriptions and achievements, sharp but not hateful.

## 8. Open to the owner

- The game's name.
- A read of the announcer lines and achievements once drafted, for tone.

## 9. Later (not this slice)

More zones and their creatures, bosses, Metroidvania abilities that open new paths in later runs (for example a grappling line from an old winch), the tuxedo mystery's clues, sound, touch controls, a way out.
