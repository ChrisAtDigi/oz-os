import { lazy, Suspense } from 'react'
import { TopSystemBar } from './TopSystemBar/TopSystemBar'
import { Dock } from './Dock/Dock'
import { WindowManager } from './WindowManager/WindowManager'
import { useWallpaperStore } from '../stores/wallpaperStore'
import { useDisplayStore } from '../stores/displayStore'
import styles from './Desktop.module.css'

// Loaded only when chosen, so the default desktop carries no WebGL code.
const FluidWallpaper = lazy(() => import('./wallpapers/FluidWallpaper'))
const PulseWallpaper = lazy(() => import('./wallpapers/PulseWallpaper'))

export function Desktop() {
  const wallpaperId = useWallpaperStore((s) => s.wallpaperId)
  const interactive = useWallpaperStore((s) => s.interactive)
  const brightness = useDisplayStore((s) => s.brightness)

  return (
    <div className={styles.desktop}>
      {/* The theme gradient is always underneath, so a live background never flashes empty while it loads. */}
      <div className={styles.wallpaper} data-oz-wallpaper />
      {wallpaperId === 'pulse' && (
        <Suspense fallback={null}>
          <PulseWallpaper />
        </Suspense>
      )}
      {wallpaperId === 'fluid-grid' && (
        <Suspense fallback={null}>
          <FluidWallpaper interactive={interactive} />
        </Suspense>
      )}

      {/* OS Chrome */}
      <TopSystemBar />

      {/* Window layer */}
      <main className={styles.workspace} data-oz-workspace>
        <WindowManager />
      </main>

      {/* Dock */}
      <Dock />

      {/* Brightness: a dimming layer over everything that lets clicks through. */}
      {brightness < 1 && <div className={styles.dimmer} style={{ opacity: 1 - brightness }} aria-hidden />}
    </div>
  )
}
