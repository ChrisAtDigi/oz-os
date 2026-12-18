import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useMotion } from '../../../../motion'
import type { CardManifest, DemoProps } from '../types'
import demo from '../demo.module.css'
import styles from './triangle.module.css'

interface Point {
  x: number
  y: number
}

type Triangle = [Point, Point, Point]

const GROUPS = [
  { id: 'new', label: 'New', items: ['Document', 'Sheet', 'Slide deck', 'Folder'] },
  { id: 'share', label: 'Share', items: ['Copy link', 'Email', 'Invite…', 'Embed'] },
  { id: 'export', label: 'Export', items: ['PDF', 'PNG', 'CSV', 'Markdown'] },
  { id: 'move', label: 'Move to', items: ['Projects', 'Drafts', 'Archive', 'Bin'] },
]

function side(p: Point, a: Point, b: Point): number {
  return (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y)
}

function inTriangle(p: Point, [a, b, c]: Triangle): boolean {
  const d1 = side(p, a, b)
  const d2 = side(p, b, c)
  const d3 = side(p, c, a)
  const negative = d1 < 0 || d2 < 0 || d3 < 0
  const positive = d1 > 0 || d2 > 0 || d3 > 0
  return !(negative && positive)
}

function SafeTriangle({ crafted, params }: DemoProps) {
  const [open, setOpen] = useState(0)
  const [debug, setDebug] = useState(false)
  const [drawn, setDrawn] = useState<Triangle | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const subRef = useRef<HTMLUListElement>(null)
  const parentRefs = useRef<(HTMLButtonElement | null)[]>([])
  const subRefs = useRef<(HTMLButtonElement | null)[]>([])
  const openRef = useRef(0)
  // The cursor's last position inside the open parent item: the triangle's tip.
  const apex = useRef<Point | null>(null)
  const idleTimer = useRef<number | undefined>(undefined)
  const subId = useId()
  const { t } = useMotion()

  useEffect(() => () => window.clearTimeout(idleTimer.current), [])

  /** Tip at the cursor, base along the submenu's near edge. Stage coordinates. */
  function triangle(): Triangle | null {
    const stage = stageRef.current
    const sub = subRef.current
    const tip = apex.current
    if (!stage || !sub || !tip) return null
    const s = stage.getBoundingClientRect()
    const r = sub.getBoundingClientRect()
    const x = r.left - s.left
    return [tip, { x, y: r.top - s.top - params.slack }, { x, y: r.bottom - s.top + params.slack }]
  }

  function select(index: number, at?: Point) {
    window.clearTimeout(idleTimer.current)
    openRef.current = index
    if (at) apex.current = at
    setOpen(index)
    if (crafted && debug) setDrawn(triangle())
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const stage = stageRef.current
    if (!crafted || !stage) return
    const s = stage.getBoundingClientRect()
    const p = { x: e.clientX - s.left, y: e.clientY - s.top }
    const hit = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-parent]') : null
    const hovered = hit ? Number(hit.dataset.parent) : null

    window.clearTimeout(idleTimer.current)
    if (hovered === openRef.current) {
      apex.current = p
    } else if (hovered !== null) {
      const shape = triangle()
      if (shape && inTriangle(p, shape)) {
        // Heading for the submenu: hold it open, unless the cursor comes to
        // rest on this sibling for the length of the timeout.
        idleTimer.current = window.setTimeout(() => select(hovered, p), t.seconds(params.timeout) * 1000)
      } else {
        select(hovered, p)
        return
      }
    }
    if (debug) setDrawn(triangle())
  }

  function onParentKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = GROUPS.length - 1
    if (e.key === 'ArrowDown') parentRefs.current[index === last ? 0 : index + 1]?.focus()
    else if (e.key === 'ArrowUp') parentRefs.current[index === 0 ? last : index - 1]?.focus()
    else if (e.key === 'Home') parentRefs.current[0]?.focus()
    else if (e.key === 'End') parentRefs.current[last]?.focus()
    else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') subRefs.current[0]?.focus()
    else return
    e.preventDefault()
  }

  function onSubKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = GROUPS[open].items.length - 1
    if (e.key === 'ArrowDown') subRefs.current[index === last ? 0 : index + 1]?.focus()
    else if (e.key === 'ArrowUp') subRefs.current[index === 0 ? last : index - 1]?.focus()
    else if (e.key === 'Home') subRefs.current[0]?.focus()
    else if (e.key === 'End') subRefs.current[last]?.focus()
    else if (e.key === 'ArrowLeft' || e.key === 'Escape') parentRefs.current[open]?.focus()
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  const group = GROUPS[open]

  return (
    <div className={styles.wrap}>
      <div
        ref={stageRef}
        className={styles.stage}
        onPointerMove={onPointerMove}
        onPointerLeave={() => window.clearTimeout(idleTimer.current)}
      >
        <ul className={`${demo.surface} ${styles.menu}`} role="menu" aria-label="File">
          {GROUPS.map((g, i) => (
            <li key={g.id} role="none">
              <button
                ref={(el) => {
                  parentRefs.current[i] = el
                }}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={i === open}
                aria-controls={subId}
                tabIndex={i === open ? 0 : -1}
                data-parent={i}
                className={`${styles.item} ${i === open ? styles.current : ''}`}
                // Naive: whichever sibling the cursor touches takes over at once.
                onPointerEnter={crafted ? undefined : () => select(i)}
                onFocus={() => select(i)}
                onClick={() => select(i)}
                onKeyDown={(e) => onParentKey(e, i)}
              >
                {g.label}
                <span aria-hidden className={styles.chevron}>
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>

        <ul ref={subRef} id={subId} className={`${demo.surface} ${styles.menu} ${styles.sub}`} role="menu" aria-label={group.label}>
          {group.items.map((item, j) => (
            <li key={item} role="none">
              <button
                ref={(el) => {
                  subRefs.current[j] = el
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={`${styles.item} ${styles.subItem}`}
                onKeyDown={(e) => onSubKey(e, j)}
              >
                {item}
              </button>
            </li>
          ))}
        </ul>

        {crafted && debug && drawn && (
          <svg className={styles.overlay} aria-hidden>
            <polygon points={drawn.map((p) => `${p.x},${p.y}`).join(' ')} />
          </svg>
        )}
      </div>

      {crafted ? (
        <label className={styles.note}>
          <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} />
          Show triangle
        </label>
      ) : (
        <span className={styles.note}>Aim for the last submenu item</span>
      )}
    </div>
  )
}

const card: CardManifest = {
  id: 'safe-triangle',
  entries: [{ number: '6.12', section: 'extras' }],
  title: 'Menu safe triangle',
  principle: 'Cutting the corner towards an open submenu keeps it open, even as the cursor crosses other items.',
  before: 'Submenu switches on the way',
  after: 'Diagonal path is safe',
  params: [
    { key: 'timeout', label: 'Rest timeout', default: 300, min: 0, max: 1000, step: 25, unit: 'ms' },
    { key: 'slack', label: 'Edge slack', default: 6, min: 0, max: 24, step: 1, unit: 'px' },
  ],
  Demo: SafeTriangle,
}

export default card
