import { useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './expand.module.css'

function ExpandElement({ crafted }: DemoProps) {
  const [open, setOpen] = useState(false)
  const { t } = useMotion()

  // Crafted: `layout` makes this one element animate between its two sizes.
  // Naive: the same markup with no layout animation, so it swaps instantly.
  const layout = crafted ? { layout: true as const, transition: t.move } : {}
  const inner = crafted ? { layout: 'position' as const, transition: t.move } : {}

  return (
    <div className={styles.stage}>
      <motion.button
        type="button"
        {...layout}
        className={`${demo.surface} ${styles.card} ${open ? styles.open : ''}`}
        style={{ borderRadius: 10 }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <motion.span {...inner} className={styles.thumb} />
        <motion.strong {...inner} className={styles.title}>
          Project brief
        </motion.strong>
        <motion.span {...inner} className={styles.meta}>
          {open ? 'Tap to close' : 'Tap to open'}
        </motion.span>
        {open && (
          <motion.span
            className={styles.detail}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={crafted ? { ...t.base, delay: t.base.duration / 2 } : { duration: 0 }}
          >
            Goals, audience and scope for the spring launch, in one page.
          </motion.span>
        )}
      </motion.button>
    </div>
  )
}

const card: CardManifest = {
  id: 'expand-element',
  entries: [{ number: '2.12', section: 'micro' }],
  title: 'Expand the same element',
  principle: 'The card itself grows into its detail view, instead of being swapped for a new screen.',
  before: 'Swaps to a new view',
  after: 'The same card grows',
  Demo: ExpandElement,
}

export default card
