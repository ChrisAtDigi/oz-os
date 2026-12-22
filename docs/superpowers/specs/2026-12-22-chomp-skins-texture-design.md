# Chomp Run: textured skins, a Galaxy you can see into, and a meaner Tidal Blaster

Date: 2026-12-22. Branch: `chomp-ranged-weapons`.

## What the owner asked for

- The Galaxy skin should look like a real galaxy, and "almost move independently from the player".
- Knit and the other skins should have texture, as detailed as possible.
- The upgraded gun (Tidal Blaster) should match the "bad-ass" look of the shoulder armour and the Flaming Sword.

## What changed

### Painted skins (`render/skins.ts`)

- Every skin is painted at 4× the old size (1024×512), pixel by pixel where it matters, so stitches, grain, cracks and scales hold up close.
- Each skin now has a **height map** as well as its colour map. The ball wears it as a bump map, so light catches the raised parts:
  - knit has raised V-stitches;
  - timber has grain and rings;
  - granite and the plated skins have chipped seams;
  - lava has a cooled crust over glowing cracks;
  - and so on.
- Skins with their own shapes paint their own heights. The rest take their height from how bright the paint is.
- Each skin's `bump` sets how deep the bumps go. It is 0 for Classic, which keeps its original look, and for Galaxy, which needs no paint (see below).
- The shop preview still paints at a small size and skips the height map, so opening the shop stays fast.

### The Galaxy window (`render/orb.ts`)

- Galaxy is drawn by a shader instead of a painted texture: the ball is a glass window onto a sky that stays fixed to the world.
- The sky is drawn in three layers, each bent through the glass by a different amount:
  - a far nebula: pink and violet clouds, a tilted milky band with dust lanes, and a warm bright core;
  - mid stars;
  - near stars.
- When the ball rolls, the sky inside it stays still. When the camera turns, or the ball travels, the layers slide past each other at different speeds, so it reads as depth (parallax).
- The sky turns very slowly and the stars twinkle. With reduced motion on, the sky's clock stops: no turning and no twinkle.
- On turbo, the galaxy brightens the same way the painted skins' glow does.
- The shader is added to the ball's normal material and is switched off for every other skin, so there is only one material and one compiled shader.

### Tidal Blaster (`render/weapons.ts`)

Rebuilt in the style of the armour and the sword:

- a six-sided gunmetal barrel with steel bands and rivets;
- a flared muzzle ringed with bone fangs and a glowing water throat;
- a caged glass tank with a glowing core and rising bubbles (the bubbles stay still under reduced motion);
- bone spine spikes, rubber hoses with clamps, and a spiked stock.

## Approaches considered

- **Galaxy as a painted texture that scrolls.** Cheap, but it would still turn with the ball, and it would only fake the depth. Rejected.
- **Galaxy as a separate inner sphere drawn on the inside of the ball.** It would give real depth, but it means a second mesh, sorting against the shell and its own lighting. Bending the view inside one shader gives the same depth from a single draw.
- **Normal maps instead of bump maps.** Sharper, but each skin would need a second pass that works out the slopes. Bump maps from the painted height look right at this size and cost nothing extra to make.

## Checked

- Type check and the full test suite pass (645 tests). A new test checks that every painted skin has some bump, and that Classic and Galaxy have none.
- Seen in the browser:
  - Galaxy, while standing and while rolling;
  - knit, timber, granite, lava, kraken, gold, diamond, frost, ocean, meadow, blocks, candy, dots, racer and berry.
- Switching to a new skin takes about 45 ms. That happens once per pick, not every frame.
