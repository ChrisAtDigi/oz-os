import type { CardManifest } from '../types'
import styles from './preview.module.css'

/** Streaks flying out to the right of the sphere: start x, y, length, accent. */
const STREAKS: [number, number, number, boolean][] = [
  [196, 34, 46, false],
  [214, 52, 70, true],
  [188, 66, 30, false],
  [226, 78, 88, false],
  [204, 92, 52, false],
  [236, 104, 64, true],
  [192, 116, 38, false],
  [218, 128, 76, false],
  [200, 144, 44, true],
  [250, 44, 34, false],
  [262, 90, 40, false],
  [246, 138, 30, false],
]

/** A still of the effect drawn with SVG patterns: half intact, half bursting. */
function DitherPreview() {
  return (
    <div className={styles.frame}>
      <svg
        className={styles.art}
        viewBox="0 0 320 180"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="A dithered sphere breaking into streaks"
      >
        <defs>
          {/* Three dot densities stand in for the dither pattern. */}
          <pattern id="dither-card-dense" width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="3" height="3" fill="#f4f2ee" />
          </pattern>
          <pattern id="dither-card-mid" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="3" height="3" fill="#f4f2ee" />
            <rect x="4" y="4" width="3" height="3" fill="#f4f2ee" />
          </pattern>
          <pattern id="dither-card-sparse" width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="3" height="3" fill="#f4f2ee" />
          </pattern>
          <clipPath id="dither-card-sphere">
            <circle cx="132" cy="90" r="58" />
          </clipPath>
        </defs>

        <g clipPath="url(#dither-card-sphere)">
          <rect x="60" y="20" width="150" height="140" fill="url(#dither-card-sparse)" />
          <circle cx="116" cy="72" r="56" fill="#0b0b0d" />
          <circle cx="116" cy="72" r="56" fill="url(#dither-card-mid)" />
          <circle cx="106" cy="62" r="36" fill="#0b0b0d" />
          <circle cx="106" cy="62" r="36" fill="url(#dither-card-dense)" />
        </g>

        {STREAKS.map(([x, y, length, accent], i) => (
          <rect key={i} x={x} y={y} width={length} height="3" fill={accent ? '#ff5a2b' : '#f4f2ee'} />
        ))}
      </svg>
      <span className={styles.title}>
        Signal <em>&amp;</em> noise.
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-dither',
  entries: [{ number: '5.5', section: 'hero' }],
  title: 'Dither explosion',
  principle: 'Scrolling bursts a dithered image outward into streaks of noise.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-dither',
  Demo: DitherPreview,
}

export default card
