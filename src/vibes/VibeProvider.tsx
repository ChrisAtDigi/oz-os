import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { useThemeStore } from '../stores/themeStore'
import { vibes, type VibeId } from './types'

interface VibeContextValue {
  vibeId: VibeId
  setVibe: (id: VibeId) => void
}

const VibeContext = createContext<VibeContextValue | null>(null)

export function VibeProvider({ children }: { children: ReactNode }) {
  const { vibeId, setVibe } = useThemeStore()

  useEffect(() => {
    const vibe = vibes.find((v) => v.id === vibeId)
    if (!vibe) return

    const root = document.documentElement
    // Apply vibe-specific CSS vars
    Object.entries(vibe.vars).forEach(([key, value]) => {
      root.style.setProperty(key, value)
    })
    // Set data-vibe attribute for CSS targeting
    root.setAttribute('data-vibe', vibeId)
  }, [vibeId])

  return (
    <VibeContext.Provider value={{ vibeId, setVibe }}>
      {children}
    </VibeContext.Provider>
  )
}

export function useVibe() {
  const ctx = useContext(VibeContext)
  if (!ctx) throw new Error('useVibe must be used within VibeProvider')
  return ctx
}
