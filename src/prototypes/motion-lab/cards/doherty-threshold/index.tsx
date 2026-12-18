import { useEffect, useRef, useState } from 'react'
import { useMotion } from '../../../../motion'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'
import styles from './doherty.module.css'

/** The Doherty threshold: feedback slower than this feels like waiting. */
const THRESHOLD_MS = 400

function DohertyThreshold({ crafted, params }: DemoProps) {
  const [liked, setLiked] = useState(false)
  const [pending, setPending] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const { t } = useMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function toggle() {
    if (pending) return
    const next = !liked
    // A pretend server that takes `latency` to answer. Not affected by slow motion.
    setPending(true)
    if (crafted) setLiked(next) // Optimistic: show the result now, confirm later.
    timer.current = window.setTimeout(() => {
      setLiked(next)
      setPending(false)
    }, params.latency)
  }

  const feedbackMs = crafted ? 0 : params.latency
  const ok = feedbackMs < THRESHOLD_MS

  return (
    <div className={shared.column}>
      <button
        type="button"
        className={`${styles.like} ${liked ? styles.liked : ''}`}
        style={{ transitionDuration: `${t.fast.duration}s` }}
        aria-pressed={liked}
        onClick={toggle}
      >
        <span aria-hidden>{liked ? '♥' : '♡'}</span>
        {liked ? 'Liked' : 'Like'} · {128 + (liked ? 1 : 0)}
      </button>
      <span className={shared.readout}>
        Feedback after <b>{feedbackMs === 0 ? 'no wait' : `${feedbackMs} ms`}</b>{' '}
        <span className={ok ? styles.ok : styles.slow}>{ok ? '✓ under 400 ms' : '✗ over 400 ms'}</span>
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'doherty-threshold',
  entries: [{ number: '4.3', section: 'laws' }],
  title: 'Doherty threshold',
  principle: 'Respond in under 400ms. The like updates at once and the server is confirmed in the background.',
  before: 'Waits for the server',
  after: 'Responds instantly',
  params: [{ key: 'latency', label: 'Server delay', default: 900, min: 100, max: 3000, step: 50, unit: 'ms' }],
  Demo: DohertyThreshold,
}

export default card
