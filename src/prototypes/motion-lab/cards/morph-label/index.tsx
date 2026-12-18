import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './morph.module.css'

type Phase = 'idle' | 'saving' | 'saved'

const PHASES: Phase[] = ['idle', 'saving', 'saved']
const LABEL: Record<Phase, string> = { idle: 'Save', saving: 'Saving…', saved: 'Saved' }

const TICK_PATH = 'M3 7.5l2.8 2.8L11 4.5'

function MorphLabel({ crafted, params }: DemoProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const timers = useRef<number[]>([])
  const { tokens, t, reduced } = useMotion()

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  function save() {
    if (phase !== 'idle') return
    const saving = t.seconds(params.saving) * 1000
    const rest = t.seconds(params.rest) * 1000
    setPhase('saving')
    timers.current = [
      window.setTimeout(() => setPhase('saved'), saving),
      window.setTimeout(() => setPhase('idle'), saving + rest),
    ]
  }

  const change = { duration: t.seconds(params.duration), ease: tokens.easeOut }
  // Reduced motion keeps the per-character crossfade and drops the slide.
  const entering = reduced ? { opacity: 0 } : { opacity: 0, y: params.shift }
  const leaving = reduced ? { opacity: 0 } : { opacity: 0, y: -params.shift }
  const resting = reduced ? { opacity: 1 } : { opacity: 1, y: 0 }

  // A character keeps its key, and so holds still, while the same letter
  // stays in the same position from one label to the next.
  const chars = Array.from(LABEL[phase])

  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={`${demo.btn} ${styles.button}`}
        onClick={save}
        aria-label={LABEL[phase]}
        aria-disabled={phase !== 'idle'}
      >
        <span className={styles.label} aria-hidden>
          {/* Hidden copies of every label reserve the widest one's space. */}
          {PHASES.map((p) => (
            <span key={p} className={styles.sizer}>
              {LABEL[p]}
              {p === 'saved' && <span className={styles.tick} />}
            </span>
          ))}

          {crafted ? (
            <span className={styles.live}>
              <AnimatePresence mode="popLayout" initial={false}>
                {chars.map((ch, i) => (
                  <motion.span
                    key={`${i}:${ch}`}
                    className={styles.char}
                    initial={entering}
                    animate={resting}
                    exit={leaving}
                    transition={change}
                  >
                    {ch}
                  </motion.span>
                ))}
                {phase === 'saved' && (
                  <motion.span
                    key="tick"
                    className={styles.tick}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={change}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <motion.path
                        d={TICK_PATH}
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: reduced ? 1 : 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          duration: reduced ? 0 : t.seconds(params.tick),
                          delay: reduced ? 0 : change.duration,
                          ease: tokens.easeOut,
                        }}
                      />
                    </svg>
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          ) : (
            <span className={styles.live}>
              {LABEL[phase]}
              {phase === 'saved' && (
                <span className={styles.tick}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d={TICK_PATH} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              )}
            </span>
          )}
        </span>
      </button>
      <span role="status" className={styles.srOnly}>
        {phase === 'idle' ? '' : LABEL[phase]}
      </span>
    </div>
  )
}

const card: CardManifest = {
  id: 'morph-label',
  entries: [{ number: '6.1', section: 'extras' }],
  title: 'Morphing button label',
  principle: 'Letters shared between labels hold still; only the changed ones crossfade and slide.',
  before: 'Whole label swaps',
  after: 'Only changed letters move',
  params: [
    { key: 'duration', label: 'Change', default: 180, min: 60, max: 800, step: 10, unit: 'ms' },
    { key: 'shift', label: 'Slide distance', default: 6, min: 0, max: 16, step: 1, unit: 'px' },
    { key: 'tick', label: 'Tick draw', default: 240, min: 60, max: 800, step: 10, unit: 'ms' },
    { key: 'saving', label: 'Saving time', default: 1200, min: 300, max: 4000, step: 100, unit: 'ms' },
    { key: 'rest', label: 'Reset after', default: 1500, min: 500, max: 4000, step: 100, unit: 'ms' },
  ],
  Demo: MorphLabel,
}

export default card
