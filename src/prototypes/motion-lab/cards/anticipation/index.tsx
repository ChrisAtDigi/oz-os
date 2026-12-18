import { useEffect, useRef, useState } from 'react'
import { useAnimate } from 'framer-motion'
import { useMotion } from '../../../../motion'
import demo from '../demo.module.css'
import type { CardManifest, DemoProps } from '../types'

/** How far the icon flies when sent. A layout fact, not a timing. */
const FLIGHT = { x: 46, y: -34 }

function Anticipation({ crafted, params }: DemoProps) {
  const [sent, setSent] = useState(false)
  const [icon, animate] = useAnimate<SVGSVGElement>()
  const timer = useRef<number | undefined>(undefined)
  const { tokens, t, reduced } = useMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function send() {
    if (sent) return
    setSent(true)
    const duration = reduced ? 0 : t.seconds(params.duration)
    if (crafted && !reduced) {
      // Wind up: a small pull backwards first, then the launch.
      await animate(
        icon.current,
        { x: [0, -params.windup, FLIGHT.x], y: [0, params.windup * 0.6, FLIGHT.y], opacity: [1, 1, 0] },
        { duration, ease: tokens.easeInOut, times: [0, 0.35, 1] }
      )
    } else {
      await animate(icon.current, { x: FLIGHT.x, y: FLIGHT.y, opacity: 0 }, { duration, ease: tokens.easeOut })
    }
    timer.current = window.setTimeout(() => {
      if (!icon.current) return
      animate(icon.current, { x: 0, y: 0, opacity: 1 }, { duration: 0 })
      setSent(false)
    }, t.seconds(params.rest) * 1000)
  }

  return (
    <button type="button" className={demo.btn} onClick={send} style={{ overflow: 'visible' }}>
      {sent ? 'Sent' : 'Send'}
      <svg ref={icon} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
        <path d="M14 2 7 9M14 2l-4.5 12L7 9 2 6.500 14 2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

const card: CardManifest = {
  id: 'anticipation',
  entries: [{ number: '3.6', section: 'timing' }],
  title: 'Anticipation',
  principle: 'The send icon winds up backwards a little before it launches.',
  before: 'Icon just leaves',
  after: 'Winds up, then goes',
  params: [
    { key: 'windup', label: 'Wind-up distance', default: 6, min: 0, max: 20, step: 1, unit: 'px' },
    { key: 'duration', label: 'Duration', default: 480, min: 150, max: 1500, step: 10, unit: 'ms' },
    { key: 'rest', label: 'Reset after', default: 900, min: 300, max: 3000, step: 100, unit: 'ms' },
  ],
  Demo: Anticipation,
}

export default card
