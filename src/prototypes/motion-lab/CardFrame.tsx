import { useEffect, useRef, useState } from 'react'
import { launchPrototype } from '../../os/launch'
import { useWindowFrame } from '../../os/WindowManager/WindowContext'
import { useCardParams } from './cards/paramsStore'
import type { CardManifest } from './cards/types'
import styles from './CardFrame.module.css'

interface Props {
  card: CardManifest
  number: string
  /** Larger panes, used in the focus view. */
  large?: boolean
  onFocus?: () => void
}

/**
 * The frame every card shares: Before and After at identical size, a label
 * strip naming the principle, and a replay button.
 *
 * Replay works by remounting the demos, so a demo needs no reset logic: its
 * starting state is whatever it renders first.
 */
export function CardFrame({ card, number, large, onFocus }: Props) {
  const params = useCardParams(card)
  const { visible } = useWindowFrame()
  const ref = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [playKey, setPlayKey] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.6,
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Self-playing cards wait until they can be seen, and start again each time
  // they come back into view.
  const mounted = card.autoplay ? inView && visible : true
  const { Demo } = card
  const single = card.layout === 'single'

  return (
    <article ref={ref} className={`${styles.card} ${large ? styles.large : ''}`}>
      <div className={`${styles.stage} ${single ? styles.single : ''}`}>
        {!single && (
          <div className={styles.pane}>
            <span className={styles.tag}>Before</span>
            <div className={styles.demo}>
              {mounted && <Demo key={`b${playKey}`} crafted={false} params={params} />}
            </div>
            <span className={styles.caption}>{card.before}</span>
          </div>
        )}
        <div className={`${styles.pane} ${styles.after}`}>
          {!single && <span className={`${styles.tag} ${styles.tagAfter}`}>After</span>}
          <div className={styles.demo}>
            {mounted && <Demo key={`a${playKey}`} crafted params={params} />}
          </div>
          {!single && <span className={styles.caption}>{card.after}</span>}
        </div>
      </div>

      <footer className={styles.strip}>
        <span className={styles.number}>{number}</span>
        <div className={styles.labels}>
          <h3 className={styles.title}>{card.title}</h3>
          <p className={styles.principle}>{card.principle}</p>
        </div>
        <div className={styles.actions}>
          {card.opens && (
            <button className={styles.open} onClick={() => launchPrototype(card.opens!)}>
              Open
            </button>
          )}
          <button
            className={styles.iconButton}
            onClick={() => setPlayKey((k) => k + 1)}
            title="Replay"
            aria-label={`Replay ${card.title}`}
          >
            ↻
          </button>
          {onFocus && (
            <button
              className={styles.iconButton}
              onClick={onFocus}
              title="Focus and tune"
              aria-label={`Focus ${card.title}`}
            >
              ⤢
            </button>
          )}
        </div>
      </footer>
    </article>
  )
}
