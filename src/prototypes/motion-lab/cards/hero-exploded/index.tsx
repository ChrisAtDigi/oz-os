import { LAYERS } from '../../../hero-exploded/layers'
import type { CardManifest } from '../types'
import styles from './preview.module.css'

const W = 46
const H = 98
const STEP = 43

/** A still of the phone pulled apart, drawn flat. The real thing is 3D. */
function ExplodedPreview() {
  // Painted back to front so the nearer layers overlap the further ones.
  const order = LAYERS.map((_, i) => i).reverse()
  return (
    <div className={styles.root}>
      <svg className={styles.art} viewBox="0 0 360 180" role="img" aria-label="A phone separated into six layers">
        <defs>
          <linearGradient id="heroExplodedScreen" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#ffb057" />
            <stop offset="0.4" stopColor="#ff4f7b" />
            <stop offset="0.75" stopColor="#7a3cff" />
            <stop offset="1" stopColor="#101b5c" />
          </linearGradient>
        </defs>
        {order.map((i) => {
          const x = 58 + i * STEP
          const y = 52 - i * 3
          const top = i % 2 === 0
          return (
            <g key={LAYERS[i].id}>
              <g transform={`translate(${x} ${y}) skewY(-14)`}>
                {i === 0 && (
                  <rect width={W} height={H} rx="9" fill="rgba(170,212,255,0.16)" stroke="rgba(214,235,255,0.8)" />
                )}
                {i === 1 && <rect width={W} height={H} rx="9" fill="url(#heroExplodedScreen)" />}
                {i === 2 && (
                  <rect x="2" y="2" width={W - 4} height={H - 4} rx="8" fill="none" stroke="#b5b0a6" strokeWidth="4" />
                )}
                {i === 3 && (
                  <>
                    <rect x="6" y="20" width={W - 12} height={H - 34} rx="4" fill="#1d2026" stroke="#3a3f49" />
                    <rect x="11" y="28" width={W - 22} height="34" rx="1.5" fill="#2f343d" />
                    <rect x="11" y="28" width={W - 22} height="3" fill="#f0a63a" />
                  </>
                )}
                {i === 4 && (
                  <>
                    <rect width={W} height={H} rx="8" fill="#0f4632" />
                    <rect x="22" y="10" width="18" height="22" rx="1.5" fill="#aab0b8" />
                    <circle cx="11" cy="15" r="6" fill="#0a1430" stroke="#aab0b8" strokeWidth="1.5" />
                    <rect x="6" y="40" width="12" height="12" rx="1" fill="#15171a" />
                    <rect x="24" y="40" width="9" height="11" rx="1" fill="#15171a" />
                    <rect x="12" y="78" width="22" height="9" rx="1.5" fill="#aab0b8" />
                  </>
                )}
                {i === 5 && <rect width={W} height={H} rx="9" fill="#ece7df" />}
              </g>
              <line
                className={styles.leader}
                x1={x + W / 2}
                x2={x + W / 2}
                y1={top ? y - 8 : y + H - 4}
                y2={top ? y - 20 : y + H + 8}
              />
              <text className={styles.tag} x={x + W / 2} y={top ? y - 24 : y + H + 18} textAnchor="middle">
                {LAYERS[i].name}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-exploded',
  entries: [{ number: '5.1', section: 'hero' }],
  title: 'Exploded view',
  principle: 'Scroll position drives the separation, so the reader sets the pace and can scrub it back.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-exploded',
  Demo: ExplodedPreview,
}

export default card
