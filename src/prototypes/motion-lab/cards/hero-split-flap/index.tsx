import type { CSSProperties } from 'react'
import { useReducedMotion } from '../../../../motion'
import type { CardManifest } from '../types'
import styles from './preview.module.css'

const ROWS = ['WE MAKE ', 'WEBSITES']

/** The finished board. Each cell tips into place once when the card mounts. */
function SplitFlapPreview() {
  const reduced = useReducedMotion()
  return (
    <div className={`${styles.root} ${reduced ? '' : styles.animate}`} aria-hidden="true">
      {ROWS.map((text, row) => (
        <div key={row} className={`${styles.row} ${row === 1 ? styles.accent : ''}`}>
          {text.split('').map((ch, col) => (
            <span key={col} className={styles.cell} style={{ '--i': row * 3 + col } as CSSProperties}>
              {ch}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-split-flap',
  entries: [{ number: '5.9', section: 'hero' }],
  title: 'Split-flap headline',
  principle: 'Each letter flips through the alphabet like an airport board until the word lands.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-split-flap',
  Demo: SplitFlapPreview,
}

export default card
