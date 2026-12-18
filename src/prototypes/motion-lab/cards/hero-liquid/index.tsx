import type { CardManifest } from '../types'
import styles from './preview.module.css'

/** A still of the rippled headline: one SVG displacement filter, drawn once. */
function LiquidPreview() {
  return (
    <div className={styles.frame}>
      <svg
        className={styles.art}
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="The word Drift, rippled like water"
      >
        <defs>
          <filter id="liquid-card-ripple" x="-10%" y="-20%" width="120%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.045" numOctaves="2" seed="7" result="waves" />
            <feDisplacementMap in="SourceGraphic" in2="waves" scale="16" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <radialGradient id="liquid-card-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffa470" />
            <stop offset="0.72" stopColor="#ffa470" />
            <stop offset="0.76" stopColor="#ff685c" stopOpacity="0.34" />
            <stop offset="1" stopColor="#ff685c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g filter="url(#liquid-card-ripple)">
          <circle cx="212" cy="74" r="66" fill="url(#liquid-card-sun)" />
          <text className={styles.word} x="160" y="118" textAnchor="middle">
            Drift.
          </text>
        </g>
      </svg>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-liquid',
  entries: [{ number: '5.3', section: 'hero' }],
  title: 'Liquid distortion',
  principle: 'The headline ripples like water while you scroll and is calm at rest.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-liquid',
  Demo: LiquidPreview,
}

export default card
