/**
 * Builds the design token files in docs/design-system/ (tokens.css and
 * tokens.json) from the live sources: themes, vibes and motion tokens.
 * Other projects copy or import those files. Run `npm run tokens` after
 * changing any token; `npm test` fails while the files are out of date.
 */
import { defaultThemeId, themes } from '../themes/tokens'
import { defaultVibeId, vibes } from '../vibes/types'
import { defaultTokens, springPresets, tokensToCssVars } from '../motion/tokens'

const HEADER = 'Generated from OZ-OS (src/themes/tokens.ts, src/vibes/types.ts, src/motion/tokens.ts). Do not edit by hand: run `npm run tokens` in OZ-OS.'

function block(selector: string, vars: Record<string, string>, extra: string[] = []): string {
  const lines = [...extra, ...Object.entries(vars).map(([k, v]) => `${k}: ${v};`)]
  return `${selector} {\n${lines.map((l) => `  ${l}`).join('\n')}\n}`
}

export function buildTokensCss(): string {
  const motion = tokensToCssVars(defaultTokens, 1)
  const byId = Object.fromEntries(themes.map((t) => [t.id, t]))
  const vibeById = Object.fromEntries(vibes.map((v) => [v.id, v]))
  const parts = [
    `/* ${HEADER} */`,
    '',
    '/* Usage: set data-theme and data-vibe on <html>. Without them you get the defaults',
    `   (${defaultThemeId}, ${defaultVibeId}). Motion tokens live on :root. */`,
    '',
    block(':root', { ...motion, ...byId[defaultThemeId].vars, ...vibeById[defaultVibeId].vars }, [
      `color-scheme: ${byId[defaultThemeId].mode};`,
    ]),
  ]
  for (const t of themes) {
    parts.push('', `/* ${t.label} (${t.mode}${t.pair ? `, pairs with ${t.pair}` : ''}) */`)
    parts.push(block(`[data-theme='${t.id}']`, t.vars, [`color-scheme: ${t.mode};`]))
  }
  for (const v of vibes) {
    parts.push('', `/* ${v.label}: ${v.description} */`)
    parts.push(block(`[data-vibe='${v.id}']`, v.vars))
  }
  parts.push(
    '',
    '/* Reduced motion: anything animated in plain CSS becomes an instant change. */',
    "@media (prefers-reduced-motion: reduce) {\n  *, *::before, *::after {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n    transition-duration: 0.01ms !important;\n    scroll-behavior: auto !important;\n  }\n}",
    ''
  )
  return parts.join('\n')
}

export function buildTokensJson(): string {
  const data = {
    $comment: HEADER,
    defaults: { theme: defaultThemeId, vibe: defaultVibeId },
    motion: {
      cssVars: tokensToCssVars(defaultTokens, 1),
      values: defaultTokens,
      springs: springPresets,
    },
    themes: themes.map((t) => ({
      id: t.id,
      label: t.label,
      mode: t.mode,
      pair: t.pair ?? null,
      suggestedVibe: t.suggestedVibe ?? null,
      vars: t.vars,
    })),
    vibes: vibes.map((v) => ({ id: v.id, label: v.label, description: v.description, vars: v.vars })),
  }
  return JSON.stringify(data, null, 2) + '\n'
}
