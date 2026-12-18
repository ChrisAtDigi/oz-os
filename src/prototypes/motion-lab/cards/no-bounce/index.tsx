import { useMotion } from '../../../../motion'
import { PopDemo } from '../shared/PopDemo'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'

/** The naive dialog starts small so its bounce is obvious. Fixed: Before is the reference. */
const BEFORE_SCALE = 0.6

function NoBounce({ crafted }: DemoProps) {
  const { tokens, t } = useMotion()
  // Naive: a bouncy spring. Crafted: a crisp ease-out with no overshoot.
  const enter = crafted ? t.base : t.spring.bouncy

  return (
    <PopDemo
      trigger="Delete…"
      placement="center"
      from={{ opacity: 0, scale: crafted ? tokens.popScale : BEFORE_SCALE }}
      to={{ opacity: 1, scale: 1, transition: enter }}
      exit={{ opacity: 0, scale: tokens.popScale, transition: t.exit }}
    >
      {(close) => (
        <>
          <strong className={shared.dialogTitle}>Delete this file?</strong>
          <span className={shared.dialogText}>This cannot be undone.</span>
          <span className={shared.dialogButtons}>
            <button type="button" className={shared.small} onClick={close}>
              Cancel
            </button>
            <button type="button" className={`${shared.small} ${shared.smallDanger}`} onClick={close}>
              Delete
            </button>
          </span>
        </>
      )}
    </PopDemo>
  )
}

const card: CardManifest = {
  id: 'no-bounce',
  entries: [{ number: '3.10', section: 'timing' }],
  title: 'No bounce on everyday UI',
  principle: 'A serious, everyday dialog arrives with a crisp ease-out. Bounce is for play.',
  before: 'Bouncy dialog',
  after: 'Crisp ease-out',
  Demo: NoBounce,
}

export default card
