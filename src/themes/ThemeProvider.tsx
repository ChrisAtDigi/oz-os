import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { useThemeStore } from '../stores/themeStore'
import { themes, type ThemeId } from './tokens'

interface ThemeContextValue {
  themeId: ThemeId
  setTheme: (id: ThemeId) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { themeId, setTheme, customVars } = useThemeStore()

  useEffect(() => {
    const theme = themes.find((t) => t.id === themeId)
    if (!theme) return

    const root = document.documentElement
    // A custom palette from the colour tool is laid over the chosen theme.
    Object.entries({ ...theme.vars, ...(customVars ?? {}) }).forEach(([key, value]) => {
      root.style.setProperty(key, value)
    })
  }, [themeId, customVars])

  return (
    <ThemeContext.Provider value={{ themeId, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
