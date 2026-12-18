import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './rubber.module.css'

const ROWS = ['Inbox', 'Drafts', 'Sent', 'Starred', 'Archive', 'Spam', 'Trash']

/** Row height 26 + list padding 4 × 2; viewport is 124 tall. Layout facts. */
const LIST_HEIGHT = ROWS.length * 26 + 8
const VIEW_HEIGHT = 124

function RubberBand({ crafted, params }: DemoProps) {
  const { t, reduced } = useMotion()
  const elastic = crafted && !reduced

  return (
    <div className={`${demo.surface} ${styles.viewport}`} style={{ height: VIEW_HEIGHT }}>
      <motion.ul
        className={styles.list}
        drag="y"
        dragConstraints={{ top: VIEW_HEIGHT - LIST_HEIGHT, bottom: 0 }}
        // Crafted: pulls past the edge with resistance, then springs back.
        // Naive: stops dead at the edge.
        dragElastic={elastic ? params.elastic : 0}
        dragMomentum={elastic}
        dragTransition={{
          bounceStiffness: t.spring.snappy.stiffness,
          bounceDamping: t.spring.snappy.damping,
        }}
      >
        {ROWS.map((row) => (
          <li key={row} className={styles.row}>
            {row}
          </li>
        ))}
      </motion.ul>
    </div>
  )
}

const card: CardManifest = {
  id: 'rubber-band',
  entries: [{ number: '2.14', section: 'micro' }],
  title: 'Rubber-band past the edge',
  principle: 'The list overscrolls with resistance and springs back, instead of a hard stop.',
  before: 'Drag: hard stop at the edge',
  after: 'Drag: stretches, springs back',
  params: [{ key: 'elastic', label: 'Stretchiness', default: 0.35, min: 0.05, max: 1, step: 0.05 }],
  Demo: RubberBand,
}

export default card
