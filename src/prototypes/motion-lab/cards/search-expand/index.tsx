import type { CardManifest, DemoProps } from '../types'
import styles from './search.module.css'

function SearchExpand({ crafted }: DemoProps) {
  return (
    <label className={`${styles.search} ${crafted ? styles.crafted : ''}`}>
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.6" />
        <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <input type="text" placeholder="Search products" aria-label="Search products" />
      <kbd>⌘K</kbd>
    </label>
  )
}

const card: CardManifest = {
  id: 'search-expand',
  entries: [{ number: '2.8', section: 'micro' }],
  title: 'Search expand',
  principle: 'The compact search pill widens smoothly when it takes focus.',
  before: 'Snaps wider on focus',
  after: 'Widens smoothly on focus',
  Demo: SearchExpand,
}

export default card
