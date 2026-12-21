import { createContext, useContext, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useThemeStore } from '../stores/themeStore'
import { resolveThemeId, themeById, type Appearance, type ThemeId } from './tokens'
import { applyVars } from './applyVars'

interface ThemeContextValue {
  /** The theme the user picked. */
  themeId: ThemeId
  /** The theme shown: the picked one, or its light or dark pair. */
  activeThemeId: ThemeId
  appearance: Appearance
  setTheme: (id: ThemeId) => void
  setAppearance: (appearance: Appearance) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const DARK_QUERY = '(prefers-color-scheme: dark)'

function subscribeDark(onChange: () => void) {
  const mq = window.matchMedia(DARK_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** True when the operating system is in dark mode. */
export function useSystemDark(): boolean {
  return useSyncExternalStore(subscribeDark, () => window.matchMedia(DARK_QUERY).matches, () => false)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { themeId, setTheme, customVars, appearance, setAppearance } = useThemeStore()
  const systemDark = useSystemDark()
  const activeThemeId = resolveThemeId(themeId, appearance, systemDark)
  const applied = useRef<Set<string>>(new Set())
  const first = useRef(true)

  useLayoutEffect(() => {
    const theme = themeById(activeThemeId)
    if (!theme) return
    const root = document.documentElement

    // Cross-fade colours and shadows on a switch (not on first paint). The
    // reduced-motion rule in globals.css cancels transitions, so it is instant there.
    let timer: number | undefined
    if (!first.current) {
      root.setAttribute('data-theme-switching', '')
      const ms = parseFloat(getComputedStyle(root).getPropertyValue('--dur-slow')) || 320
      timer = window.setTimeout(() => root.removeAttribute('data-theme-switching'), ms + 50)
    }
    first.current = false

    // A custom palette from the colour tool is laid over the chosen theme.
    applied.current = applyVars(root, { ...theme.vars, ...(customVars ?? {}) }, applied.current)
    root.style.colorScheme = theme.mode
    root.setAttribute('data-theme', theme.id)

    return () => window.clearTimeout(timer)
  }, [activeThemeId, customVars])

  return (
    <ThemeContext.Provider value={{ themeId, activeThemeId, appearance, setTheme, setAppearance }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
