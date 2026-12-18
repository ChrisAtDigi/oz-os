import type { ReactElement } from 'react'
import { useTheme } from '../../themes/ThemeProvider'
import { useVibe } from '../../vibes/VibeProvider'
import { themes } from '../../themes/tokens'
import { vibes } from '../../vibes/types'
import { useThemeStore } from '../../stores/themeStore'
import { useWallpaperStore, wallpapers, type WallpaperId } from '../../stores/wallpaperStore'
import { FluidGridPreview } from '../../effects/fluid-grid/FluidGridPreview'
import styles from './AppearancePanel.module.css'

export function AppearancePanel() {
  const { themeId, setTheme } = useTheme()
  const { vibeId, setVibe } = useVibe()
  const custom = useThemeStore((s) => s.customVars)

  return (
    <div className={styles.root}>
      {/* Vibe selector */}
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Interface Vibe</h3>
        <p className={styles.sectionDesc}>
          Change the overall UI personality and layout style.
        </p>
        <div className={styles.vibeGrid}>
          {vibes.map((v) => (
            <button
              key={v.id}
              className={`${styles.vibeCard} ${vibeId === v.id ? styles.selected : ''}`}
              onClick={() => setVibe(v.id)}
            >
              <VibePreview vibeId={v.id} active={vibeId === v.id} />
              <div className={styles.vibeLabel}>{v.label}</div>
              <div className={styles.vibeDesc}>{v.description}</div>
            </button>
          ))}
        </div>
      </section>

      <div className={styles.divider} />

      {/* Theme selector */}
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Color Theme</h3>
        <p className={styles.sectionDesc}>
          Themes define the color palette and accent colors.
          {custom && " A custom palette from the Colour Tool is active; pick a theme to clear it."}
        </p>
        <div className={styles.themeGrid}>
          {themes.map((t) => (
            <button
              key={t.id}
              className={`${styles.themeCard} ${!custom && themeId === t.id ? styles.selected : ''}`}
              onClick={() => setTheme(t.id)}
            >
              <ThemeSwatch vars={t.vars} />
              <div className={styles.themeLabel}>{t.label}</div>
            </button>
          ))}
        </div>
      </section>

      <div className={styles.divider} />

      <WallpaperSection />
    </div>
  )
}

function WallpaperSection() {
  const wallpaperId = useWallpaperStore((s) => s.wallpaperId)
  const interactive = useWallpaperStore((s) => s.interactive)
  const setWallpaper = useWallpaperStore((s) => s.setWallpaper)
  const setInteractive = useWallpaperStore((s) => s.setInteractive)
  const current = wallpapers.find((w) => w.id === wallpaperId)

  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>Desktop Background</h3>
      <p className={styles.sectionDesc}>What sits behind your windows. Live backgrounds pause while a window is maximised.</p>
      <div className={styles.wallpaperGrid} role="radiogroup" aria-label="Desktop background">
        {wallpapers.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={wallpaperId === w.id}
            className={`${styles.wallpaperCard} ${wallpaperId === w.id ? styles.selected : ''}`}
            onClick={() => setWallpaper(w.id)}
          >
            <WallpaperThumb id={w.id} />
            <span className={styles.wallpaperLabel}>
              {w.label}
              {w.live && <span className={styles.liveBadge}>Live</span>}
            </span>
            <span className={styles.wallpaperDesc}>{w.description}</span>
          </button>
        ))}
      </div>
      {current?.live && (
        <label className={styles.toggle}>
          <input type="checkbox" checked={interactive} onChange={(e) => setInteractive(e.target.checked)} />
          <span>Stir it with the cursor over empty desktop</span>
        </label>
      )}
    </section>
  )
}

function WallpaperThumb({ id }: { id: WallpaperId }) {
  if (id === 'fluid-grid') {
    return (
      <div className={`${styles.wallpaperThumb} ${styles.fluidThumb}`}>
        <FluidGridPreview className={styles.thumbArt} label="Fluid grid preview" />
      </div>
    )
  }
  return <div className={styles.wallpaperThumb} style={{ background: 'var(--wallpaper, var(--color-bg))' }} />
}

function VibePreview({ vibeId, active }: { vibeId: string; active: boolean }) {
  const previews: Record<string, ReactElement> = {
    gnome: (
      <svg width="80" height="48" viewBox="0 0 80 48">
        <rect width="80" height="48" rx="4" fill="#1a1a2e" />
        <rect x="0" y="0" width="80" height="8" rx="2" fill="#252540" />
        <rect x="4" y="12" width="72" height="28" rx="4" fill="#252540" />
        <rect x="24" y="42" width="32" height="5" rx="2.5" fill="#333360" />
      </svg>
    ),
    tiles: (
      <svg width="80" height="48" viewBox="0 0 80 48">
        <rect width="80" height="48" rx="4" fill="#1a0d2e" />
        <rect x="0" y="0" width="80" height="10" rx="2" fill="#2d1f50" />
        <rect x="4" y="14" width="34" height="26" rx="5" fill="#3d2a70" stroke="#7B2FFF" strokeWidth="1.5" />
        <rect x="42" y="14" width="34" height="26" rx="5" fill="#3d2a70" stroke="#7B2FFF" strokeWidth="1.5" />
        <rect x="20" y="41" width="40" height="6" rx="3" fill="#3d2a70" stroke="#7B2FFF" strokeWidth="1.5" />
      </svg>
    ),
    macos: (
      <svg width="80" height="48" viewBox="0 0 80 48">
        <rect width="80" height="48" rx="4" fill="#1a1a2e" />
        <rect x="0" y="0" width="80" height="7" rx="2" fill="rgba(255,255,255,0.05)" />
        <rect x="6" y="10" width="68" height="30" rx="8" fill="rgba(255,255,255,0.08)" />
        <rect x="4" y="1.5" width="3" height="3" rx="1.5" fill="#ff5f57" />
        <rect x="9" y="1.5" width="3" height="3" rx="1.5" fill="#ffbd2e" />
        <rect x="14" y="1.5" width="3" height="3" rx="1.5" fill="#28c840" />
        <rect x="22" y="42" width="36" height="5" rx="2.5" fill="rgba(255,255,255,0.08)" />
      </svg>
    ),
  }
  return (
    <div className={`${styles.vibePreview} ${active ? styles.vibePreviewActive : ''}`}>
      {previews[vibeId]}
    </div>
  )
}

function ThemeSwatch({ vars }: { vars: Record<string, string> }) {
  return (
    <div
      className={styles.swatch}
      style={{ background: vars['--color-bg'] ?? '#111' }}
    >
      <div
        className={styles.swatchAccent}
        style={{ background: vars['--color-accent'] ?? '#fff' }}
      />
      <div
        className={styles.swatchSecondary}
        style={{ background: vars['--color-secondary'] ?? '#888' }}
      />
    </div>
  )
}
