import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { defaultThemeId, familyOf, themeById, themes, type Appearance, type ThemeId } from '../themes/tokens'
import { defaultVibeId, type VibeId } from '../vibes/types'

interface ThemeState {
  themeId: ThemeId
  vibeId: VibeId
  /** Light, dark or follow the system, for themes that come in both. */
  appearance: Appearance
  /**
   * Colour variables laid over the chosen theme, set by the colour tool's
   * "Apply to OZ". Temporary: cleared by picking a theme or reloading.
   */
  customVars: Record<string, string> | null
  setTheme: (id: ThemeId) => void
  setVibe: (id: VibeId) => void
  setAppearance: (appearance: Appearance) => void
  setCustomVars: (vars: Record<string, string> | null) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: defaultThemeId,
      vibeId: defaultVibeId,
      appearance: 'system',
      customVars: null,
      setTheme: (id) =>
        set((s) => {
          // Moving to a different theme switches to the vibe it looks best with;
          // the vibe can still be changed afterwards.
          const suggested = themeById(id)?.suggestedVibe
          const newFamily = familyOf(id) !== familyOf(s.themeId)
          return {
            themeId: id,
            customVars: null,
            vibeId: suggested && newFamily ? suggested : s.vibeId,
          }
        }),
      setVibe: (id) => set({ vibeId: id }),
      setAppearance: (appearance) => set({ appearance }),
      setCustomVars: (vars) => set({ customVars: vars }),
    }),
    {
      name: 'oz-ui-theme',
      partialize: (s) => ({ themeId: s.themeId, vibeId: s.vibeId, appearance: s.appearance }),
      // Ignore a saved theme this build does not know.
      merge: (saved, current) => {
        const v = (saved ?? {}) as Partial<ThemeState>
        return {
          ...current,
          ...v,
          themeId: themes.some((t) => t.id === v.themeId) ? (v.themeId as ThemeId) : current.themeId,
          appearance: v.appearance === 'light' || v.appearance === 'dark' ? v.appearance : 'system',
        }
      },
    }
  )
)
