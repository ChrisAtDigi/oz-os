import { lazy, Suspense } from 'react'
import { TopSystemBar } from './TopSystemBar/TopSystemBar'
import { Dock } from './Dock/Dock'
import { WindowManager } from './WindowManager/WindowManager'
import { useWallpaperStore } from '../stores/wallpaperStore'
import styles from './Desktop.module.css'

// Loaded only when chosen, so the default desktop carries no WebGL code.
const FluidWallpaper = lazy(() => import('./wallpapers/FluidWallpaper'))

export function Desktop() {
  const wallpaperId = useWallpaperStore((s) => s.wallpaperId)
  const interactive = useWallpaperStore((s) => s.interactive)

  return (
    <div className={styles.desktop}>
      {/* The theme gradient is always underneath, so a live background never flashes empty while it loads. */}
      <div className={styles.wallpaper} data-oz-wallpaper />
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
    </div>
  )
}
