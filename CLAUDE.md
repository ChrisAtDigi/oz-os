# OZ-OS: notes for Claude

OZ-OS is a public creative workbench: a desktop-style shell in the browser for building and tuning UI and motion prototypes. Start with `README.md`.

## Keep the design system current

`docs/design-system/` is the reference other projects build from (themes, colour, UI elements, UX laws, effects, and generated token files). Update it in the same commit as the change it describes:

- Changed a theme, vibe or motion token: run `npm run tokens`, then update `themes.md` (and the contrast table in `color.md` if colours moved). `npm test` fails while `tokens.css` / `tokens.json` are stale.
- Changed a shell element or control: `ui-elements.md`.
- Added or changed an effect, hero, wallpaper or Motion Lab card: `effects.md`.
- New behaviour rule: `ux-laws.md`.
- Always: the change log and "Last updated" in `docs/design-system/README.md`.

## Rules

- The repo is public: no secrets, no `.env` contents, no real brands or photos of real people, nothing from `_scratch/`, no local machine paths in committed docs.
- Components use tokens only: no raw colours, durations or easing curves.
- Every animation has a reduced-motion fallback; continuous effects pause when not visible.
- "Verified" means seen working in a browser.
