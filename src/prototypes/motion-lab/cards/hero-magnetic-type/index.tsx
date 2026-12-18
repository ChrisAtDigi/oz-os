import type { CardManifest } from '../types'
import styles from './preview.module.css'

/** x, y in px and tilt in degrees for the letters caught inside the ring. */
const PUSHED: Record<number, [number, number, number]> = {
  10: [-7, -3, -6],
  11: [-11, 6, -11],
  12: [-4, 15, -4],
  13: [7, 14, 7],
  14: [12, 4, 12],
  15: [6, -2, 5],
}

const TEXT = 'Type that reacts.'

/** A still: the cursor is in the last word and the letters have moved aside. */
function MagneticPreview() {
  return (
    <div className={styles.root} aria-hidden="true">
      <p className={styles.headline}>
        {TEXT.split('').map((ch, i) => {
          const push = PUSHED[i]
          return (
            <span
              key={i}
              className={`${styles.letter} ${ch === '.' ? styles.stop : ''}`}
              style={
                push
                  ? { transform: `translate(${push[0]}px, ${push[1]}px) rotate(${push[2]}deg)` }
                  : undefined
              }
            >
              {ch}
            </span>
          )
        })}
        <span className={styles.ring}>
          <i />
        </span>
      </p>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-magnetic-type',
  entries: [{ number: '5.6', section: 'hero' }],
  title: 'Magnetic type',
  principle: 'Letters push away from the cursor, then spring back to where they belong.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-magnetic-type',
  Demo: MagneticPreview,
}

export default card
