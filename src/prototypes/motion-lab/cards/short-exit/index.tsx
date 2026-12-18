import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import demo from '../demo.module.css'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'

function ShortExit({ crafted, params }: DemoProps) {
  const [shown, setShown] = useState(true)
  const { tokens, t } = useMotion()

  useEffect(() => {
    if (!shown) return
    const id = window.setTimeout(() => setShown(false), t.seconds(params.stay) * 1000)
    return () => window.clearTimeout(id)
  }, [shown, params.stay, t])

  const enter = { duration: t.slow.duration, ease: tokens.easeOut }
  // Crafted: leaving takes the exit factor of the entrance. Naive: just as long.
  const leave = { duration: t.slow.duration * (crafted ? tokens.exitFactor : 1), ease: tokens.easeOut }

  return (
    <div className={shared.stage}>
      <div className={shared.centerWrap} style={{ alignItems: 'start', paddingTop: 34 }}>
        <button type="button" className={`${demo.btn} ${demo.ghost}`} onClick={() => setShown(true)} disabled={shown}>
          Show toast
        </button>
      </div>
      <AnimatePresence>
        {shown && (
          <motion.div
            role="status"
            className={`${demo.surface} ${shared.toast}`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0, transition: enter }}
            exit={{ opacity: 0, y: 24, transition: leave }}
          >
            Changes saved
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const card: CardManifest = {
  id: 'short-exit',
  entries: [{ number: '3.3', section: 'timing' }],
  title: 'Exits shorter than entrances',
  principle: 'The toast leaves about 30% faster than it arrived.',
  before: 'Exit as slow as entry',
  after: 'Exit ~30% faster',
  autoplay: true,
  // Follows the global --dur-slow and --exit-factor tokens.
  params: [{ key: 'stay', label: 'Time on screen', default: 1600, min: 600, max: 5000, step: 100, unit: 'ms' }],
  Demo: ShortExit,
}

export default card
