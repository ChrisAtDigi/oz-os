import type { CardManifest } from '../types'
import styles from './preview.module.css'

/** A still of the wipe, stopped half-way. */
function BeforeAfterPreview() {
  return (
    <div className={styles.root} aria-hidden="true">
      <div className={`${styles.side} ${styles.light}`}>
        <b>
          Slow <em>down</em>.
        </b>
        <span className={styles.arch} />
      </div>
      <div className={`${styles.side} ${styles.dark}`}>
        <b>
          Slow <em>down</em>.
        </b>
        <span className={styles.orb} />
      </div>
      <span className={styles.line} />
      <span className={styles.handle}>‹›</span>
    </div>
  )
}

const card: CardManifest = {
  id: 'hero-before-after',
  entries: [{ number: '5.2', section: 'hero' }],
  title: 'Before/after hero',
  principle: 'A draggable divider wipes between two complete hero designs.',
  before: '',
  after: '',
  layout: 'single',
  opens: 'hero-before-after',
  Demo: BeforeAfterPreview,
}

export default card
