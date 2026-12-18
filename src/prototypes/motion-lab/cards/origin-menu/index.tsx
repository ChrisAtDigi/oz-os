import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useOnClickOutside } from '../../../../hooks/useOnClickOutside'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './menu.module.css'

const ITEMS = ['Rename', 'Duplicate', 'Share link', 'Move to…', 'Delete']

function OriginMenu({ crafted }: DemoProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { tokens, t } = useMotion()
  useOnClickOutside(ref, () => setOpen(false))

  return (
    <div ref={ref} className={styles.anchor}>
      <button
        type="button"
        className={demo.iconBtn}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        onClick={() => setOpen((v) => !v)}
      >
        ⋯
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="menu"
            className={`${demo.surface} ${styles.menu}`}
            // Crafted: grow out of the trigger's corner. Naive: from the centre.
            style={{ transformOrigin: crafted ? 'top right' : 'center' }}
            initial={{ opacity: 0, scale: tokens.popScale }}
            animate={{ opacity: 1, scale: 1, transition: t.base }}
            exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
          >
            {ITEMS.map((item) => (
              <li key={item} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className={`${styles.item} ${item === 'Delete' ? styles.delete : ''}`}
                  onClick={() => setOpen(false)}
                >
                  {item}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

const card: CardManifest = {
  id: 'origin-menu',
  entries: [{ number: '2.7', section: 'micro' }],
  title: 'Origin-aware menu',
  principle: 'The menu scales in from the corner nearest its trigger, not from its centre.',
  before: 'Grows from the centre',
  after: 'Grows from the ⋯ button',
  Demo: OriginMenu,
}

export default card
