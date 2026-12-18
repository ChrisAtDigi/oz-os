import type { CardManifest } from '../types'
import { FluidGridPreview } from '../../../../effects/fluid-grid/FluidGridPreview'
import styles from './preview.module.css'

function FluidPreview() {
  return (
    <div className={styles.frame}>
      <FluidGridPreview className={styles.art} />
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
