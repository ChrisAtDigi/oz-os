import { useId, useState } from 'react'
import { motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './heart.module.css'

const HEART =
  'M24 41S5 29.5 5 16.5C5 10.2 9.9 6 15.2 6c3.6 0 6.9 1.9 8.8 4.9C25.9 7.900 29.2 6 32.800 6 38.100 6 43 10.200 43 16.500 43 29.500 24 41 24 41z'

/** Two wavelengths wide, so it can slide sideways by one without a seam. */
const WAVE = 'M-48 0 q6 -5 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V60 H-48 Z'

function LiquidHeart({ crafted, params }: DemoProps) {
  const [liked, setLiked] = useState(false)
  const clip = useId()
  const { tokens, t, reduced } = useMotion()
  const rise = t.seconds(params.rise)
  const drain = t.seconds(params.drain)
  const animated = crafted && !reduced

  return (
    <button
      type="button"
      className={styles.button}
      aria-pressed={liked}
      aria-label={liked ? 'Unlike' : 'Like'}
      onClick={() => setLiked((v) => !v)}
    >
      <svg width="64" height="64" viewBox="0 0 48 48" fill="none">
        <defs>
          <clipPath id={clip}>
            <path d={HEART} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          {animated ? (
            // The liquid rises from below the heart while its surface slides sideways,
            // and drains back out the same way, sloshing in the other direction.
            <motion.path
              d={WAVE}
              fill="#ff3b6b"
              initial={false}
              animate={{ y: liked ? 2 : 52, x: liked ? 24 : 0 }}
              transition={{
                y: { duration: liked ? rise : drain, ease: liked ? tokens.easeOut : tokens.easeInOut },
                x: { duration: (liked ? rise : drain) * params.slosh, ease: tokens.easeInOut },
              }}
            />
          ) : (
            liked && <rect width="48" height="48" fill="#ff3b6b" />
          )}
        </g>
        <path
          d={HEART}
          stroke={liked ? '#ff3b6b' : 'currentColor'}
          strokeWidth="2.4"
          strokeLinejoin="round"
          // The outline keeps its colour until the liquid has nearly gone.
          style={{ transition: animated && !liked ? `stroke ${drain * 0.4}s linear ${drain * 0.6}s` : 'none' }}
        />
      </svg>
    </button>
  )
}

const card: CardManifest = {
  id: 'liquid-heart',
  entries: [{ number: '2.10', section: 'micro' }],
  title: 'Liquid heart',
  principle: 'On tap the heart fills from the bottom with a wavy, liquid surface, and drains the same way when untapped.',
  before: 'Fills instantly',
  after: 'Fills like liquid',
  params: [
    { key: 'rise', label: 'Fill time', default: 900, min: 200, max: 3000, step: 50, unit: 'ms' },
    { key: 'drain', label: 'Drain time', default: 700, min: 200, max: 3000, step: 50, unit: 'ms' },
    { key: 'slosh', label: 'Slosh length', default: 1.4, min: 0.5, max: 3, step: 0.1, unit: '×' },
  ],
  Demo: LiquidHeart,
}

export default card
