import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { defaultThemeId, type ThemeId } from '../themes/tokens'
import { defaultVibeId, type VibeId } from '../vibes/types'

interface ThemeState {
  themeId: ThemeId
  vibeId: VibeId
  setTheme: (id: ThemeId) => void
  setVibe: (id: VibeId) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: defaultThemeId,
      vibeId: defaultVibeId,
      setTheme: (id) => set({ themeId: id }),
      setVibe: (id) => set({ vibeId: id }),
    }),
    {
      name: 'oz-ui-theme',
    }
  )
)
