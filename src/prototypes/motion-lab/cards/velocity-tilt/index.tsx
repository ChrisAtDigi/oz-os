import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './tilt.module.css'

function VelocityTilt({ crafted, params }: DemoProps) {
  const [value, setValue] = useState(25)
  const { t, reduced } = useMotion()
  const target = useMotionValue(0)
  const rotate = useSpring(target, {
    stiffness: t.spring.gentle.stiffness,
    damping: t.spring.gentle.damping,
  })
  const last = useRef({ value: 25, time: 0 })
  const settle = useRef<number | undefined>(undefined)
  const enabled = crafted && !reduced

  useEffect(() => () => window.clearTimeout(settle.current), [])

  function onChange(next: number) {
    setValue(next)
    if (!enabled) return
    const now = performance.now()
    const dt = Math.max(8, now - last.current.time)
    // Speed in slider units per second. The bubble pivots at the thumb, so a
    // negative angle for rightward travel makes its top trail behind.
    const velocity = ((next - last.current.value) / dt) * 1000
    last.current = { value: next, time: now }
    const tilt = Math.max(-params.maxTilt, Math.min(params.maxTilt, -velocity * params.sensitivity))
    target.set(tilt)
    // Upright again once the thumb stops moving.
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => target.set(0), params.settle)
  }

  return (
    <div className={styles.slider}>
      <div className={styles.rail}>
        <div className={styles.fill} style={{ width: `${value}%` }} />
        <div className={styles.anchor} style={{ left: `${value}%` }}>
          <motion.output className={styles.bubble} style={{ rotate: enabled ? rotate : 0 }}>
            {value}
          </motion.output>
          <span className={styles.thumb} />
        </div>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        aria-label="Amount"
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}

const card: CardManifest = {
  id: 'velocity-tilt',
  entries: [{ number: '2.9', section: 'micro' }],
  title: 'Velocity tilt',
  principle: 'The value bubble lags behind the thumb, trailing more the faster you drag, and settles upright.',
  before: 'Bubble stays upright',
  after: 'Drag fast: the bubble trails behind',
  params: [
    { key: 'maxTilt', label: 'Max tilt', default: 12, min: 0, max: 40, step: 1, unit: '°' },
    { key: 'sensitivity', label: 'Sensitivity', default: 0.12, min: 0.02, max: 0.5, step: 0.01 },
    { key: 'settle', label: 'Settle delay', default: 90, min: 30, max: 400, step: 10, unit: 'ms' },
  ],
  Demo: VelocityTilt,
}

export default card
