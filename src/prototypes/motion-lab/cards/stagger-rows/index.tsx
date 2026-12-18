import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import shared from '../shared/shared.module.css'

const ROWS = ['Design review', 'Ship v2 notes', 'Reply to Sam', 'Book flights', 'Water plants']

function StaggerRows({ crafted }: DemoProps) {
  const { t } = useMotion()
  return (
    <ul className={shared.rows}>
      {ROWS.map((row, i) => (
        <motion.li
          key={row}
          className={shared.rowItem}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          // Crafted: each row starts one stagger step after the one above it.
          transition={{ ...t.base, delay: t.fast.duration + (crafted ? i * t.stagger : 0) }}
        >
          <i />
          {row}
        </motion.li>
      ))}
    </ul>
  )
}

const card: CardManifest = {
  id: 'stagger-rows',
  entries: [{ number: '3.1', section: 'timing' }],
  title: 'Stagger list rows',
  principle: 'Rows cascade in about 50ms apart instead of all arriving at once.',
  before: 'All rows at once',
  after: 'Rows cascade',
  autoplay: true,
  // Follows the global --stagger token.
  Demo: StaggerRows,
}

export default card
