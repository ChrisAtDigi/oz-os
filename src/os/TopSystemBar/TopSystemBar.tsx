import { useCallback, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ControlCenterDropdown } from '../ControlCenter/ControlCenterDropdown'
import { launchPrototype } from '../launch'
import { useTheme } from '../../themes/ThemeProvider'
import { themes } from '../../themes/tokens'
import { useThemeStore } from '../../stores/themeStore'
import { Clock } from './Clock'
import styles from './TopSystemBar.module.css'

const PANEL_ID = 'oz-control-center'

export function TopSystemBar() {
  const [controlOpen, setControlOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setControlOpen(false), [])

  const { themeId } = useTheme()
  const custom = useThemeStore((s) => s.customVars)
  const themeLabel = custom ? 'Custom' : (themes.find((t) => t.id === themeId)?.label ?? '')

  return (
    <>
      <header className={styles.bar} data-vibe-topbar>
        {/* Left — Activities */}
        <div className={styles.left}>
          <button className={styles.activities} onClick={() => launchPrototype('launcher')}>Prototypes</button>
        </div>

        {/* Center — Clock */}
        <div className={styles.center}>
          <Clock />
        </div>

        {/* Right — Control Center */}
        <div className={styles.right}>
          <button
            ref={triggerRef}
            className={`${styles.sysIcon} ${controlOpen ? styles.sysIconOpen : ''}`}
            onClick={() => setControlOpen((v) => !v)}
            aria-label={`Control Center, theme ${themeLabel}`}
            aria-expanded={controlOpen}
            aria-controls={controlOpen ? PANEL_ID : undefined}
          >
            <span className={styles.accentDot} aria-hidden />
            <span className={styles.iconLabel}>{themeLabel}</span>
            <SlidersIcon />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {controlOpen && <ControlCenterDropdown id={PANEL_ID} onClose={close} triggerRef={triggerRef} />}
      </AnimatePresence>
    </>
  )
}

function SlidersIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      <path d="M2 4.5h7M13 4.5h1M2 11.5h1M7 11.5h7" />
      <circle cx="11" cy="4.5" r="1.8" />
      <circle cx="5" cy="11.5" r="1.8" />
    </svg>
  )
}
