import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { defaultThemeId, type ThemeId } from '../themes/tokens'
import { defaultVibeId, type VibeId } from '../vibes/types'

interface ThemeState {
  themeId: ThemeId
  vibeId: VibeId
  /**
   * Colour variables laid over the chosen theme, set by the colour tool's
   * "Apply to OZ". Temporary: cleared by picking a theme or reloading.
   */
  customVars: Record<string, string> | null
  setTheme: (id: ThemeId) => void
  setVibe: (id: VibeId) => void
  setCustomVars: (vars: Record<string, string> | null) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: defaultThemeId,
      vibeId: defaultVibeId,
      customVars: null,
      setTheme: (id) => set({ themeId: id, customVars: null }),
      setVibe: (id) => set({ vibeId: id }),
      setCustomVars: (vars) => set({ customVars: vars }),
    }),
    {
      name: 'oz-ui-theme',
      partialize: (s) => ({ themeId: s.themeId, vibeId: s.vibeId }),
    }
  )
)
