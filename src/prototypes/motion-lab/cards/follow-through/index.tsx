import { useState } from 'react'
import { motion, useAnimate } from 'framer-motion'
import { useMotion } from '../../../../motion'
import demo from '../demo.module.css'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'
import styles from './follow.module.css'

/** How far the card travels. A layout fact, not a timing. */
const TRAVEL = 56

function FollowThrough({ crafted, params }: DemoProps) {
  const [right, setRight] = useState(false)
  const [content, animate] = useAnimate<HTMLDivElement>()
  const { tokens, t, reduced } = useMotion()

  function move() {
    const next = !right
    setRight(next)
    if (crafted && !reduced) {
      // The content lags behind the container, overshoots a touch, then settles.
      const lag = (next ? -1 : 1) * params.lag
      animate(
        content.current,
        { x: [0, lag, -lag * params.overshoot, 0] },
        { duration: t.move.duration * params.settle, ease: tokens.easeOut, times: [0, 0.35, 0.75, 1] }
      )
    }
  }

  return (
    <div className={shared.stage}>
      <motion.button
        type="button"
        className={`${demo.surface} ${styles.card}`}
        initial={false}
        animate={{ x: right ? TRAVEL / 2 : -TRAVEL / 2 }}
        transition={t.move}
        onClick={move}
        aria-label="Move the card"
      >
        <div ref={content} className={styles.content}>
          <i />
          <span>
            <b />
            <b />
          </span>
        </div>
      </motion.button>
    </div>
  )
}

const card: CardManifest = {
  id: 'follow-through',
  entries: [{ number: '3.7', section: 'timing' }],
  title: 'Follow-through',
  principle: 'The inner content settles just after the container, instead of moving as one rigid block.',
  before: 'Click: moves as one block',
  after: 'Click: content settles after',
  params: [
    { key: 'lag', label: 'Content lag', default: 9, min: 0, max: 24, step: 1, unit: 'px' },
    { key: 'overshoot', label: 'Overshoot', default: 0.25, min: 0, max: 1, step: 0.05, unit: '×' },
    { key: 'settle', label: 'Settle length', default: 2, min: 1, max: 4, step: 0.1, unit: '×' },
  ],
  Demo: FollowThrough,
}

export default card
