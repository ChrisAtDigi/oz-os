import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './icon.module.css'

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 3.5v-1a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M3 8.5l3.2 3.2L13 4.5" stroke="#3ddc97" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconCrossfade({ crafted, params }: DemoProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const { tokens, t, reduced } = useMotion()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function copy() {
    window.clearTimeout(timer.current)
    setCopied(true)
    timer.current = window.setTimeout(() => setCopied(false), t.seconds(params.rest) * 1000)
  }

  const icon = copied ? <CheckIcon /> : <CopyIcon />

  // Reduced motion keeps the crossfade and drops the scale and blur.
  const hidden = reduced
    ? { opacity: 0 }
    : { opacity: 0, scale: params.scale, filter: `blur(${params.blur}px)` }
  const shown = reduced ? { opacity: 1 } : { opacity: 1, scale: 1, filter: 'blur(0px)' }

  return (
    <button type="button" className={`${demo.iconBtn} ${styles.button}`} onClick={copy} aria-label={copied ? 'Copied' : 'Copy'}>
      {crafted ? (
        <AnimatePresence initial={false}>
          <motion.span
            key={copied ? 'check' : 'copy'}
            className={styles.icon}
            initial={hidden}
            animate={shown}
            exit={hidden}
            transition={{ duration: t.seconds(params.duration), ease: tokens.easeOut }}
          >
            {icon}
          </motion.span>
        </AnimatePresence>
      ) : (
        <span className={styles.icon}>{icon}</span>
      )}
    </button>
  )
}

const card: CardManifest = {
  id: 'icon-crossfade',
  entries: [{ number: '2.13', section: 'micro' }],
  title: 'Crossfade icons with scale + blur',
  principle: 'The old icon shrinks and blurs out while the new one grows and sharpens in.',
  before: 'Icons swap instantly',
  after: 'Scale + blur crossfade',
  params: [
    { key: 'duration', label: 'Duration', default: 180, min: 60, max: 800, step: 10, unit: 'ms' },
    { key: 'scale', label: 'Start scale', default: 0.8, min: 0.2, max: 1, step: 0.05 },
    { key: 'blur', label: 'Blur', default: 4, min: 0, max: 12, step: 0.5, unit: 'px' },
    { key: 'rest', label: 'Reset after', default: 1400, min: 500, max: 4000, step: 100, unit: 'ms' },
  ],
  Demo: IconCrossfade,
}

export default card
