import { useState } from 'react'
import { useAnimate } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './toggle.module.css'

/** Distance the knob travels: track 52 − knob 24 − 2 × 3 inset. A layout fact, not a timing. */
const TRAVEL = 22

function Toggle({ crafted, params }: DemoProps) {
  const [on, setOn] = useState(false)
  const [knob, animate] = useAnimate<HTMLSpanElement>()
  const { tokens, t, reduced } = useMotion()
  const duration = reduced ? 0 : t.seconds(params.duration)

  function toggle() {
    const next = !on
    setOn(next)
    animate(knob.current, { x: next ? TRAVEL : 0 }, { duration, ease: tokens.easeOut })
    if (crafted && !reduced) {
      // Squash and stretch: widen while travelling, back to a circle on arrival.
      animate(
        knob.current,
        { scaleX: [1, params.stretch, 1] },
        { duration, ease: tokens.easeInOut, times: [0, 0.45, 1] }
      )
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Wi-Fi"
      className={`${styles.track} ${on ? styles.on : ''}`}
      style={{ transitionDuration: `${duration}s` }}
      onClick={toggle}
    >
      <span ref={knob} className={styles.knob} />
    </button>
  )
}

const card: CardManifest = {
  id: 'toggle-squash',
  entries: [
    { number: '2.1', section: 'micro' },
    { number: '3.5', section: 'timing' },
  ],
  title: 'Toggle squash',
  principle: 'Squash and stretch: the knob stretches while it travels, then settles round.',
  before: 'Rigid knob slides',
  after: 'Stretches in motion',
  params: [
    { key: 'stretch', label: 'Knob stretch', default: 1.3, min: 1, max: 1.8, step: 0.05, unit: '×' },
    { key: 'duration', label: 'Travel time', default: 200, min: 80, max: 800, step: 10, unit: 'ms' },
  ],
  Demo: Toggle,
}

export default card
