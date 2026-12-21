import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import { applyVars } from '../themes/applyVars'
import { useThemeStore } from '../stores/themeStore'
import { vibes, type VibeId } from './types'

interface VibeContextValue {
  vibeId: VibeId
  setVibe: (id: VibeId) => void
}

const VibeContext = createContext<VibeContextValue | null>(null)

export function VibeProvider({ children }: { children: ReactNode }) {
  const { vibeId, setVibe } = useThemeStore()
  const applied = useRef<Set<string>>(new Set())

  useLayoutEffect(() => {
    const vibe = vibes.find((v) => v.id === vibeId)
    if (!vibe) return

    const root = document.documentElement
    // Apply vibe-specific CSS vars, removing any only the previous vibe set
    applied.current = applyVars(root, vibe.vars, applied.current)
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
