import { useEffect, useRef, useState } from 'react'
import { useAnimate } from 'framer-motion'
import { useMotion, type Bezier } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './hold.module.css'

/** The fill is a progress meter, so it moves at constant speed. */
const LINEAR: Bezier = [0, 0, 1, 1]

function HoldToConfirm({ crafted, params }: DemoProps) {
  const [done, setDone] = useState(false)
  const [fill, animate] = useAnimate<HTMLSpanElement>()
  const holding = useRef(false)
  const resetTimer = useRef<number | undefined>(undefined)
  const { t } = useMotion()

  useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  function fire() {
    setDone(true)
    resetTimer.current = window.setTimeout(() => {
      setDone(false)
      if (fill.current) animate(fill.current, { scaleX: 0 }, { duration: 0 })
    }, t.seconds(params.rest) * 1000)
  }

  function press() {
    if (done || holding.current) return
    if (!crafted) return fire() // Naive: one click and it is gone.
    holding.current = true
    // The fill is functional feedback, so it is kept under reduced motion.
    animate(fill.current, { scaleX: 1 }, { duration: t.seconds(params.hold), ease: LINEAR }).then(() => {
      if (!holding.current) return
      holding.current = false
      fire()
    })
  }

  function release() {
    if (!holding.current) return
    holding.current = false
    // Let go early: the fill drains back, faster than it filled.
    animate(fill.current, { scaleX: 0 }, t.fast)
  }

  const isHoldKey = (e: React.KeyboardEvent) => e.key === ' ' || e.key === 'Enter'

  return (
    <button
      type="button"
      className={`${demo.btn} ${demo.danger} ${styles.button}`}
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={(e) => isHoldKey(e) && !e.repeat && press()}
      onKeyUp={(e) => isHoldKey(e) && release()}
      onBlur={release}
    >
      <span ref={fill} className={styles.fill} />
      <span className={styles.label}>{done ? 'Deleted' : crafted ? 'Hold to delete' : 'Delete'}</span>
    </button>
  )
}

const card: CardManifest = {
  id: 'hold-confirm',
  entries: [{ number: '2.2', section: 'micro' }],
  title: 'Hold to confirm',
  principle: 'A fill sweeps across while held. Let go early and it drains back; hold to the end and it fires.',
  before: 'One click deletes',
  after: 'Press and hold',
  params: [
    { key: 'hold', label: 'Hold time', default: 1200, min: 400, max: 3000, step: 50, unit: 'ms' },
    { key: 'rest', label: 'Reset after', default: 1400, min: 500, max: 4000, step: 100, unit: 'ms' },
  ],
  Demo: HoldToConfirm,
}

export default card
