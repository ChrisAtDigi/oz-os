# Tablet mode — design

**Status:** approved by the owner, 22 Dec 2026.

## Why

The kids play the games on an iPad (and later an Android phone) through the
network preview. It works and looks good, but the window is mouse-sized: the
close, minimise and resize dots are hard to tap, games open in small windows,
and there is no touch-style way to go back, go home or switch games.

## Goals

- **Tablet mode** turns on by itself on a touchscreen device. Settings → System
  has a Device mode choice: **Auto** (default), **Tablet**, **Desktop**.
- In tablet mode every prototype opens **maximised** (full screen within the
  shell), and windows can't be shrunk to the normal state.
- Window title-bar controls get **finger-sized tap areas** (44 px), with
  bigger dots (~22 px).
- A **navigation bar** along the bottom with three buttons, plus a fourth for
  games (added by the owner mid-design):
  - **Back (◁)** closes the focused window and brings forward the one used
    before it; with none left you land on the desktop.
  - **Home (○)** minimises every window and shows the desktop.
  - **Open windows (▢)** opens a switcher: a grid of cards, one per open
    window. Tap a card to switch to it; tap its × to close it; tap outside or
    press Escape to dismiss.
  - **Pause (❚❚)** shows only when the focused window is a game that can
    pause (manifest `pausable: true`). It asks the game to pause; the game
    shows its own pause screen and resumes from there as today. Wired into
    SnakeSnake, Chomp Run, Appliance Defiance and Arrow Word.
- The bar is a slightly see-through, frosted **"liquid" pill** that melts into
  the bottom edge of the screen (curved shoulders where it meets the edge),
  with a soft squish on press.
- In tablet mode the OS dock is hidden while any window is showing; the nav
  bar takes its place. On the desktop (no window showing) the dock is back
  and the nav bar steps aside.

## Non-goals

- Nothing changes in desktop mode.
- No gestures (edge swipes) for now; buttons only.
- No change to how individual games handle touch.

## Anti-goals

- Interrupting the kids' current session: never rebuild `dist/` without the
  owner saying so.
- Raw colours or durations in components (tokens only); motion without a
  reduced-motion fallback.

## Approaches considered

1. **Mode in a store, shell components read it (chosen).** A small persisted
   `deviceStore` holds the setting; a hook resolves Auto against
   `(pointer: coarse)` and `(hover: none)`. Window, Dock, launch and a new
   NavBar read it. One source of truth, testable logic.
2. **CSS-only via media queries.** Simple for sizing, but can't open windows
   maximised, can't drive the switcher, and has no Settings override.
3. **Separate tablet shell.** A whole second layout. Most control, but doubles
   the shell to maintain. Overkill.

## Decided details

- Auto = tablet when the primary pointer is coarse and can't hover.
- The `<html>` element gets `data-device="tablet" | "desktop"` so CSS can size
  controls without prop-drilling.
- "Used before" for Back = highest z-index among the remaining non-minimised
  windows, else the highest minimised one is left minimised (desktop shown).
- Liquid pill: `backdrop-filter` blur + panel colour at partial opacity,
  inverse-radius shoulders drawn with pseudo-elements, a press scale via
  motion tokens (none under reduced motion).

## Left to the builder

Exact card layout of the switcher, icon glyphs (drawn in CSS/SVG, no assets),
and whether the switcher animates cards in (with a reduced-motion fallback).
