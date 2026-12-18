import type { PointerEvent } from 'react'
import type { CardManifest } from '../types'
import styles from './preview.module.css'

function Layer({ blueprint }: { blueprint: boolean }) {
  return (
    <div className={`${styles.layer} ${blueprint ? styles.blueprint : styles.surface}`}>
      <b>What you {blueprint ? 'get' : 'see'}.</b>
      <svg viewBox="0 0 120 90" className={styles.product}>
        {blueprint ? (
          <g fill="none" stroke="#fff" strokeWidth="1.2">
            <rect x="6" y="14" width="108" height="66" rx="12" />
            <circle cx="42" cy="47" r="24" />
            <circle cx="42" cy="47" r="14" />
            <circle cx="42" cy="47" r="3" fill="#fff" />
            <rect x="74" y="24" width="30" height="24" rx="2" />
            <rect x="74" y="56" width="13" height="14" rx="2" />
            <rect x="91" y="56" width="13" height="14" rx="2" />
          </g>
        ) : (
          <g>
            <rect x="6" y="14" width="108" height="66" rx="12" fill="#d9623b" />
            <circle cx="42" cy="47" r="24" fill="#efe3cd" />
            <circle cx="89" cy="36" r="12" fill="#1b1817" />
            <rect x="74" y="58" width="30" height="10" rx="3" fill="#201b18" />
          </g>
        )}
      </svg>
    </div>
  )
}

/** The torch follows the pointer while it is over the card; nothing runs otherwise. */
function SpotlightPreview() {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`)
  }
  return (
    <div className={styles.root} onPointerMove={move} aria-hidden="true">
      <Layer blueprint={false} />
      <div className={styles.reveal}>
        <Layer blueprint />
      </div>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-spotlight',
  entries: [{ number: '5.7', section: 'hero' }],
  title: 'Spotlight reveal',
  principle: 'The cursor is a torch: a soft circular mask reveals a hidden layer beneath the product.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-spotlight',
  Demo: SpotlightPreview,
}

export default card
