import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { useMotion, type Bezier } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './roll.module.css'

/** Demo data, not timings. */
const START = 128
const MIN = 0
const MAX = 9999

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

/** Wrap a distance between digits onto the ring of ten, as -5 up to 5. */
function wrap(distance: number): number {
  return ((((distance + 5) % 10) + 10) % 10) - 5
}

function Digit({ digit, pos }: { digit: number; pos: MotionValue<number> }) {
  // One line height per digit of distance; anything further away is clipped.
  const y = useTransform(pos, (p) => `${wrap(digit - p) * 100}%`)
  return (
    <motion.span className={styles.digit} style={{ y }}>
      {digit}
    </motion.span>
  )
}

interface ColumnProps {
  /** The value with the lower places dropped: 128 gives 128, 12 and 1. */
  turns: number
  duration: number
  ease: Bezier
  extraTurns: number
  reduced: boolean
}

function Column({ turns, duration, ease, extraTurns, reduced }: ColumnProps) {
  const pos = useMotionValue(turns)
  const previous = useRef(turns)

  useEffect(() => {
    const raw = turns - previous.current
    previous.current = turns
    // Lower places change by more, so they travel further. Whole laps beyond
    // the allowed extra turns are skipped so the units do not become a blur.
    const size = Math.abs(raw)
    const laps = size === 0 ? 0 : Math.min(Math.floor((size - 1) / 10), extraTurns)
    const travel = size === 0 ? 0 : Math.sign(raw) * (((size - 1) % 10) + 1 + laps * 10)
    const approx = pos.get() + travel
    // Land exactly on the new digit, even if a roll was interrupted.
    const target = approx + wrap(turns - approx)
    if (target === pos.get()) return
    if (reduced) {
      pos.set(target)
      return
    }
    const controls = animate(pos, target, { duration, ease })
    return () => controls.stop()
  }, [turns, duration, ease, extraTurns, reduced, pos])

  return (
    <span className={styles.column}>
      <span className={styles.sizer}>0</span>
      {DIGITS.map((d) => (
        <Digit key={d} digit={d} pos={pos} />
      ))}
    </span>
  )
}

function NumberRoll({ crafted, params }: DemoProps) {
  const [value, setValue] = useState(START)
  const { tokens, t, reduced } = useMotion()

  const step = Math.max(1, Math.round(params.step))
  const change = (by: number) => setValue((v) => Math.min(MAX, Math.max(MIN, v + by)))

  const places = String(value).length
  const columns: { place: number; turns: number }[] = []
  for (let place = places - 1; place >= 0; place--) {
    columns.push({ place, turns: Math.floor(value / 10 ** place) })
  }

  return (
    <div className={styles.wrap}>
      <span className={`${demo.muted} ${styles.caption}`}>Basket total</span>

      <div className={styles.value} aria-hidden>
        <span>£</span>
        {crafted ? (
          <AnimatePresence initial={false}>
            {columns.map(({ place, turns }) => (
              <motion.span
                key={place}
                className={styles.place}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={t.fast}
              >
                <Column
                  turns={turns}
                  duration={t.seconds(params.duration)}
                  ease={tokens.easeOut}
                  extraTurns={Math.round(params.extraTurns)}
                  reduced={reduced}
                />
              </motion.span>
            ))}
          </AnimatePresence>
        ) : (
          <span>{value}</span>
        )}
      </div>
      <span role="status" className={styles.srOnly}>
        Basket total £{value}
      </span>

      <div className={styles.controls}>
        <button
          type="button"
          className={`${demo.iconBtn} ${styles.step}`}
          onClick={() => change(-step)}
          disabled={value <= MIN}
          aria-label={`Take £${step} off the total`}
        >
          −
        </button>
        <button
          type="button"
          className={`${demo.iconBtn} ${styles.step}`}
          onClick={() => change(step)}
          disabled={value >= MAX}
          aria-label={`Add £${step} to the total`}
        >
          +
        </button>
      </div>
    </div>
  )
}

const card: CardManifest = {
  id: 'number-roll',
  entries: [{ number: '6.2', section: 'extras' }],
  title: 'Number roll counter',
  principle: 'Each digit rolls to its new value like an odometer, up for more and down for less.',
  before: 'Number snaps',
  after: 'Digits roll',
  params: [
    { key: 'duration', label: 'Roll', default: 400, min: 100, max: 1500, step: 10, unit: 'ms' },
    { key: 'step', label: 'Change per press', default: 37, min: 1, max: 500, step: 1 },
    { key: 'extraTurns', label: 'Extra full turns', default: 1, min: 0, max: 3, step: 1 },
  ],
  Demo: NumberRoll,
}

export default card
