# UX laws and interaction rules

The laws OZ is built on, each with the rule to follow and where it shows up in OZ. The first three have demo cards in the Motion Lab (section 4); the rest are applied across the shell.

---

## 1. Laws

### Fitts's law: big, close targets are faster
- **Rule:** make frequent and important targets large and near where the pointer already is. Never hide the main way out in a small, far corner.
- **In OZ:** the Motion Lab card replaces a tiny far "×" with a big, close "Got it" button. Dock items are 42×42. The Control Center button that opened a panel also closes it. Window resize edges are 6px invisible strips, wider than the visible border.
- **Touch:** anything a finger taps is at least 44×44px, even when the visible part is smaller (tablet mode's 22px window dots sit inside a 44px tap ring). The way back is always in the same place: the nav bar's Back button.

### Hick's law: fewer choices, faster decisions
- **Rule:** show the few choices needed now; move the rest one step away.
- **In OZ:** the Motion Lab card cuts eight choices to three. The Control Center holds only quick settings, with "All settings" for the rest. Segmented controls stay at 2–4 options.

### Doherty threshold: respond in under 400ms
- **Rule:** the interface acknowledges every action within 400ms, ideally at once. Do the visible change first (optimistic UI) and reconcile with the server after.
- **In OZ:** the Motion Lab card's like button responds instantly instead of waiting on the server. Theme, vibe and background changes apply on click. Dropdowns open in 150–250ms.

### Jakob's law: people expect your UI to work like the ones they know
- **Rule:** use familiar patterns for familiar jobs; save novelty for where it adds something.
- **In OZ:** a desktop metaphor with a top bar, a dock, draggable windows and red/yellow/green window buttons; Escape closes panels; clicking outside a popover closes it.

### Progressive disclosure: show controls only when they apply
- **Rule:** hide a control until it means something, instead of showing it disabled with no explanation.
- **In OZ:** "Stir with cursor" appears only when the background is live. Appearance (Light / Dark / System) appears only for a theme that has both. Each Motion Lab card's tuning values live in its focus view, not on the card.

### Von Restorff effect: the different thing gets noticed
- **Rule:** keep one accent for what matters (selected, current, primary, key data) so it stands out. If everything is accented, nothing is.
- **In OZ:** one accent per theme; Ember Clay keeps its orange for data and state only. See [color.md §2](color.md#2-the-accent-is-for-state).

### Proximity and common region: things that belong together sit together
- **Rule:** group related controls inside one container or between dividers; separate groups with space, not just lines.
- **In OZ:** the Control Center groups look (theme, appearance, vibe, background), then comfort (reduce motion, brightness), then status (fps, windows), separated by dividers. Soft Clay needs 16–24px between elements.

---

## 2. Interaction rules

| Rule | Why | In OZ |
|---|---|---|
| **Frequency rule:** the more often something is used, the less it should animate | Repeated animation becomes waiting | Command-palette style actions are instant (Motion Lab 3.11) |
| **No bounce on everyday UI** | Bounce reads as playful; serious actions need calm | Dialogs and menus use crisp ease-out; the `bouncy` spring is for play only (3.10) |
| **Exits faster than entrances** | Users have already decided; get out of the way | Exits take `--exit-factor` (0.7) of the entrance time (3.3) |
| **Popovers grow from 0.95, from their trigger** | Scale from 0 looks like it comes from nowhere | `--pop-scale` 0.95, transform-origin at the trigger (3.4, 2.7) |
| **Undo beats "Are you sure?"** | Confirmation dialogs get clicked through | Delete with undo (6.3); hold-to-confirm for truly destructive actions (2.2) |
| **Show state change where it happened** | The eye is already there | Button turns into progress (2.6), morphing labels (6.1), copy-to-clipboard morph (6.4) |
| **Keep the pointer's path forgiving** | Menus close while the pointer travels to a submenu | Menu safe triangle (6.12) |
| **Delay tooltips once, then show the rest at once** | First tooltip waits for intent; the next should not | Warm tooltips (6.11) |
| **Placeholders keep their shape** | Layout jumps make people lose their place | Skeleton handoff (2.5), blur-up images (6.13) |

Timing values for all of these are in [effects.md](effects.md).

---

## 3. Accessibility rules (always)

- **Reduced motion:** every animation has a fallback: an instant change, or opacity only. Canvas and WebGL effects show one still frame. The system setting is respected, and the Control Center can force it on. A forced "on" can never override a system request for less motion.
- **Contrast:** text 4.5:1, large text and shapes 3:1, in every theme ([color.md §3](color.md#3-contrast)).
- **Colour is never the only signal:** add an icon, shape, label or position.
- **Keyboard:** everything reachable and usable by keyboard; Escape closes panels and returns focus to what opened them; focus is always visible.
- **Real controls:** buttons are `<button>`, switches are `role="switch"` with `aria-checked`, exclusive choices are `radiogroup`s, panels are labelled `dialog`s.
- **Pause what cannot be seen:** continuous effects stop when hidden, covered or off screen. This saves battery and keeps the page responsive.

---

## 4. Writing

- Plain words, short sentences, sentence case for labels ("Stir with cursor", "All settings").
- A disabled control says why, in one line under its label.
- Numbers carry their unit ("68%", "120 fps", "3 windows"), with tabular figures where they change.
