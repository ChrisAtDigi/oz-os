import { useMotion } from '../../../../motion'
import { PopDemo } from '../shared/PopDemo'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'

const OPTIONS = ['Newest', 'Oldest', 'Name A–Z', 'Largest']

/** The sluggish duration shown in the source reel. Fixed: Before is the reference. */
const BEFORE_MS = 700

function FastDropdown({ crafted }: DemoProps) {
  const { tokens, t } = useMotion()
  const enter = crafted ? t.base : { duration: t.seconds(BEFORE_MS), ease: tokens.easeOut }
  const leave = crafted ? t.exit : { duration: t.seconds(BEFORE_MS), ease: tokens.easeOut }

  return (
    <PopDemo
      trigger="Sort by ▾"
      from={{ opacity: 0, y: -6, scale: tokens.popScale }}
      to={{ opacity: 1, y: 0, scale: 1, transition: enter }}
      exit={{ opacity: 0, y: -6, scale: tokens.popScale, transition: leave }}
    >
      {(close) =>
        OPTIONS.map((o) => (
          <button key={o} type="button" className={shared.option} onClick={close}>
            {o}
          </button>
        ))
      }
    </PopDemo>
  )
}

const card: CardManifest = {
  id: 'fast-dropdown',
  entries: [{ number: '3.2', section: 'timing' }],
  title: 'Fast dropdowns',
  principle: 'Dropdowns open in about 200ms (150–250ms), not a sluggish 700ms.',
  before: 'Sluggish, 700ms',
  after: 'Snappy, base duration',
  // Follows the global --dur-base token.
  Demo: FastDropdown,
}

export default card
