import { lazy, Suspense, useEffect } from 'react'
import { TopSystemBar } from './TopSystemBar/TopSystemBar'
import { Dock } from './Dock/Dock'
import { WindowManager } from './WindowManager/WindowManager'
import { NavBar } from './NavBar/NavBar'
import { useWallpaperStore } from '../stores/wallpaperStore'
import { useDisplayStore } from '../stores/displayStore'
import { useWindowStore } from '../stores/windowStore'
import { useDeviceAttr, useDeviceMode } from './useDeviceMode'
import styles from './Desktop.module.css'

// Loaded only when chosen, so the default desktop carries no WebGL code.
const FluidWallpaper = lazy(() => import('./wallpapers/FluidWallpaper'))
const PulseWallpaper = lazy(() => import('./wallpapers/PulseWallpaper'))

export function Desktop() {
  const wallpaperId = useWallpaperStore((s) => s.wallpaperId)
  const interactive = useWallpaperStore((s) => s.interactive)
  const brightness = useDisplayStore((s) => s.brightness)
  const device = useDeviceMode()
  useDeviceAttr(device)

  // Switching into tablet mode makes every open window full screen.
  useEffect(() => {
    if (device === 'tablet') useWindowStore.getState().maximizeAll()
  }, [device])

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

      {/* Tablet mode's Back / Home / open windows / Pause bar */}
      <NavBar />

      {/* Brightness: a dimming layer over everything that lets clicks through. */}
      {brightness < 1 && <div className={styles.dimmer} style={{ opacity: 1 - brightness }} aria-hidden />}
    </div>
  )
}
