# OZ-OS design system

The reference for how OZ-OS looks, moves and behaves: its themes, colours, UI elements, UX rules and effects. It describes what is built and working in OZ-OS, so other projects can reuse it.

**Code wins.** If this folder and the code disagree, the code is right and this folder is out of date: fix the doc. The token files are generated from the code, so they cannot drift without a test failing.

Last updated: 2026-12-22.

---

## Files

| File | Read it for |
|---|---|
| [themes.md](themes.md) | The token contract (which CSS variables a theme must define), the seven themes, the four vibes, light/dark switching, adding a theme |
| [color.md](color.md) | How colour is used: roles, accent rules, contrast figures per theme, the golden-ratio palette rule, colours for data |
| [ui-elements.md](ui-elements.md) | Every shell element (top bar, dock, windows, Control Center, controls) with its sizes, tokens, states and accessibility |
| [ux-laws.md](ux-laws.md) | The UX laws and interaction rules OZ follows, with how each one shows up in the build |
| [effects.md](effects.md) | Motion tokens, springs, reduced motion, and the effects catalogue (fluid grid, hero effects, Motion Lab cards) |
| [tokens.css](tokens.css) | **Generated.** Every token as CSS: `:root` defaults, one block per theme (`[data-theme]`) and per vibe (`[data-vibe]`) |
| [tokens.json](tokens.json) | **Generated.** The same tokens as JSON, for tooling or for building a theme picker |

---

## Using this from another project

1. **Take the tokens.** Copy `tokens.css` into the project (or import it), then set `data-theme` and `data-vibe` on `<html>`. Without them you get Cotton Cherry and GNOME Cards. Use `tokens.json` if the project needs the theme list in code (a picker, a light/dark pair lookup).
2. **Build against the contract, not the values.** Components read only the variables listed in [themes.md §1](themes.md#1-the-token-contract). Never a raw colour, duration or curve. Then any OZ theme drops in.
3. **Read the topic file before building that kind of thing:** colour before choosing any colour, ui-elements before building a control, effects before animating, ux-laws before laying out a screen.
4. **Copy the patterns, not the files.** OZ's components are React + CSS Modules; the docs give each element's sizes, tokens and states so they can be rebuilt in any stack. Paths like `src/os/Dock/Dock.tsx` point at the reference implementation in this repo. To port a motion effect, follow [effects.md §6](effects.md#6-motion-lab-catalogue): every card and hero lists its source folder.
5. **Keep the rules that matter most:**
   - Tokens only: no raw colours, durations or easing curves in components.
   - Text in the accent colour uses `var(--color-accent-text, var(--color-accent))`; text on an accent fill uses `var(--color-on-accent, var(--color-bg))`.
   - Every animation has a reduced-motion fallback (instant, or opacity only).
   - Animate `transform` and `opacity`. Pause anything continuous when it cannot be seen.
   - Focus is always visible.

Source: this repo, `docs/design-system/` ([GitHub](https://github.com/ChrisAtDigi/oz-os/tree/main/docs/design-system)). For a local project, point at this folder in your OZ-OS checkout.

---

## Keeping it up to date

This folder is updated in the same commit as the change it describes.

| When you change | Update |
|---|---|
| A theme, a vibe or a motion token (`src/themes/tokens.ts`, `src/vibes/types.ts`, `src/motion/tokens.ts`) | Run `npm run tokens` (rewrites `tokens.css` and `tokens.json`), then [themes.md](themes.md) and, if colours moved, the contrast table in [color.md](color.md) |
| A shell element or control (`src/os/`, Settings) | [ui-elements.md](ui-elements.md) |
| An effect, hero, wallpaper or Motion Lab card | [effects.md](effects.md) |
| A rule about how things should behave | [ux-laws.md](ux-laws.md) |
| Anything here | The change log below, and "Last updated" at the top |

`npm test` fails if `tokens.css` or `tokens.json` no longer match the code (`src/design/exportTokens.test.ts`).

---

## Change log

Newest first.

| Date | Change |
|---|---|
| 2026-12-22 | effects.md: every Motion Lab card and hero now names its source folder, plus steps for porting an effect to another project ([§6](effects.md#6-motion-lab-catalogue)). |
| 2026-12-22 | Added tablet mode: an Auto/Tablet/Desktop device setting, full-screen windows with 44px tap targets, and a liquid nav bar with Back, Home, an open-windows switcher and Pause for games ([ui-elements.md §10](ui-elements.md#10-tablet-mode), [ux-laws.md](ux-laws.md#fittss-law-big-close-targets-are-faster)). |
| 2026-12-21 | Added the Colour pulse desktop background: slow-breathing glows of the theme's secondary and accent colours, light or dark with the theme ([effects.md §3a](effects.md#3a-colour-pulse-desktop-background)). |
| 2026-12-21 | Folder created. Covers the shell, seven themes (including Ember Clay light and dark), four vibes, the Control Center, the fluid grid desktop background (light and dark), the hero effects and the Motion Lab. Token files generated from code. |
