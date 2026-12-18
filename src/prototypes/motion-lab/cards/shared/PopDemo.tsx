import { useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type TargetAndTransition } from 'framer-motion'
import { useOnClickOutside } from '../../../../hooks/useOnClickOutside'
import demo from '../demo.module.css'
import styles from './shared.module.css'

interface Props {
  trigger: ReactNode
  /** Where the panel sits: under the trigger, or centred over the pane like a dialog. */
  placement?: 'below' | 'center'
  /** The hidden state the panel enters from. */
  from: TargetAndTransition
  /** The visible state, including its `transition`. */
  to: TargetAndTransition
  /** The state it leaves to, including its `transition`. */
  exit: TargetAndTransition
  origin?: string
  triggerClassName?: string
  children: (close: () => void) => ReactNode
}

/**
 * A trigger that opens a panel. Several timing cards are the same component
 * with a different transition, which is exactly what this isolates.
 */
export function PopDemo({ trigger, placement = 'below', from, to, exit, origin, triggerClassName, children }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, () => setOpen(false))

  return (
    <div ref={ref} className={placement === 'center' ? styles.centerWrap : styles.belowWrap}>
      <button
        type="button"
        className={triggerClassName ?? `${demo.btn} ${demo.ghost}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className={`${demo.surface} ${placement === 'center' ? styles.centerPanel : styles.belowPanel}`}
            style={{ transformOrigin: origin ?? (placement === 'center' ? 'center' : 'top center') }}
            initial={from}
            animate={to}
            exit={exit}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
