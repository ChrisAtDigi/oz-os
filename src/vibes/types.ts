export type VibeId = 'gnome' | 'tiles' | 'macos' | 'clay'

export interface VibeConfig {
  id: VibeId
  label: string
  description: string
  /** Additional CSS vars specific to this vibe */
  vars: Record<string, string>
}

export const vibes: VibeConfig[] = [
  {
    id: 'gnome',
    label: 'GNOME Cards',
    description: 'Dark, card-based, solid panels, minimal blur',
    vars: {
      '--vibe-panel-blur': '0px',
      '--vibe-panel-bg': 'var(--color-panel-solid)',
      '--vibe-panel-border': '1px solid var(--color-border)',
      '--vibe-window-radius': 'var(--radius-lg)',
      '--vibe-dock-style': 'solid',
      '--vibe-topbar-height': '32px',
      '--vibe-dock-height': '56px',
    },
  },
  {
    id: 'tiles',
    label: 'Playful Tiles',
    description: 'Bright tiles, thick components, playful motion',
    vars: {
      '--vibe-panel-blur': '0px',
      '--vibe-panel-bg': 'var(--color-surface)',
      '--vibe-panel-border': '2px solid var(--color-accent)',
      '--vibe-window-radius': 'var(--radius-xl)',
      '--vibe-dock-style': 'tiles',
      '--vibe-topbar-height': '40px',
      '--vibe-dock-height': '68px',
    },
  },
  {
    id: 'macos',
    label: 'macOS Frosted',
    description: 'Frosted glass, soft blur, floating panels',
    vars: {
      '--vibe-panel-blur': 'var(--blur-level)',
      '--vibe-panel-bg': 'var(--color-panel)',
      '--vibe-panel-border': '1px solid var(--color-border)',
      '--vibe-window-radius': 'var(--radius-xl)',
      '--vibe-dock-style': 'frosted',
      '--vibe-topbar-height': '28px',
      '--vibe-dock-height': '64px',
    },
  },
  {
    id: 'clay',
    label: 'Soft Clay',
    description: 'Soft UI: same-colour surfaces shaped by light and shadow',
    vars: {
      '--vibe-panel-blur': '0px',
      '--vibe-panel-bg': 'var(--color-panel-solid)',
      '--vibe-panel-border': '1px solid var(--color-border)',
      '--vibe-panel-shadow': 'var(--clay-raised, var(--shadow-soft))',
      '--vibe-control-shadow': 'var(--clay-pressed, inset 0 1px 3px rgba(0,0,0,0.2))',
      '--vibe-window-radius': 'var(--radius-xl)',
      '--vibe-dock-style': 'clay',
      // The bar itself is 36px, floating 8px in from the screen edge.
      '--vibe-topbar-height': '52px',
      '--vibe-dock-height': '64px',
    },
  },
]

export const defaultVibeId: VibeId = 'gnome'
