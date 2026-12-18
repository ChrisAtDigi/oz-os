import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ControlCenterDropdown } from '../ControlCenter/ControlCenterDropdown'
import { launchPrototype } from '../launch'
import { Clock } from './Clock'
import styles from './TopSystemBar.module.css'

export function TopSystemBar() {
  const [controlOpen, setControlOpen] = useState(false)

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

        {/* Right — System icons */}
        <div className={styles.right}>
          <button
            className={styles.sysIcon}
            onClick={() => setControlOpen((v) => !v)}
            aria-label="Control Center"
          >
            <span>▲</span>
            <span className={styles.iconLabel}>wifi · 100%</span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {controlOpen && (
          <ControlCenterDropdown onClose={() => setControlOpen(false)} />
        )}
      </AnimatePresence>
    </>
  )
}
