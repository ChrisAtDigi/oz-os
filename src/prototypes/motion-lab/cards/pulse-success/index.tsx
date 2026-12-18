import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './pulse.module.css'

function PulseSuccess({ crafted, params }: DemoProps) {
  const [saved, setSaved] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const { t, reduced } = useMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function save() {
    if (saved) return
    setSaved(true)
    timer.current = window.setTimeout(() => setSaved(false), t.seconds(params.rest) * 1000)
  }

  const animateIn = crafted && !reduced

  return (
    <button type="button" className={`${demo.btn} ${styles.button} ${saved ? styles.saved : ''}`} onClick={save}>
      {saved && animateIn && (
        // One soft pulse, starting once the tick has drawn.
        <motion.span
          className={styles.ring}
          initial={{ opacity: params.pulseOpacity, scale: 1 }}
          animate={{ opacity: 0, scale: params.pulseScale }}
          transition={{ ...t.slow, delay: t.base.duration }}
        />
      )}
      {saved && (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
          <motion.path
            d="M3.5 8.5l3 3 6-7"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: animateIn ? 0 : 1 }}
            animate={{ pathLength: 1 }}
            transition={t.base}
          />
        </svg>
      )}
      {saved ? 'Saved' : 'Save'}
    </button>
  )
}

const card: CardManifest = {
  id: 'pulse-success',
  entries: [{ number: '2.11', section: 'micro' }],
  title: 'Pulse to confirm success',
  principle: 'The tick draws itself in, then one soft pulse confirms it worked.',
  before: 'Instant swap',
  after: 'Tick draws, then one pulse',
  params: [
    { key: 'pulseScale', label: 'Pulse size', default: 1.35, min: 1.05, max: 2, step: 0.05, unit: '×' },
    { key: 'pulseOpacity', label: 'Pulse strength', default: 0.5, min: 0.1, max: 1, step: 0.05 },
    { key: 'rest', label: 'Reset after', default: 1800, min: 600, max: 5000, step: 100, unit: 'ms' },
  ],
  Demo: PulseSuccess,
}

export default card
