# Chomp Run: auto-roll toggle and hold-and-drag rolling — design

**Status:** approved by the owner, 22 Dec 2026.

**Why:** on the iPad, auto-roll makes some corridors tricky. The owner wants a
pause-menu switch to turn it off, and, when off, rolling like a
well-known phone ball game: hold and drag forward to move, with the drag setting the speed.

**Decided (owner):** hold and drag (not flicks).

**Design:**
- Pause card gets an **Auto-roll** switch (On by default), saved on the device
  (`oz.chomp-run.auto-roll`).
- **Off:** finger down and drag up to roll; drag distance sets the speed
  (small dead zone, full speed at about a fifth of the game's height). Lift the
  finger and the ball eases to a stop in about a third of a second; it speeds
  up in about a sixth. Dragging sideways turns at the next junction (or at
  once when stopped at one); each further sideways drag can turn again.
  Dragging down turns the ball around once per hold, and the distance keeps
  setting the speed. Keyboard: hold ↑ to roll, release to stop.
- **On:** unchanged.
- The first-run hint describes whichever mode is on.

**Approaches:** hold-and-drag (chosen) vs flick impulses (faster, but hard to
stop precisely in tight passages — the problem being solved).
