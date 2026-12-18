import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { resolveParams, type CardManifest } from './types'

interface ParamsState {
  /** cardId → param key → value. Only values that differ from defaults. */
  overrides: Record<string, Record<string, number>>
  setParam: (cardId: string, key: string, value: number) => void
  resetCard: (cardId: string) => void
}

export const useParamsStore = create<ParamsState>()(
  persist(
    (set) => ({
      overrides: {},
      setParam: (cardId, key, value) =>
        set((s) => ({
          overrides: { ...s.overrides, [cardId]: { ...s.overrides[cardId], [key]: value } },
        })),
      resetCard: (cardId) =>
        set((s) => {
          const next = { ...s.overrides }
          delete next[cardId]
          return { overrides: next }
        }),
    }),
    { name: 'oz-os-card-params' }
  )
)

/** Live parameter values for a card: its defaults with any tuning applied. */
export function useCardParams(card: CardManifest): Record<string, number> {
  const overrides = useParamsStore((s) => s.overrides[card.id])
  return useMemo(() => resolveParams(card, overrides), [card, overrides])
}
