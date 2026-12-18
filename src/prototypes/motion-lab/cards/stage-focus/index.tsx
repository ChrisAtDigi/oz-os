import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './stage.module.css'

const FILES = ['Homepage v3', 'Pricing table', 'Onboarding flow']

function StageTheFocus({ crafted, params }: DemoProps) {
  const [open, setOpen] = useState(false)
  const { tokens, t } = useMotion()

  // Crafted: everything behind the dialog steps back. Naive: it carries on competing.
  const behind =
    open && crafted
      ? { filter: `saturate(${params.saturate}) brightness(${params.dim})` }
      : { filter: 'saturate(1) brightness(1)' }

  return (
    <div className={styles.app}>
      <motion.div className={styles.background} initial={false} animate={behind} transition={t.base} inert={open}>
        {FILES.map((file, i) => (
          <div key={file} className={styles.file}>
            <i style={{ background: i === 0 ? 'var(--color-accent)' : 'var(--color-secondary)' }} />
            {file}
          </div>
        ))}
        <button type="button" className={`${demo.btn} ${styles.trigger}`} onClick={() => setOpen(true)}>
          Rename
        </button>
      </motion.div>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Rename project"
            className={`${demo.surface} ${styles.dialog}`}
            initial={{ opacity: 0, scale: tokens.popScale }}
            animate={{ opacity: 1, scale: 1, transition: t.base }}
            exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
          >
            <strong>Rename project</strong>
            <input defaultValue="Homepage v3" aria-label="Project name" />
            <div className={styles.buttons}>
              <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="button" className={styles.save} onClick={() => setOpen(false)}>
                Save
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const card: CardManifest = {
  id: 'stage-focus',
  entries: [{ number: '2.16', section: 'micro' }],
  title: 'Stage the focus',
  principle: 'When a dialog opens, the background dims and desaturates so nothing competes with it.',
  before: 'Background competes',
  after: 'Background steps back',
  params: [
    { key: 'dim', label: 'Brightness behind', default: 0.5, min: 0.1, max: 1, step: 0.05 },
    { key: 'saturate', label: 'Saturation behind', default: 0.3, min: 0, max: 1, step: 0.05 },
  ],
  Demo: StageTheFocus,
}

export default card
