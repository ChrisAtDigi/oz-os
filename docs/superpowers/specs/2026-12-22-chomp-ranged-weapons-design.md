# Chomp Run: ranged weapons and a torch-fire sword

**Date:** 2026-12-22. Approved by the owner in chat.

**Why:** two melee weapons (Stick, Sword) are enough; the owner wanted ranged ones
next, a slingshot and a gun, and the upgraded sword to burn like the dungeon torches.
The spear is dropped.

## Decisions

- **Two slots.** The ball holds one melee weapon (behind the right shoulder) and one
  ranged weapon (behind the left). Buying a ranged weapon never replaces the melee
  one; buying the other weapon of the same kind swaps it. The HUD shows a tag each.
- **Ranged rules.** Fires on its own once a second at the nearest living mob on the
  same maze row or column, up to 4 cells away, with every cell between open: never
  through walls. With a melee weapon held, mobs inside melee reach are left to it.
  The hit lands at once; the flying shot is only a picture. Each shot uses one of
  the weapon's hits; the last one breaks it with a joke toast.
- **Weapons:**

| Weapon | Price | Shots | Description |
|---|---|---|---|
| Slingshot | 50 | 5 | A stick, a rubber band and big dreams. |
| Double-Band Slingshot | 80 | 10 | Two rubber bands. Twice the twang. |
| Squirt Pistol | 120 | 10 | Mobs hate being damp. Who knew? |
| Tidal Blaster | 180 | 20 | Holds a whole bath. Please don't ask whose. |

- **Looks** (drawn in code, from the owner's reference folder for mood only): the
  slingshots are a wooden fork with a band to a pouch (the upgrade has two bands and
  leather); the Squirt Pistol a bright toy pistol; the Tidal Blaster a chunky silver
  body, a glass tank of sloshing water, a ribbed grip, a vented muzzle and coiled
  hoses. Pebbles and water blobs fly to the mob.
- **Flaming Sword** (reworked after the owner's review): a serrated black-iron blade
  with barbs down its back edge, a honed steel rim and a magma crack glowing through
  it; a guard of swept horns round an ember gem; a bronze-bound grip and a spiked
  pommel. The wall torches' own flame sprites (on their 11-frames-a-second beat) burn
  off its edges and point, drawn over the blade so they never slice through it.
- **Where weapons float** (after review): pinned just behind each shoulder, never
  eased (easing left them a ball's length behind at full speed). Beside the shoulder
  the pauldron spikes reach nearly to the corridor walls; ahead, the armour hides
  them from the camera.
- **Reduced motion:** no bob, lunge or recoil, no flying shot, flames and water hold still.

## Approaches considered

One weapon slot (ranged swaps out melee) was simpler but forced a choice; the owner
picked one of each. Gun looks offered: water blaster (picked), banana revolver,
heart beam blaster.
