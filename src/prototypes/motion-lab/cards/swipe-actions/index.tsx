import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './swipe.module.css'

type Action = 'archive' | 'delete'

const ROWS = [
  { id: 'lunch', label: 'Team lunch' },
  { id: 'invoice', label: 'Invoice 204' },
  { id: 'notes', label: 'Trip notes' },
]

function Glyph({ action }: { action: Action }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {action === 'archive' ? (
        <path d="M2 3h12v3H2zM3 6v7h10V6M6.5 9h3" />
      ) : (
        <path d="M3 4h10M6 4V2.5h4V4M4.5 4l.6 9.5h5.8l.6-9.5" />
      )}
    </svg>
  )
}

interface RowProps {
  label: string
  crafted: boolean
  /** Fraction of the row width that commits the action. */
  threshold: number
  snapScale: number
  onAction: (action: Action, fromButton: boolean) => void
}

function Row({ label, crafted, threshold, snapScale, onAction }: RowProps) {
  const { t, reduced } = useMotion()
  const x = useMotionValue(0)
  const iconScale = useMotionValue(1)
  const [side, setSide] = useState<Action | null>(null)
  const [armed, setArmed] = useState(false)
  const front = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointerId: number; offset: number } | null>(null)
  const width = useRef(0)
  const leaving = useRef(false)
  const running = useRef<{ stop: () => void } | undefined>(undefined)

  useEffect(() => () => running.current?.stop(), [])

  // Swiping right uncovers Archive on the left; swiping left uncovers Delete.
  useMotionValueEvent(x, 'change', (v) => {
    setSide(v > 0 ? 'archive' : v < 0 ? 'delete' : null)
    setArmed(width.current > 0 && Math.abs(v) >= width.current * threshold)
  })

  // Crafted: the icon gives one quick "snap" the moment the swipe commits.
  useEffect(() => {
    if (!armed || !crafted || reduced || !drag.current) return
    const pulse = animate(iconScale, [1, snapScale, 1], t.fast)
    return () => {
      pulse.stop()
      iconScale.set(1)
    }
  }, [armed, crafted, reduced, snapScale, t.fast, iconScale])

  function settle() {
    running.current?.stop()
    if (reduced) x.set(0)
    else running.current = animate(x, 0, t.spring.snappy)
  }

  function leave(action: Action, fromButton: boolean) {
    if (leaving.current) return
    leaving.current = true
    const w = front.current?.offsetWidth ?? 0
    width.current = w
    const done = () => onAction(action, fromButton)
    running.current?.stop()
    if (reduced) return done()
    running.current = animate(x, action === 'archive' ? w : -w, { ...t.fast, onComplete: done })
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (leaving.current || drag.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    running.current?.stop()
    e.currentTarget.setPointerCapture(e.pointerId)
    width.current = e.currentTarget.offsetWidth
    drag.current = { pointerId: e.pointerId, offset: e.clientX - x.get() }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    const w = width.current
    x.set(Math.max(-w, Math.min(w, e.clientX - d.offset)))
  }

  function endDrag(e: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    const v = x.get()
    const past = width.current > 0 && Math.abs(v) >= width.current * threshold
    if (past && !cancelled) leave(v > 0 ? 'archive' : 'delete', false)
    else settle()
  }

  const backClass =
    side === 'delete' ? `${styles.back} ${demo.danger} ${styles.backDelete}` : `${styles.back} ${styles.backArchive}`

  return (
    <div className={styles.row}>
      <div className={backClass} aria-hidden="true">
        {side && (
          <motion.span
            // Crafted: the icon is dimmed until the swipe is far enough to commit.
            className={`${styles.icon} ${crafted && !armed ? styles.iconIdle : ''}`}
            style={{ scale: iconScale }}
          >
            <Glyph action={side} />
          </motion.span>
        )}
      </div>
      <motion.div
        ref={front}
        className={styles.front}
        style={{ x }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e, false)}
        onPointerCancel={(e) => endDrag(e, true)}
      >
        <span className={styles.label}>{label}</span>
        {/* Keyboard path: tab to a row and these two buttons appear. */}
        <span className={styles.keys}>
          <button
            type="button"
            className={styles.key}
            aria-label={`Archive ${label}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => leave('archive', true)}
          >
            <Glyph action="archive" />
          </button>
          <button
            type="button"
            className={styles.key}
            aria-label={`Delete ${label}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => leave('delete', true)}
          >
            <Glyph action="delete" />
          </button>
        </span>
      </motion.div>
    </div>
  )
}

function SwipeActions({ crafted, params }: DemoProps) {
  const { t, reduced } = useMotion()
  const [rows, setRows] = useState(ROWS)
  const [counts, setCounts] = useState({ archive: 0, delete: 0 })
  const restore = useRef<HTMLButtonElement>(null)
  const collapse = reduced ? { duration: 0 } : t.exit

  function act(id: string, action: Action, fromButton: boolean) {
    setRows((list) => list.filter((row) => row.id !== id))
    setCounts((c) => ({ ...c, [action]: c[action] + 1 }))
    // The button that was pressed is about to disappear; keep focus nearby.
    if (fromButton) restore.current?.focus()
  }

  function bringBack() {
    setRows(ROWS)
    setCounts({ archive: 0, delete: 0 })
  }

  const untouched = rows.length === ROWS.length

  return (
    <div className={styles.root} style={{ '--rows': ROWS.length } as CSSProperties}>
      <ul className={styles.list}>
        <AnimatePresence initial={false}>
          {rows.map((row) => (
            <motion.li
              key={row.id}
              className={styles.item}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={collapse}
            >
              <Row
                label={row.label}
                crafted={crafted}
                threshold={params.threshold / 100}
                snapScale={params.snapScale}
                onAction={(action, fromButton) => act(row.id, action, fromButton)}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <div className={styles.foot}>
        <span role="status">
          {untouched ? 'Swipe a row either way' : `${counts.archive} archived, ${counts.delete} deleted`}
        </span>
        <button ref={restore} type="button" className={styles.restore} onClick={bringBack}>
          Restore
        </button>
      </div>
    </div>
  )
}

const card: CardManifest = {
  id: 'swipe-actions',
  entries: [{ number: '6.5', section: 'extras' }],
  title: 'Swipe-to-action rows',
  principle: 'Past the threshold the action icon snaps into place, so you know letting go will commit.',
  before: 'Swipe: no sign it will commit',
  after: 'Swipe: icon snaps at the threshold',
  params: [
    { key: 'threshold', label: 'Commit threshold', default: 40, min: 15, max: 80, step: 5, unit: '%' },
    { key: 'snapScale', label: 'Snap scale', default: 1.15, min: 1, max: 1.5, step: 0.01, unit: '×' },
  ],
  Demo: SwipeActions,
}

export default card
