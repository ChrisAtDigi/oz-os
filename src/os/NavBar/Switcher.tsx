import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { registry } from '../../prototypes/registry'
import { useWindowStore } from '../../stores/windowStore'
import { useMotion } from '../../motion'
import styles from './Switcher.module.css'

/** The open-windows view: one card per window. Tap to switch, × to close. */
export function Switcher({ onClose }: { onClose: () => void }) {
  const windows = useWindowStore((s) => s.windows)
  const { closeWindow, restoreWindow, focusWindow } = useWindowStore()
  const { t, reduced } = useMotion()
  const panel = useRef<HTMLDivElement>(null)

  // Most recently used first.
  const cards = [...windows].sort((a, b) => b.zIndex - a.zIndex)

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function open(id: string) {
    restoreWindow(id)
    focusWindow(id)
    onClose()
  }

  const pop = reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }

  return (
    <motion.div
      className={styles.backdrop}
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: t.base }}
      exit={{ opacity: 0, transition: t.exit }}
    >
      <div
        ref={panel}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="Open windows"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className={styles.heading}>Open windows</h2>
        {cards.length === 0 ? (
          <p className={styles.empty}>Nothing is open.</p>
        ) : (
          <ul className={styles.grid}>
            {cards.map((w, i) => {
              const m = registry.byId[w.appId]
              return (
                <motion.li
                  key={w.id}
                  className={styles.card}
                  initial={pop}
                  animate={{ opacity: 1, scale: 1, transition: { ...t.base, delay: reduced ? 0 : i * 0.03 } }}
                  exit={pop}
                  layout={!reduced}
                >
                  <button type="button" className={styles.open} onClick={() => open(w.id)}>
                    <span className={styles.icon} aria-hidden>
                      {m?.icon ?? '▢'}
                    </span>
                    <span className={styles.title}>{w.title}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.close}
                    aria-label={`Close ${w.title}`}
                    onClick={() => closeWindow(w.id)}
                  >
                    ×
                  </button>
                </motion.li>
              )
            })}
          </ul>
        )}
        <button type="button" className={styles.done} onClick={onClose}>
          Done
        </button>
      </div>
    </motion.div>
  )
}
