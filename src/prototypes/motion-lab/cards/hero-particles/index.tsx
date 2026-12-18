import { generatePortrait } from '../../../hero-particles/portrait'
import type { CardManifest } from '../types'
import styles from './preview.module.css'

/** Dots sorted into three brightness bands; each band is drawn as one SVG path. */
interface Bands {
  bright: string
  mid: string
  dim: string
}

let cached: Bands | null = null

/**
 * A small flat still of the portrait: the same procedural head the prototype
 * uses, turned a little and lit from the upper left. Worked out once.
 */
function bands(): Bands {
  if (cached) return cached
  const data = generatePortrait(2000, 11)
  const yaw = -0.3
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const light = [-0.47, 0.5, 0.73]
  const lightLength = Math.hypot(light[0], light[1], light[2])
  const out = { bright: '', mid: '', dim: '' }
  for (let i = 0; i < data.count; i++) {
    const px = data.positions[i * 3]
    const py = data.positions[i * 3 + 1]
    const pz = data.positions[i * 3 + 2]
    const nx0 = data.normals[i * 3]
    const ny = data.normals[i * 3 + 1]
    const nz0 = data.normals[i * 3 + 2]
    const nx = nx0 * c + nz0 * s
    const nz = -nx0 * s + nz0 * c
    if (nz < 0.02) continue // facing away
    const x = 262 + (px * c + pz * s) * 60
    const y = 76 - py * 60
    if (y > 178) continue
    const lit = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]) / lightLength
    const dot = `M${x.toFixed(1)} ${y.toFixed(1)}h0`
    if (lit > 0.62) out.bright += dot
    else if (lit > 0.3) out.mid += dot
    else out.dim += dot
  }
  cached = out
  return out
}

function ParticlePreview() {
  const b = bands()
  return (
    <div className={styles.root}>
      <svg className={styles.art} viewBox="0 0 360 180" role="img" aria-label="A head made of dots beside the words I design in 3D">
        <text className={styles.headline} x="24" y="84">
          I design
        </text>
        <text className={styles.headline} x="24" y="116">
          in <tspan className={styles.accent}>3D.</tspan>
        </text>
        <path className={styles.dim} d={b.dim} />
        <path className={styles.mid} d={b.mid} />
        <path className={styles.bright} d={b.bright} />
      </svg>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-particles',
  entries: [{ number: '5.4', section: 'hero' }],
  title: 'Particle portrait',
  principle: 'Thousands of points part around the cursor, then spring back into a shape you recognise.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-particles',
  Demo: ParticlePreview,
}

export default card
