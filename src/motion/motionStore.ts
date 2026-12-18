import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  clampToken,
  defaultTokens,
  type Bezier,
  type CurveTokenKey,
  type MotionTokens,
  type NumericTokenKey,
} from './tokens'

interface MotionState {
  tokens: MotionTokens
  slowMotion: boolean
  forceReducedMotion: boolean
  setToken: (key: NumericTokenKey, value: number) => void
  setCurve: (key: CurveTokenKey, curve: Bezier) => void
  setSlowMotion: (on: boolean) => void
  setForceReducedMotion: (on: boolean) => void
  resetTokens: () => void
}

export const useMotionStore = create<MotionState>()(
  persist(
    (set) => ({
      tokens: defaultTokens,
      slowMotion: false,
      forceReducedMotion: false,
      setToken: (key, value) =>
        set((s) => ({ tokens: { ...s.tokens, [key]: clampToken(key, value) } })),
      setCurve: (key, curve) => set((s) => ({ tokens: { ...s.tokens, [key]: curve } })),
      setSlowMotion: (on) => set({ slowMotion: on }),
      setForceReducedMotion: (on) => set({ forceReducedMotion: on }),
      resetTokens: () => set({ tokens: defaultTokens }),
    }),
    {
      name: 'oz-os-motion',
      // Slow motion is an inspection aid; never restore it on reload.
      partialize: (s) => ({ tokens: s.tokens, forceReducedMotion: s.forceReducedMotion }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<MotionState>
        return {
          ...current,
          ...saved,
          // New tokens added later still get their defaults.
          tokens: { ...defaultTokens, ...(saved.tokens ?? {}) },
        }
      },
    }
  )
)
