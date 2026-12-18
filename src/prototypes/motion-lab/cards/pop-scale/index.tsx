import { useMotion } from '../../../../motion'
import { PopDemo } from '../shared/PopDemo'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'

/** Growing from nothing. Fixed: Before is the reference. */
const BEFORE_SCALE = 0

function PopScale({ crafted }: DemoProps) {
  const { tokens, t } = useMotion()
  const scale = crafted ? tokens.popScale : BEFORE_SCALE

  return (
    <PopDemo
      trigger="What is this?"
      from={{ opacity: 0, scale }}
      to={{ opacity: 1, scale: 1, transition: t.base }}
      exit={{ opacity: 0, scale, transition: t.exit }}
    >
      {() => (
        <span className={shared.dialogText} style={{ margin: 6, maxWidth: 150 }}>
          A popover is already nearly full size when it appears.
        </span>
      )}
    </PopDemo>
  )
}

const card: CardManifest = {
  id: 'pop-scale',
  entries: [{ number: '3.4', section: 'timing' }],
  title: 'Popovers start at 0.95',
  principle: 'A popover starts at scale 0.95 and fades in, instead of growing from nothing.',
  before: 'Grows from scale 0',
  after: 'Starts at scale 0.95',
  // Follows the global --pop-scale token.
  Demo: PopScale,
}

export default card
