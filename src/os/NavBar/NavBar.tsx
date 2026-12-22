import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { registry } from '../../prototypes/registry'
import { useWindowStore } from '../../stores/windowStore'
import { useMotion } from '../../motion'
import { useDeviceMode } from '../useDeviceMode'
import { Switcher } from './Switcher'
import { pauseTargetOnSwitch, topShowing } from './topWindow'
import styles from './NavBar.module.css'

/**
 * Tablet mode's bottom bar: Back, Home, open windows and (for games) Pause.
 * It shows only while a window is on screen; on the desktop the dock is back.
 */
export function NavBar() {
  const tablet = useDeviceMode() === 'tablet'
  const windows = useWindowStore((s) => s.windows)
  const { goBack, goHome, requestPause } = useWindowStore()
  const { t, reduced } = useMotion()
  const [switching, setSwitching] = useState(false)

  const isPausable = (appId: string) => !!registry.byId[appId]?.pausable
  const top = topShowing(windows)
  const pausable = !!top && isPausable(top.appId)

  // The open-windows view covers the game without taking its focus, so pause it first.
  function openSwitcher() {
    const target = pauseTargetOnSwitch(windows, isPausable)
    if (target) requestPause(target)
    setSwitching(true)
  }

  if (!tablet) return null

  return (
    <>
      <AnimatePresence>
        {top && (
          <motion.nav
            className={styles.wrapper}
            aria-label="Navigation"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0, transition: t.base }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24, transition: t.exit }}
          >
            <div className={styles.bar}>
              <NavButton label="Back" onTap={goBack}>
                <path d="M16 5 L7 12 L16 19 Z" />
              </NavButton>
              <NavButton label="Home" onTap={goHome}>
                <circle cx="12" cy="12" r="7" />
              </NavButton>
              <NavButton label="Open windows" onTap={openSwitcher}>
                <rect x="5.5" y="5.5" width="13" height="13" rx="3" />
              </NavButton>
              {pausable && (
                <NavButton label="Pause" onTap={() => requestPause(top.id)}>
                  <rect x="7" y="5.5" width="3.5" height="13" rx="1.2" className={styles.fill} />
                  <rect x="13.5" y="5.5" width="3.5" height="13" rx="1.2" className={styles.fill} />
                </NavButton>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
      <AnimatePresence>{switching && <Switcher onClose={() => setSwitching(false)} />}</AnimatePresence>
    </>
  )
}

function NavButton({ label, onTap, children }: { label: string; onTap: () => void; children: ReactNode }) {
  const { t, reduced } = useMotion()
  return (
    <motion.button
      type="button"
      className={styles.button}
      aria-label={label}
      title={label}
      onClick={onTap}
      // The liquid squish; none under reduced motion.
      whileTap={reduced ? undefined : { scaleX: 1.12, scaleY: 0.86 }}
      transition={t.spring.snappy}
    >
      <svg viewBox="0 0 24 24" className={styles.glyph} aria-hidden>
        {children}
      </svg>
    </motion.button>
  )
}
