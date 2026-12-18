import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** The dimmest the desktop can go, so it can never be turned fully black. */
export const MIN_BRIGHTNESS = 0.3

export function clampBrightness(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(1, Math.max(MIN_BRIGHTNESS, value))
}

interface DisplayState {
  /** 1 is full brightness; lower values dim the whole desktop. */
  brightness: number
  setBrightness: (value: number) => void
}

export const useDisplayStore = create<DisplayState>()(
  persist(
    (set) => ({
      brightness: 1,
      setBrightness: (value) => set({ brightness: clampBrightness(value) }),
    }),
    {
      name: 'oz-os-display',
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<DisplayState>
        return {
          ...current,
          brightness: typeof s.brightness === 'number' ? clampBrightness(s.brightness) : current.brightness,
        }
      },
    }
  )
)
