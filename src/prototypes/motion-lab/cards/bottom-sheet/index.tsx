import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './sheet.module.css'

const NAMES = ['Closed', 'Half', 'Full']
const HALF = 1
const TOP = NAMES.length - 1
/** Framer reports velocity per second; the spec's threshold is per millisecond. */
const MS_PER_SECOND = 1000

function BottomSheet({ crafted, params }: DemoProps) {
  const { t, reduced } = useMotion()
  const frame = useRef<HTMLDivElement>(null)
  /** How much of the sheet is showing, in px. The frame is the "viewport". */
  const open = useMotionValue(0)
  const y = useTransform(open, (v) => -v)
  const [index, setIndex] = useState(HALF)
  const indexRef = useRef(HALF)
  const [caption, setCaption] = useState('Drag or flick the sheet')
  const height = useRef(0)
  const drag = useRef<{ pointerId: number; offset: number } | null>(null)
  const running = useRef<{ stop: () => void } | undefined>(undefined)

  /** Snap points as fractions of the frame height: closed, half, full. */
  const snaps = useMemo(() => [0, params.half / 100, params.full / 100], [params.half, params.full])

  // Measure the frame, and keep the sheet on its snap point if the frame or
  // the snap points change.
  useLayoutEffect(() => {
    const el = frame.current
    if (!el) return
    const place = () => {
      height.current = el.clientHeight
      if (drag.current) return
      running.current?.stop()
      open.set(height.current * snaps[indexRef.current])
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(el)
    return () => {
      observer.disconnect()
      running.current?.stop()
    }
  }, [open, snaps])

  function go(next: number, why: string) {
    indexRef.current = next
    setIndex(next)
    setCaption(why)
    const target = height.current * snaps[next]
    running.current?.stop()
    if (reduced) {
      open.set(target)
      return
    }
    // Starts from rest so that a hard flick cannot carry it past the snap point.
    running.current = animate(open, target, { ...t.spring.snappy, velocity: 0 })
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (drag.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    running.current?.stop()
    height.current = frame.current?.clientHeight ?? height.current
    drag.current = { pointerId: e.pointerId, offset: e.clientY + open.get() }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    const limit = height.current * snaps[TOP]
    open.set(Math.max(0, Math.min(limit, d.offset - e.clientY)))
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null

    const h = height.current
    const at = open.get()
    /** px per ms; positive means the sheet was moving up. */
    const speed = open.getVelocity() / MS_PER_SECOND
    const flick = Math.abs(speed) > params.velocity
    const shown = Math.abs(speed).toFixed(1)

    let nearest = 0
    snaps.forEach((s, i) => {
      if (Math.abs(s * h - at) < Math.abs(snaps[nearest] * h - at)) nearest = i
    })

    if (crafted && flick) {
      // Velocity rule: the next snap point in the direction of the flick.
      let next = speed > 0 ? TOP : 0
      if (speed > 0) {
        for (let i = TOP; i >= 0; i--) if (snaps[i] * h > at) next = i
      } else {
        for (let i = 0; i <= TOP; i++) if (snaps[i] * h < at) next = i
      }
      go(next, `Flick ${shown} px/ms → ${NAMES[next]}`)
    } else if (crafted) {
      go(nearest, `Slow drag → nearest: ${NAMES[nearest]}`)
    } else {
      // Distance rule only: the speed of the gesture is thrown away.
      go(nearest, flick ? `Nearest: ${NAMES[nearest]} · flick ignored` : `Nearest: ${NAMES[nearest]}`)
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const from = indexRef.current
    let next = from
    if (e.key === 'ArrowUp') next = Math.min(TOP, from + 1)
    else if (e.key === 'ArrowDown') next = Math.max(0, from - 1)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = TOP
    else return
    e.preventDefault()
    if (next !== from) go(next, `Keys → ${NAMES[next]}`)
  }

  return (
    <div className={styles.root}>
      <div
        ref={frame}
        className={styles.frame}
        tabIndex={0}
        role="group"
        aria-label={`Bottom sheet, ${NAMES[index]}. Up and down arrow keys move it between snap points.`}
        onKeyDown={onKeyDown}
      >
        <div className={styles.page} aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        {index === 0 && (
          <button
            type="button"
            className={styles.open}
            onClick={() => {
              go(HALF, `Opened → ${NAMES[HALF]}`)
              frame.current?.focus()
            }}
          >
            Open sheet
          </button>
        )}
        <motion.div
          className={styles.sheet}
          style={{ y }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <span className={styles.handle} aria-hidden="true" />
          <span className={styles.title}>Trip details</span>
          <span className={styles.line} aria-hidden="true" />
          <span className={styles.line} aria-hidden="true" />
          <span className={styles.line} aria-hidden="true" />
        </motion.div>
      </div>
      <p className={styles.caption} role="status">
        {caption}
      </p>
    </div>
  )
}

const card: CardManifest = {
  id: 'bottom-sheet',
  entries: [{ number: '6.7', section: 'extras' }],
  title: 'Bottom sheet with snap points',
  principle: 'Where the sheet rests is chosen by flick speed, so a fast short flick beats a slow long drag.',
  before: 'Snaps to the nearest point',
  after: 'A quick flick picks the next point',
  params: [
    { key: 'half', label: 'Half snap', default: 50, min: 20, max: 60, step: 1, unit: '%' },
    { key: 'full', label: 'Full snap', default: 92, min: 65, max: 100, step: 1, unit: '%' },
    { key: 'velocity', label: 'Flick threshold', default: 0.5, min: 0.1, max: 2, step: 0.05, unit: 'px/ms' },
  ],
  Demo: BottomSheet,
}

export default card
