import type { CardManifest } from '../types'
import styles from './preview.module.css'

const COLS = 40
const ROWS = 22
const CELL = 8

/** Soft blobs of colour the still is built from: x, y (in cells), spread, colour. */
const BLOBS: [number, number, number, [number, number, number]][] = [
  [27, 6, 3.6, [255, 43, 199]],
  [31, 12, 3.2, [143, 61, 255]],
  [24, 16, 3.4, [31, 220, 242]],
  [33, 18, 2.6, [158, 242, 51]],
  [36, 4, 2.4, [51, 92, 255]],
  [20, 9, 2.2, [255, 158, 41]],
]

interface Cell {
  x: number
  y: number
  size: number
  outline: boolean
  circle: boolean
  colour: string
  opacity: number
}

/** The grid, sampled once from the blobs, the same way the shader reads the fluid. */
const CELLS: Cell[] = (() => {
  const out: Cell[] = []
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      let weight = 0
      let r = 0
      let g = 0
      let b = 0
      for (const [bx, by, spread, [cr, cg, cb]] of BLOBS) {
        const w = Math.exp(-((col - bx) ** 2 + (row - by) ** 2) / (2 * spread * spread))
        weight += w
        r += cr * w
        g += cg * w
        b += cb * w
      }
      const level = Math.min(1, Math.round(Math.min(1, weight * 1.15) * 6) / 6)
      const seed = Math.sin(col * 127.1 + row * 311.7) * 43758.5453
      const circle = seed - Math.floor(seed) < 0.12
      if (level <= 0) {
        out.push({ x: col, y: row, size: 0.16, outline: false, circle, colour: '#9ea8d1', opacity: 0.12 })
        continue
      }
      out.push({
        x: col,
        y: row,
        size: 0.16 + (0.84 - 0.16) * level,
        outline: level >= 0.42,
        circle,
        colour: `rgb(${Math.round(r / weight)}, ${Math.round(g / weight)}, ${Math.round(b / weight)})`,
        opacity: 0.2 + 0.8 * level,
      })
    }
  }
  return out
})()

function FluidPreview() {
  return (
    <div className={styles.frame}>
      <svg
        className={styles.art}
        viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Coloured clouds drawn as a grid of small squares"
      >
        {CELLS.map((c, i) => {
          const half = (c.size * CELL) / 2
          const cx = c.x * CELL + CELL / 2
          const cy = c.y * CELL + CELL / 2
          const paint = c.outline
            ? { fill: 'none', stroke: c.colour, strokeWidth: 0.8 }
            : { fill: c.colour, stroke: 'none' }
          return c.circle ? (
            <circle key={i} cx={cx} cy={cy} r={half} opacity={c.opacity} {...paint} />
          ) : (
            <rect key={i} x={cx - half} y={cy - half} width={half * 2} height={half * 2} opacity={c.opacity} {...paint} />
          )
        })}
      </svg>
      <span className={styles.title}>
        Make it <em>flow.</em>
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-fluid-grid',
  entries: [{ number: '5.10', section: 'hero' }],
  title: 'Fluid grid',
  principle: 'The cursor stirs a smoke-like fluid that shows only through a grid of glowing squares.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-fluid-grid',
  Demo: FluidPreview,
}

export default card
