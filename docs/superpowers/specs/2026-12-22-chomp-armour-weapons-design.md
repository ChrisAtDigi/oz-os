# Chomp Run: armour and weapons — design

**Status:** approved by the owner, 22 Dec 2026.

## Why

The shop has a one-hit shield and a speed cape. The owner wants durability
(armour) and something to fight back with (weapons), as fun, readable gear for
the kids playing on an iPad.

## Decided (owner)

- **Armour: Spiked Pauldrons, permanent for the run like the cape.** Every
  heart takes two hits: the first cracks it, the second loses it. Two grey,
  stone-and-iron spiked shoulder pads sit on the ball's upper "shoulders" and
  stay upright while the ball rolls (they ride the pivot, like the cape).
- **Weapons auto-hit.** A weapon hovers beside the ball; when a mob comes
  close it strikes and the mob dies in one hit (all mobs, for now). Each
  weapon has a hit limit, then breaks.
- Every weapon has a standard and an upgraded version with a quirky
  description. Start with the **stick** and the **sword**; bat and spear later.
- Descriptions: Stick "This is a stick… that's it." Upgraded stick "Same stick.
  Now with opinions and a job."

## Design (Claude's proposal, approved)

| Weapon | Price | Hits | Description |
|---|---|---|---|
| Stick | 40 | 3 | This is a stick… that's it. |
| Knobbly Stick (upgrade) | 60 | 6 | Same stick. Now with opinions and a job. |
| Cardboard Sword | 90 | 8 | Handmade. Mostly tape. Surprisingly pointy. |
| Flaming Sword (upgrade) | 140 | 15 | It's on fire. Nobody knows why. Best not to ask. |

- Pauldrons cost 220. A cracked heart shows half-filled in the HUD; hearts
  refill (and un-crack) each level as today.
- One weapon at a time; buying another swaps it. A weapon lasts across levels
  until it breaks. Upgrading refills its hits.
- Reach about 1.5 tiles, half a second between swings; a mob that reaches the
  ball during the cooldown still hurts. The shield is used before armour.
- HUD shows the weapon and hits left beside the hearts; breaking shows a toast
  ("Your stick has had enough.").
- Reduced motion: no bobbing; a flash at the mob instead of the lunge.
- All models drawn in code (three.js); the `_scratch` images are style
  references only and are never shipped.

## Approaches

1. **Pure gear rules in a new module, wired into the engine (chosen).** Hit
   absorption, weapon offers, buying, hit use and targeting are small pure
   functions with tests; the engine and renderers stay thin.
2. Inline everything in `engine.ts`. Fewer files, but the 1,285-line engine
   grows and the rules can't be tested.
