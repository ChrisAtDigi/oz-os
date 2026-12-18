import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { launchPrototype } from '../../os/launch'
import { useMotion } from '../../motion'
import type { PrototypeProps } from '../manifest'
import { CardFrame } from './CardFrame'
import { ParamSliders } from './ParamSliders'
import { cards } from './cards/registry'
import { cardsForSection, sections, type SectionCard, type SectionId } from './cards/types'
import styles from './MotionLab.module.css'

/** Total cards the motion spec describes per section, for the progress count. */
const PLANNED: Record<SectionId, number> = { colour: 1, micro: 16, timing: 11, laws: 3, hero: 10, extras: 13 }

export function MotionLab({ windowId }: PrototypeProps) {
  const [sectionId, setSectionId] = useState<SectionId>('micro')
  const [focused, setFocused] = useState<SectionCard | null>(null)
  const { t } = useMotion()

  const bySection = useMemo(() => {
    const map = {} as Record<SectionId, SectionCard[]>
    for (const s of sections) map[s.id] = cardsForSection(cards, s.id)
    return map
  }, [])

  const section = sections.find((s) => s.id === sectionId)!
  const list = bySection[sectionId]

  useEffect(() => {
    if (!focused) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFocused(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focused])

  return (
    <LayoutGroup id={windowId}>
      <div className={styles.root}>
        <nav className={styles.sidebar} aria-label="Sections">
          <div className={styles.brand}>Motion Lab</div>
          {sections.map((s) => (
            <button
              key={s.id}
              className={`${styles.navItem} ${s.id === sectionId ? styles.active : ''}`}
              onClick={() => {
                setFocused(null)
                setSectionId(s.id)
              }}
              aria-current={s.id === sectionId}
            >
              <span className={styles.navNumber}>{s.number}</span>
              <span className={styles.navLabel}>{s.label}</span>
              <span className={styles.navCount}>
                {bySection[s.id].length}/{PLANNED[s.id]}
              </span>
            </button>
          ))}
          <div className={styles.spacer} />
          <button className={styles.tuneButton} onClick={() => launchPrototype('tuning')}>
            🎛️ Tuning panel
          </button>
        </nav>

        <main className={styles.main} key={sectionId}>
          <header className={styles.header}>
            <h1 className={styles.heading}>
              {section.number}. {section.label}
            </h1>
            <p className={styles.blurb}>{section.blurb}</p>
          </header>

          {list.length === 0 ? (
            <p className={styles.empty}>No cards built in this section yet.</p>
          ) : (
            <div className={styles.grid}>
              {list.map((entry) => (
                <motion.div
                  key={entry.number}
                  layoutId={`card-${entry.number}`}
                  transition={t.move}
                  className={styles.cell}
                >
                  <CardFrame card={entry.card} number={entry.number} onFocus={() => setFocused(entry)} />
                </motion.div>
              ))}
            </div>
          )}
        </main>

        <AnimatePresence>
          {focused && (
            <motion.div
              key="backdrop"
              className={styles.backdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: t.base }}
              exit={{ opacity: 0, transition: t.exit }}
              onClick={() => setFocused(null)}
            >
              <motion.div
                layoutId={`card-${focused.number}`}
                transition={t.move}
                className={styles.focus}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label={`${focused.card.title}, focused`}
              >
                <CardFrame card={focused.card} number={focused.number} large />
                <ParamSliders card={focused.card} onClose={() => setFocused(null)} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  )
}
