import type { VibeId } from '../vibes/types'

export type ThemeId =
  | 'cotton-cherry'
  | 'midnight-neon'
  | 'sage-quartz'
  | 'amber-graphite'
  | 'mono-minimal'
  | 'ember-clay'
  | 'ember-clay-dark'

export type ThemeMode = 'light' | 'dark'

export interface ThemeTokens {
  id: ThemeId
  label: string
  /** Whether the palette is light or dark; sets color-scheme on :root. */
  mode: ThemeMode
  /** The same theme in the other mode, for themes that come in light and dark. */
  pair?: ThemeId
  /** The vibe this theme looks best with, switched to when the theme is first picked. */
  suggestedVibe?: VibeId
  /** CSS variable map — keys must be valid CSS custom property names (no leading --) */
  vars: Record<string, string>
  wallpaper?: string
}

const base = {
  '--radius-sm': '4px',
  '--radius-md': '8px',
  '--radius-lg': '16px',
  '--radius-xl': '24px',
  '--radius-pill': '9999px',
  '--shadow-soft': '0 2px 12px rgba(0,0,0,0.18)',
  '--shadow-strong': '0 8px 40px rgba(0,0,0,0.45)',
}

export const themes: ThemeTokens[] = [
  {
    id: 'cotton-cherry',
    mode: 'dark',
    label: 'Cotton Cherry',
    vars: {
      ...base,
      '--color-bg': '#0d1117',
      '--color-panel': 'rgba(148,222,255,0.08)',
      '--color-panel-solid': '#0f1923',
      '--color-surface': 'rgba(148,222,255,0.12)',
      '--color-border': 'rgba(148,222,255,0.18)',
      '--color-text': '#f0f8ff',
      '--color-muted': 'rgba(240,248,255,0.5)',
      '--color-accent': '#FF277F',
      '--color-accent-soft': 'rgba(255,39,127,0.15)',
      '--color-secondary': '#94DEFF',
      '--color-secondary-soft': 'rgba(148,222,255,0.15)',
      '--blur-level': '12px',
      '--wallpaper': 'linear-gradient(135deg, #0d1117 0%, #0f1923 40%, #1a0d1f 100%)',
    },
  },
  {
    id: 'midnight-neon',
    mode: 'dark',
    label: 'Midnight Neon',
    vars: {
      ...base,
      '--color-bg': '#060612',
      '--color-panel': 'rgba(0,255,200,0.06)',
      '--color-panel-solid': '#0a0a1a',
      '--color-surface': 'rgba(0,255,200,0.1)',
      '--color-border': 'rgba(0,255,200,0.15)',
      '--color-text': '#e0ffe8',
      '--color-muted': 'rgba(224,255,232,0.45)',
      '--color-accent': '#00FFCA',
      '--color-accent-soft': 'rgba(0,255,202,0.12)',
      '--color-secondary': '#7B2FFF',
      '--color-secondary-soft': 'rgba(123,47,255,0.15)',
      '--blur-level': '14px',
      '--wallpaper': 'linear-gradient(135deg, #060612 0%, #0a1020 50%, #0d0620 100%)',
    },
  },
  {
    id: 'sage-quartz',
    mode: 'light',
    label: 'Sage Quartz',
    vars: {
      ...base,
      '--color-bg': '#f4f6f2',
      '--color-panel': 'rgba(255,255,255,0.72)',
      '--color-panel-solid': '#ffffff',
      '--color-surface': 'rgba(255,255,255,0.85)',
      '--color-border': 'rgba(0,0,0,0.08)',
      '--color-text': '#1a1f1a',
      '--color-muted': 'rgba(26,31,26,0.45)',
      '--color-accent': '#3D8B5E',
      '--color-accent-soft': 'rgba(61,139,94,0.12)',
      '--color-secondary': '#9B7FC7',
      '--color-secondary-soft': 'rgba(155,127,199,0.15)',
      '--blur-level': '16px',
      '--wallpaper': 'linear-gradient(135deg, #e8f0e4 0%, #f4f6f2 100%)',
    },
  },
  {
    id: 'amber-graphite',
    mode: 'dark',
    label: 'Amber Graphite',
    vars: {
      ...base,
      '--color-bg': '#141210',
      '--color-panel': 'rgba(255,185,64,0.06)',
      '--color-panel-solid': '#1c1a16',
      '--color-surface': 'rgba(255,185,64,0.1)',
      '--color-border': 'rgba(255,185,64,0.14)',
      '--color-text': '#fff8ea',
      '--color-muted': 'rgba(255,248,234,0.45)',
      '--color-accent': '#FFB940',
      '--color-accent-soft': 'rgba(255,185,64,0.14)',
      '--color-secondary': '#FF6B35',
      '--color-secondary-soft': 'rgba(255,107,53,0.14)',
      '--blur-level': '10px',
      '--wallpaper': 'linear-gradient(135deg, #141210 0%, #1c1612 50%, #201410 100%)',
    },
  },
  {
    id: 'mono-minimal',
    mode: 'dark',
    label: 'Mono Minimal',
    vars: {
      ...base,
      '--color-bg': '#101010',
      '--color-panel': 'rgba(255,255,255,0.05)',
      '--color-panel-solid': '#1a1a1a',
      '--color-surface': 'rgba(255,255,255,0.08)',
      '--color-border': 'rgba(255,255,255,0.1)',
      '--color-text': '#efefef',
      '--color-muted': 'rgba(239,239,239,0.4)',
      '--color-accent': '#ffffff',
      '--color-accent-soft': 'rgba(255,255,255,0.1)',
      '--color-secondary': '#888888',
      '--color-secondary-soft': 'rgba(136,136,136,0.12)',
      '--blur-level': '8px',
      '--wallpaper': 'linear-gradient(135deg, #101010 0%, #1a1a1a 100%)',
    },
  },
  {
    // Ember Clay: soft UI from os-themes.md. Every surface is the page colour,
    // shaped by a light highlight and a soft shadow; one ember accent for data and state.
    id: 'ember-clay',
    label: 'Ember Clay',
    mode: 'light',
    pair: 'ember-clay-dark',
    suggestedVibe: 'clay',
    vars: {
      ...base,
      '--radius-lg': '20px',
      '--radius-xl': '28px',
      '--color-bg': '#E0E5E1',
      '--color-panel': 'rgba(235,239,236,0.92)',
      '--color-panel-solid': '#E0E5E1',
      '--color-surface': '#EBEFEC',
      '--color-border': 'rgba(255,255,255,0.55)',
      '--color-text': '#1F2420',
      '--color-muted': '#5A635D',
      '--color-accent': '#FF6B3E',
      '--color-accent-soft': 'rgba(255,107,62,0.16)',
      '--color-accent-text': '#A8391A',
      '--color-on-accent': '#1F2420',
      '--color-secondary': '#D66959',
      '--color-secondary-soft': 'rgba(214,105,89,0.15)',
      '--blur-level': '0px',
      '--shadow-soft': '-6px -6px 14px rgba(255,255,255,0.75), 6px 6px 16px rgba(163,173,166,0.55)',
      '--shadow-strong': '-10px -10px 24px rgba(255,255,255,0.8), 14px 14px 36px rgba(140,150,143,0.6)',
      '--clay-raised': '-6px -6px 14px rgba(255,255,255,0.75), 6px 6px 16px rgba(163,173,166,0.55)',
      '--clay-raised-sm': '-2px -2px 5px rgba(255,255,255,0.8), 2px 2px 6px rgba(163,173,166,0.6)',
      '--clay-pressed': 'inset 4px 4px 10px rgba(163,173,166,0.55), inset -4px -4px 10px rgba(255,255,255,0.8)',
      '--clay-track': '#D9DEDA',
      '--liquid-fill': 'linear-gradient(180deg, #FC7E50 0%, #FF6B3E 45%, #FC5625 100%)',
      '--liquid-fill-dim': 'linear-gradient(180deg, #FDB79C 0%, #FCA585 100%)',
      '--liquid-shine': 'linear-gradient(90deg, transparent 18%, rgba(255,255,255,0.35) 26%, transparent 34%)',
      '--color-tooltip-bg': '#2A2F2B',
      '--color-tooltip-text': '#F2F5F3',
      '--wallpaper': 'radial-gradient(120% 80% at 50% 0%, #EBEFEC 0%, #E0E5E1 60%, #D6DCD8 100%)',
    },
  },
  {
    id: 'ember-clay-dark',
    label: 'Ember Clay Dark',
    mode: 'dark',
    pair: 'ember-clay',
    suggestedVibe: 'clay',
    vars: {
      ...base,
      '--radius-lg': '20px',
      '--radius-xl': '28px',
      '--color-bg': '#1B1F1D',
      '--color-panel': 'rgba(35,40,37,0.92)',
      '--color-panel-solid': '#1B1F1D',
      '--color-surface': '#232825',
      '--color-border': 'rgba(255,255,255,0.05)',
      '--color-text': '#E6EBE7',
      '--color-muted': '#9AA39D',
      '--color-accent': '#FF7A4D',
      '--color-accent-soft': 'rgba(255,122,77,0.16)',
      '--color-accent-text': '#FF8F66',
      '--color-on-accent': '#1B1F1D',
      '--color-secondary': '#E07A68',
      '--color-secondary-soft': 'rgba(224,122,104,0.15)',
      '--blur-level': '0px',
      '--shadow-soft': '-5px -5px 12px rgba(255,255,255,0.035), 6px 6px 16px rgba(0,0,0,0.55)',
      '--shadow-strong': '-8px -8px 20px rgba(255,255,255,0.04), 14px 14px 36px rgba(0,0,0,0.65)',
      '--clay-raised': '-5px -5px 12px rgba(255,255,255,0.035), 6px 6px 16px rgba(0,0,0,0.55)',
      '--clay-raised-sm': '-2px -2px 4px rgba(255,255,255,0.04), 2px 2px 6px rgba(0,0,0,0.6)',
      '--clay-pressed': 'inset 4px 4px 10px rgba(0,0,0,0.55), inset -3px -3px 8px rgba(255,255,255,0.04)',
      '--clay-track': '#161A18',
      '--liquid-fill': 'linear-gradient(180deg, #FF8F66 0%, #FF7A4D 45%, #F2552A 100%)',
      '--liquid-fill-dim': 'linear-gradient(180deg, #6E4031 0%, #5C3427 100%)',
      '--liquid-shine': 'linear-gradient(90deg, transparent 18%, rgba(255,255,255,0.22) 26%, transparent 34%)',
      '--liquid-glow': '0 0 18px rgba(255,122,77,0.35)',
      '--color-tooltip-bg': '#EDEFEA',
      '--color-tooltip-text': '#1B1F1D',
      '--wallpaper': 'radial-gradient(120% 80% at 50% 0%, #242926 0%, #1B1F1D 60%, #141715 100%)',
    },
  },
]

export const defaultThemeId: ThemeId = 'cotton-cherry'

export type Appearance = 'light' | 'dark' | 'system'

export function themeById(id: ThemeId): ThemeTokens | undefined {
  return themes.find((t) => t.id === id)
}

/**
 * The theme actually shown. A theme that comes in light and dark swaps to its
 * pair when the appearance asks for the other mode; a single-mode theme is
 * shown as it is.
 */
export function resolveThemeId(id: ThemeId, appearance: Appearance, systemDark: boolean): ThemeId {
  const theme = themeById(id)
  if (!theme?.pair) return id
  const want = appearance === 'system' ? (systemDark ? 'dark' : 'light') : appearance
  return theme.mode === want ? id : theme.pair
}

/** The light member of a pair (or the theme itself): one entry per theme in pickers. */
export function familyOf(id: ThemeId): ThemeId {
  const theme = themeById(id)
  if (theme?.pair && theme.mode === 'dark') return theme.pair
  return id
}

/** Themes as pickers list them: one swatch per theme, light and dark counted once. */
export const themeFamilies: ThemeTokens[] = themes.filter((t) => familyOf(t.id) === t.id)
