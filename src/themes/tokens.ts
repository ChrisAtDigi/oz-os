export type ThemeId = 'cotton-cherry' | 'midnight-neon' | 'sage-quartz' | 'amber-graphite' | 'mono-minimal'

export interface ThemeTokens {
  id: ThemeId
  label: string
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
  '--motion-fast': '150ms',
  '--motion-normal': '200ms',
  '--motion-slow': '320ms',
}

export const themes: ThemeTokens[] = [
  {
    id: 'cotton-cherry',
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
]

export const defaultThemeId: ThemeId = 'cotton-cherry'
