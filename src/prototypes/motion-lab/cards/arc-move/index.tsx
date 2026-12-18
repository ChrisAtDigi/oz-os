import { useState } from 'react'
import { useAnimate } from 'framer-motion'
import { useMotion, type Bezier } from '../../../../motion'
import demo from '../demo.module.css'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'
import styles from './arc.module.css'

const LINEAR: Bezier = [0, 0, 1, 1]

/** From the button (bottom left) to the cart (top right). Layout facts. */
const PATH = { x: 118, y: -74 }

function ArcMove({ crafted, params }: DemoProps) {
  const [count, setCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [dot, animate] = useAnimate<HTMLSpanElement>()
  const { tokens, t, reduced } = useMotion()

  async function add() {
    if (busy) return
    setBusy(true)
    const duration = reduced ? 0 : t.seconds(params.duration)
    await animate(dot.current, { x: 0, y: 0, opacity: 1, scale: 1 }, { duration: 0 })
    if (crafted && !reduced) {
      // An arc: steady sideways, while height eases up and over like a thrown object.
      await Promise.all([
        animate(dot.current, { x: PATH.x }, { duration, ease: LINEAR }),
        animate(dot.current, { y: [0, PATH.y - params.arc, PATH.y] }, { duration, ease: [tokens.easeOut, tokens.easeInOut], times: [0, 0.55, 1] }),
      ])
    } else {
      await animate(dot.current, { x: PATH.x, y: PATH.y }, { duration, ease: tokens.easeInOut })
    }
    await animate(dot.current, { opacity: 0, scale: 0.4 }, { duration: reduced ? 0 : t.fast.duration })
    setCount((c) => c + 1)
    setBusy(false)
  }

  return (
    <div className={shared.stage}>
      <span className={styles.cart} aria-label={`Cart, ${count} items`}>
        🛒<b>{count}</b>
      </span>
      <button type="button" className={`${demo.btn} ${styles.add}`} onClick={add}>
        Add to cart
      </button>
      <span ref={dot} className={styles.dot} />
    </div>
  )
}

const card: CardManifest = {
  id: 'arc-move',
  entries: [{ number: '3.8', section: 'timing' }],
  title: 'Move in arcs',
  principle: 'The item travels a natural arc to the cart instead of a straight line.',
  before: 'Flies in a straight line',
  after: 'Travels an arc',
  params: [
    { key: 'arc', label: 'Arc height', default: 34, min: 0, max: 80, step: 2, unit: 'px' },
    { key: 'duration', label: 'Flight time', default: 620, min: 200, max: 2000, step: 20, unit: 'ms' },
  ],
  Demo: ArcMove,
}

export default card
