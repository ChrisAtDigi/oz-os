import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './copy.module.css'

/** Demo data: a made-up share link. */
const LINK = 'example.org/s/4f2a9c'

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 3.5v-1a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function TickIcon() {
  return (
    <svg className={styles.tick} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M3 8.5l3.2 3.2L13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CopyMorph({ crafted, params }: DemoProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const { tokens, t, reduced } = useMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function copy() {
    // The demo is about the feedback, so a refused clipboard is not an error.
    try {
      void navigator.clipboard?.writeText(LINK).catch(() => undefined)
    } catch {
      // No clipboard here.
    }
    window.clearTimeout(timer.current)
    setCopied(true)
    timer.current = window.setTimeout(() => setCopied(false), t.seconds(params.hold) * 1000)
  }

  // Reduced motion keeps the crossfade and drops the scale and blur.
  const hidden = reduced
    ? { opacity: 0 }
    : { opacity: 0, scale: params.scale, filter: `blur(${params.blur}px)` }
  const shown = reduced ? { opacity: 1 } : { opacity: 1, scale: 1, filter: 'blur(0px)' }

  return (
    <div className={styles.wrap}>
      <div className={styles.field}>
        <span className={styles.link}>{LINK}</span>
        <button
          type="button"
          className={`${demo.iconBtn} ${styles.button}`}
          onClick={copy}
          aria-label={crafted && copied ? 'Link copied' : 'Copy link'}
        >
          {crafted ? (
            <AnimatePresence initial={false}>
              <motion.span
                key={copied ? 'tick' : 'copy'}
                className={styles.icon}
                initial={hidden}
                animate={shown}
                exit={hidden}
                transition={{ duration: t.seconds(params.duration), ease: tokens.easeOut }}
              >
                {copied ? <TickIcon /> : <CopyIcon />}
              </motion.span>
            </AnimatePresence>
          ) : (
            // Naive: the icon never changes.
            <span className={styles.icon}>
              <CopyIcon />
            </span>
          )}
        </button>
      </div>

      {/* Naive: the only feedback is this separate note, away from the button. */}
      <span role="status" className={crafted ? `${styles.note} ${styles.unseen}` : `${demo.muted} ${styles.note}`}>
        {copied ? 'Copied' : ''}
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'copy-morph',
  entries: [{ number: '6.4', section: 'extras' }],
  title: 'Copy-to-clipboard morph',
  principle: 'The copy icon itself turns into a tick, holds, then turns back.',
  before: 'Separate “Copied” note',
  after: 'The icon confirms',
  params: [
    { key: 'hold', label: 'Hold', default: 1500, min: 500, max: 4000, step: 100, unit: 'ms' },
    { key: 'duration', label: 'Crossfade', default: 180, min: 60, max: 800, step: 10, unit: 'ms' },
    { key: 'scale', label: 'Start scale', default: 0.8, min: 0.2, max: 1, step: 0.05 },
    { key: 'blur', label: 'Blur', default: 4, min: 0, max: 12, step: 0.5, unit: 'px' },
  ],
  Demo: CopyMorph,
}

export default card
