import { useMotion } from '../../../../motion'
import { PopDemo } from '../shared/PopDemo'
import shared from '../shared/shared.module.css'
import type { CardManifest, DemoProps } from '../types'

const COMMANDS = ['New file', 'Open recent', 'Toggle sidebar', 'Settings']

function FrequencyRule({ crafted }: DemoProps) {
  const { tokens, t } = useMotion()
  // Something opened dozens of times a day should not make you wait for it.
  const instant = { duration: 0 }

  return (
    <PopDemo
      trigger="⌘K  Command palette"
      placement="center"
      from={crafted ? { opacity: 1, scale: 1 } : { opacity: 0, scale: tokens.popScale, y: -10 }}
      to={{ opacity: 1, scale: 1, y: 0, transition: crafted ? instant : t.slow }}
      exit={crafted ? { opacity: 0, transition: instant } : { opacity: 0, scale: tokens.popScale, transition: t.slow }}
    >
      {(close) => (
        <>
          <span className={shared.dialogText} style={{ margin: '0 0 6px' }}>
            Type a command…
          </span>
          {COMMANDS.map((c) => (
            <button key={c} type="button" className={shared.option} onClick={close}>
              {c}
            </button>
          ))}
        </>
      )}
    </PopDemo>
  )
}

const card: CardManifest = {
  id: 'frequency-rule',
  entries: [{ number: '3.11', section: 'timing' }],
  title: 'Frequency rule',
  principle: 'The more often something is used, the less it should animate. A command palette opens instantly.',
  before: 'Animates every time',
  after: 'Instant',
  Demo: FrequencyRule,
}

export default card
