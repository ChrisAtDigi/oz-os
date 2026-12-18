import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { animate, motion, motionValue } from 'framer-motion'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import styles from './reorder.module.css'

const ITEMS = [
  { id: 'wire', label: 'Wireframes' },
  { id: 'copy', label: 'Copy review' },
  { id: 'colour', label: 'Colour pass' },
  { id: 'hand', label: 'Handover' },
]
const IDS = ITEMS.map((item) => item.id)
const COUNT = ITEMS.length

function moved(list: string[], from: number, to: number): string[] {
  const next = list.slice()
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

interface Active {
  id: string
  mode: 'pointer' | 'keys'
}

/**
 * The elements never change place in the DOM (moving one would drop its
 * pointer capture and its focus). Each is shifted with a transform from the
 * slot it was born in to the slot `order` gives it.
 */
function DragReorder({ crafted, params }: DemoProps) {
  const { tokens, t, reduced } = useMotion()
  const [order, setOrder] = useState(IDS)
  const orderRef = useRef(IDS)
  const [active, setActive] = useState<Active | null>(null)
  const [focusId, setFocusId] = useState(IDS[0])
  const [message, setMessage] = useState('')
  const [ys] = useState(() => IDS.map(() => motionValue(0)))
  const els = useRef<(HTMLDivElement | null)[]>([])
  /** Distance from one slot to the next, measured from the layout. */
  const pitch = useRef(0)
  const drag = useRef<{ pointerId: number; dom: number; startClientY: number; startY: number } | null>(null)
  const beforeKeys = useRef<string[] | null>(null)
  const hintId = useId()

  const slide = crafted && !reduced
  const shift = t.seconds(params.shift)
  const lift = reduced ? 0 : t.seconds(params.lift)
  const followId = crafted && active?.mode === 'pointer' ? active.id : null

  function measure() {
    const first = els.current[0]
    const second = els.current[1]
    if (first && second) pitch.current = second.offsetTop - first.offsetTop
  }

  function commit(next: string[]) {
    orderRef.current = next
    setOrder(next)
  }

  const place = (id: string) => `position ${orderRef.current.indexOf(id) + 1} of ${COUNT}`

  // Send every item to its slot. Crafted: they slide. Naive: they snap.
  // The item under the pointer is left alone; the pointer is moving it.
  useEffect(() => {
    const running = ITEMS.map((item, dom) => {
      const y = ys[dom]
      if (item.id === followId) return undefined
      const target = (order.indexOf(item.id) - dom) * pitch.current
      if (!slide) {
        y.stop()
        y.set(target)
        return undefined
      }
      return animate(y, target, { duration: shift, ease: tokens.easeOut })
    })
    return () => running.forEach((r) => r?.stop())
  }, [order, followId, slide, shift, tokens.easeOut, ys])

  function onPointerDown(e: PointerEvent<HTMLDivElement>, dom: number, id: string) {
    if (drag.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    measure()
    beforeKeys.current = null
    ys[dom].stop()
    drag.current = { pointerId: e.pointerId, dom, startClientY: e.clientY, startY: ys[dom].get() }
    setActive({ id, mode: 'pointer' })
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>, id: string) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId || pitch.current <= 0) return
    const home = d.dom * pitch.current
    const lowest = (COUNT - 1) * pitch.current
    const top = Math.max(0, Math.min(lowest, home + d.startY + e.clientY - d.startClientY))
    // Crafted: the item stays under the finger. Naive: it only moves when the
    // order changes, jumping a whole slot at a time.
    if (crafted) ys[d.dom].set(top - home)
    const from = orderRef.current.indexOf(id)
    const to = Math.round(top / pitch.current)
    if (to !== from) commit(moved(orderRef.current, from, to))
  }

  function onPointerEnd(e: PointerEvent<HTMLDivElement>, id: string, label: string) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    setActive(null)
    setMessage(`${label} dropped at ${place(id)}.`)
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>, id: string, label: string) {
    if (drag.current) return
    const held = active?.mode === 'keys' && active.id === id
    const index = orderRef.current.indexOf(id)

    if (e.key === ' ') {
      e.preventDefault()
      if (e.repeat) return
      if (held) {
        beforeKeys.current = null
        setActive(null)
        setMessage(`${label} dropped at ${place(id)}.`)
      } else {
        measure()
        beforeKeys.current = orderRef.current
        setActive({ id, mode: 'keys' })
        setMessage(`${label} picked up, ${place(id)}. Arrow keys move it, Space drops it, Escape cancels.`)
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const to = index + (e.key === 'ArrowUp' ? -1 : 1)
      if (to < 0 || to >= COUNT) return
      if (held) {
        commit(moved(orderRef.current, index, to))
        setMessage(`${label} moved to ${place(id)}.`)
      } else {
        // Nothing picked up: the arrows walk the list in the order shown.
        els.current[IDS.indexOf(orderRef.current[to])]?.focus()
      }
    } else if (e.key === 'Escape' && held) {
      e.preventDefault()
      e.stopPropagation()
      if (beforeKeys.current) commit(beforeKeys.current)
      beforeKeys.current = null
      setActive(null)
      setMessage(`Reorder cancelled. ${label} is back at ${place(id)}.`)
    }
  }

  function onBlur(id: string, label: string) {
    if (active?.mode !== 'keys' || active.id !== id) return
    beforeKeys.current = null
    setActive(null)
    setMessage(`${label} dropped at ${place(id)}.`)
  }

  return (
    <div className={styles.root} style={{ '--lift': `${lift}s` } as CSSProperties}>
      <div className={styles.list} role="group" aria-label="Checklist order">
        {ITEMS.map((item, dom) => {
          const isActive = active?.id === item.id
          const lifted = isActive && crafted
          const className = [styles.item, isActive ? styles.active : '', lifted ? styles.lifted : '']
            .filter(Boolean)
            .join(' ')
          return (
            <motion.div
              key={item.id}
              ref={(el) => {
                els.current[dom] = el
              }}
              className={className}
              role="button"
              tabIndex={item.id === focusId ? 0 : -1}
              aria-roledescription="reorderable item"
              aria-pressed={isActive && active?.mode === 'keys'}
              aria-describedby={hintId}
              style={{ y: ys[dom], zIndex: isActive ? 2 : 1 }}
              // Crafted: the item lifts off the page while it is held.
              animate={{ scale: lifted && !reduced ? params.liftScale : 1 }}
              transition={{ duration: lift, ease: tokens.easeOut }}
              onPointerDown={(e) => onPointerDown(e, dom, item.id)}
              onPointerMove={(e) => onPointerMove(e, item.id)}
              onPointerUp={(e) => onPointerEnd(e, item.id, item.label)}
              onPointerCancel={(e) => onPointerEnd(e, item.id, item.label)}
              onKeyDown={(e) => onKeyDown(e, item.id, item.label)}
              onFocus={() => setFocusId(item.id)}
              onBlur={() => onBlur(item.id, item.label)}
            >
              <span className={styles.grip} aria-hidden="true" />
              {item.label}
            </motion.div>
          )
        })}
      </div>
      <p id={hintId} className={styles.hint}>
        Drag, or Space then ↑ ↓
      </p>
      <div className={styles.srOnly} role="status" aria-live="polite">
        {message}
      </div>
    </div>
  )
}

const card: CardManifest = {
  id: 'drag-reorder',
  entries: [{ number: '6.6', section: 'extras' }],
  title: 'Drag to reorder',
  principle: 'The held item lifts and its neighbours slide aside to make room, then it settles into the slot.',
  before: 'Drag: jumps slot to slot',
  after: 'Drag: lifts, neighbours slide',
  params: [
    { key: 'liftScale', label: 'Lift scale', default: 1.03, min: 1, max: 1.15, step: 0.01, unit: '×' },
    { key: 'lift', label: 'Lift time', default: 120, min: 0, max: 400, step: 10, unit: 'ms' },
    { key: 'shift', label: 'Neighbour shift', default: 200, min: 0, max: 600, step: 10, unit: 'ms' },
  ],
  Demo: DragReorder,
}

export default card
