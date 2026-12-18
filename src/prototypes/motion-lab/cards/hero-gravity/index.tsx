import type { CardManifest } from '../types'
import styles from './preview.module.css'

/** Where each letter has come to rest: left edge (%), lift off the floor (px), tilt (deg). */
const PILE: { char: string; left: number; lift: number; tilt: number }[] = [
  { char: 'G', left: 4, lift: 0, tilt: -8 },
  { char: 'R', left: 17, lift: 2, tilt: 14 },
  { char: 'A', left: 31, lift: 0, tilt: -3 },
  { char: 'V', left: 25, lift: 58, tilt: 152 },
  { char: 'I', left: 49, lift: 6, tilt: 78 },
  { char: 'T', left: 62, lift: 0, tilt: 9 },
  { char: 'Y', left: 77, lift: 4, tilt: -19 },
]

/** A still of the pile: no physics here, so the library loads only when opened. */
function GravityPreview() {
  return (
    <div className={styles.frame} role="img" aria-label="The letters of GRAVITY lying in a heap">
      {PILE.map((l) => (
        <span
          key={l.char}
          className={styles.letter}
          style={{ left: `${l.left}%`, bottom: l.lift, transform: `rotate(${l.tilt}deg)` }}
          aria-hidden="true"
        >
          {l.char}
        </span>
      ))}
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-gravity',
  entries: [{ number: '5.8', section: 'hero' }],
  title: 'Gravity headline',
  principle: 'Letters with real weight: they fall, pile up, and can be shoved or thrown.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-gravity',
  Demo: GravityPreview,
}

export default card
