import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import demo from '../demo.module.css'
import shared from '../shared/shared.module.css'
import { formatSeconds, useTimedTask } from '../shared/useTimedTask'
import type { CardManifest, DemoProps } from '../types'
import styles from './fitts.module.css'

function FittsLaw({ crafted, params }: DemoProps) {
  const { tokens, t } = useMotion()
  const task = useTimedTask(t.seconds(params.rest) * 1000)

  return (
    <div className={shared.stage}>
      <AnimatePresence>
        {task.shown && (
          <motion.div
            role="dialog"
            aria-label="Welcome back"
            className={`${demo.surface} ${styles.modal}`}
            initial={{ opacity: 0, scale: tokens.popScale }}
            animate={{ opacity: 1, scale: 1, transition: t.base }}
            exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
          >
            <strong className={shared.dialogTitle}>Welcome back</strong>
            <span className={shared.dialogText}>You have 3 new updates.</span>
            {crafted ? (
              // Big, and right where the eye and pointer already are.
              <button type="button" className={`${demo.btn} ${styles.gotIt}`} onClick={task.complete}>
                Got it
              </button>
            ) : (
              // Tiny, and as far from the content as the modal allows.
              <button type="button" className={styles.tinyClose} onClick={task.complete} aria-label="Close">
                ×
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <span className={`${shared.readout} ${styles.readout}`}>
        Last dismissed in <b>{formatSeconds(task.lastMs)}</b>
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'fitts-law',
  entries: [{ number: '4.1', section: 'laws' }],
  title: "Fitts's law",
  principle: 'Bigger, closer targets are faster to hit. Dismiss both and compare your times.',
  before: 'Tiny, far "×"',
  after: 'Big, close "Got it"',
  params: [{ key: 'rest', label: 'Reappears after', default: 900, min: 300, max: 3000, step: 100, unit: 'ms' }],
  Demo: FittsLaw,
}

export default card
