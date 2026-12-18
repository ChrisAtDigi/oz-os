# Appliance Defiance: Endless Run — Design

Date: 18 December 2026
Status: draft, awaiting the owner's approval. Section 9 lists the designer's calls made after a builder review.
Builds on: `docs/superpowers/specs/2026-12-18-lane-game-design.md` (the original design; build steps 1 and 2 and the first pass of the hand-drawn look are done on branch `lane-game-step-1`). Where this document and that one disagree, this one wins. Everything not mentioned here (controls, window behaviour, simulation/renderer/shell split, fixed steps, seeded randomness, no asset files, reduced motion) stays as that document says.

"Owner's decision" marks what the owner said. Everything else is the designer's proposal.

---

## 1. Intent

The game as built gets easy once the upgrades are collected: every upgrade lasts the whole run and they max out in about a minute, after which nothing new happens. This redesign turns the game into one endless run for a high score that keeps getting harder, with a journey through changing scenery, a larger cast of appliances (some of which fire back), and more kinds of upgrade.

## 2. Decisions made by the owner

- One endless run for a high score; no fixed number of levels and no "you win" screen.
- The scenery changes as the run goes on, to show progress.
- Upgrades are kept for the whole run while the game gets progressively harder.
- Taking damage costs a small amount of health **and** removes the most recently received upgrade.
- A health bar replaces the hearts, in the spirit of the bars in `_scratch/ui ideas`.
- Cast: toaster, kettle, vacuum, microwave, fridge, blender. The washing-machine boss is not in this plan.
- The first enemies are toasters and kettles together.
- A destroyed kettle explodes and damages an area. If it is destroyed close to Sarge, Sarge takes damage too.
- Some appliances fire projectiles; Sarge avoids them by changing lane.
- More upgrade variety: different weapons and abilities.
- The journey: garden path → suburban street → junkyard → appliance showroom → factory, then round again, harder.
- Next phase, **not this one**: a character-select menu in a card-game style (`_scratch/menu ideas`), in the same low-poly look with 2D effects.
- Also next phase, planned together with the menu (owner's decision, 18 December 2026): loot. Coins and diamonds (`_scratch/element ideas`) are collected by running over them in their lane; destroyed appliances (and bosses, which return for this) drop loot into their lane. Loot is kept between runs and spent in the character menu on permanent upgrades, purchases and other options. This replaces "nothing carried between runs except the best score" once that phase is designed.

## 3. Goals, non-goals, anti-goals

**Goals**

1. A run that stays tense for as long as the player survives: each stage adds something new, and the loop after stage 5 keeps raising the pressure.
2. Every new appliance has one clear behaviour the player learns on sight.
3. Every source of damage is announced before it lands.
4. Getting hit matters twice (health and power), so dodging is always worth it.
5. The best score is saved in the browser.

**Non-goals**

- Character select, menus beyond the existing screens, a boss, music, a shop or anything carried between runs except the best score.
- Shooting projectiles out of the air.
- A phone layout.

**Anti-goals**

- Damage the player could not have seen coming: an unannounced projectile, or a kettle blast that reaches further than its warning shows.
- A run that becomes trivial at any point, or impossible within the first two stages.
- A hit that wipes a long-built set of upgrades in one go.
- Any character, name or look recognisably taken from an existing game.

## 4. Approaches considered

**A. Extend the existing simulation with data tables (chosen).** Stages, enemies, projectiles and upgrades become tables in their own files; the simulation gains generic rules (move, shoot, explode, stack upgrades) that read them. Scenery becomes a set of themes the renderer swaps between. This is the shape the original design already set up ("enemies are data").

**B. A scripted wave per stage, as the original design had.** Rejected: hand-written waves suit a fixed number of levels; an endless run needs spawning that scales by rule.

**C. Rewrite around an entity-component system.** Rejected: six enemy types and a few projectiles do not need it, and it would throw away tested code.

## 5. Design

### 5.1 Health

- Health runs from 0 to 100. The run ends at 0.
- After any hit Sarge cannot be hurt for 1.5s (as now).

| Source | Damage |
|---|---|
| An appliance reaching Sarge's line | 20 |
| A projectile hitting Sarge | 12 |
| A kettle blast with Sarge inside it | 15 |

These are the "smidge" plus upgrade loss; they are starting values for tuning.

### 5.2 Upgrades and losing them

- Every upgrade gained goes on top of a list in the order received. A hit removes the top one and its effect ends at once. A hit with an empty list costs health only.
- Picking up an upgrade already at its limit does nothing and adds nothing to the list (crates do not offer these, as now).
- **Health crate** (replaces the heart crate): restores 30 health, never goes on the list.
- **Buddy**: stays a 15s timed helper and is not on the list.

**Boosts** (as built): rapid fire (up to 4 steps, applies to every weapon), double dart (up to 3 darts, applies to darts only).

**Weapons.** One held at a time: the newest weapon on the list is the one in use. Losing it to a hit brings back the weapon below it, ending at the basic dart.

| Weapon | Behaviour |
|---|---|
| Rubber-band spread | Each volley fires one band up Sarge's lane and one up each neighbouring lane |
| Water blaster | A stream up Sarge's lane that passes through and damages every appliance and crate in that lane, at a lower damage per hit |
| Bomb lobber | Slower fire; a bomb lands at the first target in the lane and damages everything within a small radius, across lanes |

**Abilities.** Stack alongside the weapon; each can be held once.

| Ability | Behaviour |
|---|---|
| Shield bubble | Blocks the next hit completely (no health or upgrade lost), then is used up and leaves the list |
| Magnet | Crates need half as many hits, rounded up |
| Dash | A new key (Shift, or a double tap of a direction) rolls one lane with 0.4s in which Sarge cannot be hurt; 3s recharge |

Crates offer only what can still be used, weighted so health crates appear more when health is low.

### 5.3 The cast

| Appliance | First appears | Behaviour |
|---|---|---|
| Toaster | Stage 1 | Walks straight down (as built) |
| Kettle | Stage 1 | Walks down; once damaged it whistles, steams and speeds up. Destroyed, it explodes: everything within about one lane's width around it (appliances, crates and Sarge) takes damage. A kettle that reaches Sarge's line explodes there: Sarge takes the usual 20 (not 20 plus the blast), and the blast still damages appliances and crates around it |
| Vacuum | Stage 2 | Fast, weak; switches lane now and then, with a short sideways wind-up first |
| Microwave | Stage 3 | Stops part-way down, its door glows, it lobs popcorn down its lane (three times), then walks on |
| Fridge | Stage 4 | Slow and tough; its door opens before it slides an ice cube down its lane |
| Blender | Stage 5 | Stops, spins up with a warning stripe painted down a lane, then sprays that lane for a moment |

**Kettle blast and the player.** The blast's reach is drawn on the road as a ring when a kettle is low on health, so the player can see when shooting it would be too close. A kettle near the line is therefore a real decision: let it reach the line (20 damage) or blow it up nearby (15 damage, but it also clears its neighbours).

**Projectiles.** A projectile always travels straight down its shooter's own lane and hits Sarge only if he is in that lane when it reaches his line. To threaten him, a shooter first sidesteps into the lane Sarge is in (a visible hop, as the vacuum's wind-up), then shows its tell (door glow, door opening, warning stripe painted down that lane) for at least 0.6s, then fires. Destroying a shooter during its tell cancels the shot. Projectiles cannot be shot down.

### 5.4 Stages and the endless loop

- A stage lasts about 75 seconds of play. The stage number and a comic-book burst word ("STAGE 2!") appear as each begins.
- Each stage has a scenery theme and introduces its appliance. From stage 6 the five themes repeat, every appliance can appear, and each lap raises appliance health, speed and numbers and how often appliances shoot.
- Within a stage, appearances speed up as now; between stages the starting rate steps up.
- Spawning stays seeded. New types enter gently: the stage's new appliance appears alone a couple of times before it mixes with the others.

| Stage | Scenery | New appliance |
|---|---|---|
| 1 | Garden path (as built) | Toaster and kettle |
| 2 | Suburban street: kerbs, lamp posts, letterboxes, hedges | Vacuum |
| 3 | Junkyard: tyre stacks, scrap piles, chain-link fence | Microwave |
| 4 | Appliance showroom: tiled floor, display plinths, price tags | Fridge |
| 5 | The factory: conveyor edges, warning stripes, pipes | Blender |
| 6+ | Repeats from 1, harder each lap | All |

**Scenery change.** The new theme's pieces start appearing at the far end of the road and scroll in, so the change sweeps towards the player; sky and fog colours blend over a few seconds. Each theme is built in code from blocks, like the garden.

### 5.5 Heads-up display

Drawn in the game's ink-and-flat-colour style, after the bars in `_scratch/ui ideas` but not copied from them:

```
 (♥)▐████████████▒▒▒░░░▌          1240
 ⚡ ▮▮▮▯  ✦ ▮▮▯  [spread]  🛡     STAGE 3
```

- **Health bar:** a round heart badge with an ink outline and a chunky segmented bar. On a hit the lost part flashes white, then drains away.
- **Upgrade row:** small icons with segment meters for boosts, the current weapon's icon, and held abilities. The newest one (the next to be lost) is marked, so the player knows what a hit will cost.
- **Score and stage** on the right. The best score shows on the title and game-over screens.

### 5.6 Look

All new appliances, projectiles, scenery and effects follow the existing look: low-poly blocks, cel shading, ink outlines, posed on twos, and hand-drawn effects made in code. New effects needed: kettle blast (larger version of the boom with a steam ring), popcorn and ice cube in flight, the blender's spray, a shield bubble pop, and the stage burst word.

### 5.7 Data and structure

- Enemy types, projectile types, upgrade types and stages each live in a table; every number is in config.
- The simulation stays pure, deterministic and fully unit-tested; new rules each get tests written first.
- The renderer picks a model builder and an effect per type from tables.

## 6. Build order

Each step ends playable and is reviewed before the next.

1. **Health and the upgrade list.** Health bar HUD, damage values, the list and losing the newest upgrade on a hit, health crates, saved best score.
2. **Kettles.** The kettle with its whistle, blast, blast ring and damage to everything around; stage 1 becomes toasters and kettles.
3. **Stages and scenery.** The stage clock, burst word, the street theme and the vacuum.
4. **Projectiles.** Shooting and warnings, the junkyard and the microwave.
5. **Weapons and abilities.** Spread, water blaster, bomb lobber; shield, magnet, dash.
6. **The rest of the journey.** Showroom and fridge, factory and blender, and the endless loop.

## 7. Left to the builder

- All numbers, which are starting points to be tuned by playing.
- Model designs of the new appliances and scenery, within the established style.
- How projectiles and effects are drawn.
- Exact crate weights.

## 8. How difficulty is judged

Difficulty rises without a ceiling: every run eventually ends, which suits a high-score game. The target is that a competent player's good run reaches stage 4 or 5, and that a careful beginner survives all of stage 1. This is checked by playing after each build step; there is no automated balance test. The simulation's own rules are unit-tested as before.

## 9. Open to the owner's taste

- The weapons and abilities themselves (5.2), and the dash key.
- Kettle blasts damaging other appliances.
- Stage length of about 75 seconds.
- The vacuum, microwave, fridge and blender behaviours in 5.3.

## 10. Designer's calls after the builder review

- Projectiles travel down the shooter's own lane; shooters sidestep into Sarge's lane before their tell; killing a shooter mid-tell cancels its shot (5.3).
- A kettle reaching the line costs the usual 20, not 20 plus its blast (5.3).
- Difficulty has no ceiling; target a good run reaching stage 4 or 5; balance is judged by playing (8).

## 12. Speed rises with every stage (owner's addition, 18 December 2026)

- From stage 2 on, each stage runs faster: Sarge's running pace (the road's scroll, and so crates and holes coming at him) and the appliances' walking speed both step up at each stage, not only from stage 6.
- Starting values (to tune by playing): road +6% per stage, appliances +8% per stage, both counted from stage 1. The road stops rising at 1.6× so the game stays readable; appliance speed keeps rising with no ceiling (section 8). This stage step replaces the speed part of the lap scaling from 5.4, so the two do not stack.
- Sarge's stride animation speeds up with the road. Warnings (tells) never drop below 0.6s, as before.

## 11. Jump, duck and holes (owner's addition, 18 December 2026, approved)

- **Controls.** Jump: Up arrow, W or Space, or a swipe up. Duck: Down arrow or S, or a swipe down. Both are short timed moves of about 0.6s (not held), so touch works the same. Sarge keeps firing while jumping or ducking and can still change lane during either.
- **Holes.** A hole sits in one lane and scrolls down with the road. Sarge falls in if he is in that lane on the ground when it reaches his line: a normal hit (20 health and the newest upgrade). Appliances ignore holes. Each stage dresses them its own way: garden molehills and puddles (only in the second half of stage 1), street potholes, junkyard craters, showroom trapdoors, factory conveyor gaps. Holes never block all three lanes at once.
- **High and low fire.** Microwave popcorn flies high: ducking avoids it. Fridge ice slides low: jumping avoids it. Blender spray fills the lane: only leaving the lane avoids it. Kettle blasts cannot be jumped or ducked. Sarge can never jump over an appliance; touching one still hurts.
- **Look.** Jump: stretch on take-off, the shadow shrinks under him, squash and a dust puff on landing. Duck: squashed flat, helmet first. Both posed on twos.
- **Build order.** Comes right after step 4 (projectiles), so popcorn arrives with ducking; the fridge's ice in step 6 uses jumping.
