import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type WallpaperId = 'theme' | 'pulse' | 'fluid-grid'

export interface WallpaperOption {
  id: WallpaperId
  label: string
  description: string
  /** Animated, and can react to the cursor. */
  live: boolean
}

export const wallpapers: WallpaperOption[] = [
  { id: 'theme', label: 'Theme gradient', description: 'The colour theme’s own background.', live: false },
  { id: 'pulse', label: 'Colour pulse', description: 'Soft glows of the theme’s colours that slowly breathe.', live: false },
  { id: 'fluid-grid', label: 'Fluid grid', description: 'A live fluid shown through a grid of squares.', live: true },
]

interface WallpaperState {
  wallpaperId: WallpaperId
  /** Live backgrounds react to the cursor over bare desktop. */
  interactive: boolean
  setWallpaper: (id: WallpaperId) => void
  setInteractive: (on: boolean) => void
}

export const useWallpaperStore = create<WallpaperState>()(
  persist(
    (set) => ({
      wallpaperId: 'theme',
      interactive: true,
      setWallpaper: (id) => set({ wallpaperId: id }),
      setInteractive: (on) => set({ interactive: on }),
    }),
    {
      name: 'oz-os-wallpaper',
      // Ignore a saved id this build does not know.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<WallpaperState>
        const known = wallpapers.some((w) => w.id === s.wallpaperId)
        return {
          ...current,
          wallpaperId: known ? (s.wallpaperId as WallpaperId) : current.wallpaperId,
          interactive: typeof s.interactive === 'boolean' ? s.interactive : current.interactive,
        }
      },
    }
  )
)
