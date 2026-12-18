import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion, type Bezier } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './progress.module.css'

type Phase = 'idle' | 'loading' | 'done'

const LINEAR: Bezier = [0, 0, 1, 1]

/** Sizes of the one element in each phase. Layout facts, not timings. */
const SHAPE: Record<Phase, { width: number; height: number }> = {
  idle: { width: 124, height: 36 },
  loading: { width: 124, height: 6 },
  done: { width: 36, height: 36 },
}

function ButtonToProgress({ crafted, params }: DemoProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const timers = useRef<number[]>([])
  const { t, reduced } = useMotion()

  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])

  const loadSeconds = t.seconds(params.load)

  function start() {
    if (phase !== 'idle') return
    setPhase('loading')
    timers.current = [
      window.setTimeout(() => setPhase('done'), loadSeconds * 1000 + t.base.duration * 1000),
      window.setTimeout(() => setPhase('idle'), (loadSeconds + t.seconds(params.rest)) * 1000),
    ]
  }

  if (!crafted) {
    // Naive: the same button, with its label swapped at each step.
    return (
      <button type="button" className={styles.plain} onClick={start} disabled={phase !== 'idle'}>
        {phase === 'idle' ? 'Upload' : phase === 'loading' ? 'Uploading…' : 'Done'}
      </button>
    )
  }

  const morph = reduced ? { duration: 0 } : t.base

  return (
    <div className={styles.slot}>
      <motion.button
        type="button"
        className={styles.morph}
        onClick={start}
        disabled={phase !== 'idle'}
        aria-label={phase === 'idle' ? 'Upload' : phase === 'loading' ? 'Uploading' : 'Upload complete'}
        initial={false}
        animate={SHAPE[phase]}
        transition={morph}
      >
        {/* The fill is the progress itself, so it stays under reduced motion. */}
        <motion.span
          className={styles.fill}
          initial={false}
          animate={{ scaleX: phase === 'idle' ? 0 : 1 }}
          transition={phase === 'loading' ? { duration: loadSeconds, ease: LINEAR, delay: morph.duration } : { duration: 0 }}
        />
        <motion.span
          className={styles.label}
          initial={false}
          animate={{ opacity: phase === 'idle' ? 1 : 0 }}
          transition={t.fast}
        >
          Upload
        </motion.span>
        <motion.svg
          className={styles.tick}
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          initial={false}
          animate={{ opacity: phase === 'done' ? 1 : 0 }}
          transition={t.fast}
          aria-hidden
        >
          <motion.path
            d="M3.5 8.5l3 3 6-7"
            stroke="#fff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: phase === 'done' ? 1 : 0 }}
            transition={reduced ? { duration: 0 } : t.base}
          />
        </motion.svg>
      </motion.button>
    </div>
  )
}

const card: CardManifest = {
  id: 'button-progress',
  entries: [{ number: '2.6', section: 'micro' }],
  title: 'Button to progress',
  principle: 'The button itself collapses into a progress bar, fills, then resolves to a tick.',
  before: 'Label swaps',
  after: 'The button becomes the progress',
  params: [
    { key: 'load', label: 'Load time', default: 1600, min: 400, max: 5000, step: 100, unit: 'ms' },
    { key: 'rest', label: 'Reset after', default: 1800, min: 600, max: 5000, step: 100, unit: 'ms' },
  ],
  Demo: ButtonToProgress,
}

export default card
