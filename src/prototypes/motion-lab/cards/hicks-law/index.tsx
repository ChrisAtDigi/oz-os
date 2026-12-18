import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import shared from '../shared/shared.module.css'
import { formatSeconds, useTimedTask } from '../shared/useTimedTask'
import type { CardManifest, DemoProps } from '../types'
import styles from './hick.module.css'

const EIGHT = ['Free', 'Lite', 'Basic', 'Plus', 'Pro', 'Team', 'Business', 'Max']
const THREE = ['Free', 'Pro', 'Team']

function HicksLaw({ crafted, params }: DemoProps) {
  const { t } = useMotion()
  const task = useTimedTask(t.seconds(params.rest) * 1000)
  const options = crafted ? THREE : EIGHT

  return (
    <div className={shared.stage}>
      <span className={styles.prompt}>Pick a plan</span>
      <AnimatePresence>
        {task.shown && (
          <motion.div
            className={`${styles.options} ${crafted ? styles.three : styles.eight}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: t.base }}
            exit={{ opacity: 0, transition: t.exit }}
          >
            {options.map((o) => (
              <button key={o} type="button" className={styles.option} onClick={task.complete}>
                {o}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <span className={`${shared.readout} ${styles.readout}`}>
        Last decision took <b>{formatSeconds(task.lastMs)}</b>
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'hicks-law',
  entries: [{ number: '4.2', section: 'laws' }],
  title: "Hick's law",
  principle: 'Fewer choices, faster decisions. Pick a plan in each and compare your times.',
  before: 'Eight choices',
  after: 'Three choices',
  params: [{ key: 'rest', label: 'Reappears after', default: 900, min: 300, max: 3000, step: 100, unit: 'ms' }],
  Demo: HicksLaw,
}

export default card
