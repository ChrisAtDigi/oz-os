import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
} from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from '../../motion'
import type { PlayState } from './core/play'
import type { Answer, Arrow, Puzzle } from './core/types'
import { PICTURE_ART, pictureLabel } from './pictures'
import { clampScale, fitClue, isTap, MAX_SCALE, MIN_SCALE, revealScroll } from './shell'
import styles from './arrowWord.module.css'

/** Gap between squares, in px: the grid lines. */
const GAP = 1
/** Below this square size (px) the grid can be zoomed even on Small. */
const ZOOM_BELOW = 28
/** One press of + or −. */
const ZOOM_STEP = 0.5

/** The square size (px) that fits a rows × cols grid, with its lines and border, into w × h. */
function fitSquare(w: number, h: number, rows: number, cols: number): number {
  return Math.max(8, Math.min(Math.floor((w - 2 - (cols - 1) * GAP) / cols), Math.floor((h - 2 - (rows - 1) * GAP) / rows)))
}

/** Measure an element's inner size, kept current as it changes. */
function useSpace() {
  const ref = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setSpace({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, space] as const
}

/** An empty grid of the puzzle's shape, shown while it is being made. */
export function GridOutline({ rows, cols }: { rows: number; cols: number }) {
  const [host, space] = useSpace()
  const size = fitSquare(space.w, space.h, rows, cols)
  const step = size + GAP
  return (
    <div ref={host} className={styles.boardHost} aria-hidden="true">
      {space.w > 0 && (
        <div
          className={styles.outline}
          style={{
            width: cols * size + (cols - 1) * GAP + 2,
            height: rows * size + (rows - 1) * GAP + 2,
            backgroundSize: `${step}px ${step}px`,
          }}
        />
      )}
    </div>
  )
}

/** A drawn arrow: straight right or down, or bent. Stroked in the current text colour. */
export function ClueArrow({ arrow, className, style }: { arrow: Arrow; className?: string; style?: CSSProperties }) {
  const path = {
    right: 'M1 5H8.5M6 2.5L8.5 5L6 7.5',
    down: 'M5 1V8.5M2.5 6L5 8.5L7.5 6',
    'down-then-across': 'M2.5 1V6.5H8.5M6.5 4.5L8.5 6.5L6.5 8.5',
    'right-then-down': 'M1 2.5H6.5V8.5M4.5 6.5L6.5 8.5L8.5 6.5',
  }[arrow]
  return (
    <svg viewBox="0 0 10 10" className={className} style={style} aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Arrows that point right (an across answer beside, or one going down from the right) sit on the right edge. */
const pointsRight = (a: Arrow) => a === 'right' || a === 'right-then-down'

interface BoardProps {
  puzzle: Puzzle
  entries: PlayState['entries']
  revealed: PlayState['revealed']
  wrong: PlayState['wrong']
  cursor: PlayState['cursor']
  dir: PlayState['dir']
  activeAnswerId: PlayState['activeAnswerId']
  onTap: (row: number, col: number) => void
  /** Where the + and − buttons go (in the top bar, clear of the grid). */
  zoomSlot: HTMLElement | null
}

/** Keep the keyboard on the game root: pressing a square must not move focus. */
const keepFocus = (e: MouseEvent) => e.preventDefault()

/** One clue inside a clue square: its text as large as fits, and its arrow on the edge. */
function ClueText({ answer, w, h }: { answer: Answer; w: number; h: number }) {
  const fit = useMemo(() => fitClue(answer.clue, w, h, Math.max(7, h * 0.42)), [answer.clue, w, h])
  return (
    <span className={styles.clueText} style={{ fontSize: `${fit.size}px` }} title={answer.clue}>
      {fit.lines.map((line, i) => (
        <span key={i}>{line}</span>
      ))}
    </span>
  )
}

/** The grid: letter, clue and picture squares as buttons, sized to fill the space it is given. Medium (or a small fit) zooms and pans. */
export const Board = memo(function Board({ puzzle, entries, revealed, wrong, cursor, dir, activeAnswerId, onTap, zoomSlot }: BoardProps) {
  const [host, space] = useSpace()
  const view = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  const { rows, cols } = puzzle
  const fit = fitSquare(space.w, space.h, rows, cols)
  const zoomable = puzzle.size === 'medium' || fit < ZOOM_BELOW
  const [scale, setScale] = useState(1)
  const shown = zoomable ? scale : 1
  /** The square size as drawn: everything inside (letters, clue text, pictures) is laid out at this size. */
  const size = Math.round(fit * shown)

  /** Where the zoom was centred: the grid point (as a share of its size) to keep under the view point. */
  const anchor = useRef<{ fx: number; fy: number; ax: number; ay: number } | null>(null)
  const scaleNow = useRef(shown)
  scaleNow.current = shown

  /** Zoom to `next`, keeping the grid point under (ax, ay) in the view where it is. */
  const zoomTo = useCallback((next: number, ax: number, ay: number) => {
    const v = view.current
    const g = grid.current
    const s1 = clampScale(next)
    if (!v || !g || s1 === scaleNow.current) return
    anchor.current = {
      fx: (v.scrollLeft + ax - g.offsetLeft) / g.offsetWidth,
      fy: (v.scrollTop + ay - g.offsetTop) / g.offsetHeight,
      ax,
      ay,
    }
    scaleNow.current = s1
    setScale(s1)
  }, [])

  // After a zoom has been drawn, scroll so the anchor point is back under the fingers.
  useLayoutEffect(() => {
    const a = anchor.current
    const v = view.current
    const g = grid.current
    if (!a || !v || !g) return
    anchor.current = null
    v.scrollLeft = a.fx * g.offsetWidth + g.offsetLeft - a.ax
    v.scrollTop = a.fy * g.offsetHeight + g.offsetTop - a.ay
  }, [size])

  const zoomBy = (step: number) => {
    const v = view.current
    if (v) zoomTo(scaleNow.current + step, v.clientWidth / 2, v.clientHeight / 2)
  }

  // Ctrl + wheel (and a trackpad pinch) zooms, but only while the pointer is over the grid:
  // elsewhere the page keeps its own zoom. A listener of our own, as React's wheel is passive.
  useEffect(() => {
    const v = view.current
    if (!v || !zoomable) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const r = v.getBoundingClientRect()
      zoomTo(scaleNow.current * Math.exp(-dy / 200), e.clientX - r.left, e.clientY - r.top)
    }
    v.addEventListener('wheel', onWheel, { passive: false })
    return () => v.removeEventListener('wheel', onWheel)
  }, [zoomable, zoomTo, space.w])

  // Pointers: one drags the grid (after it moves TAP_SLOP px; less is a tap), two pinch to zoom.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ kind: 'none' as 'none' | 'maybe' | 'pan' | 'pinch', x: 0, y: 0, left: 0, top: 0, dist: 1, scale: 1 })
  /** Set when a press became a pan or pinch: the click that ends it is not a tap. */
  const dragged = useRef(false)

  /** Keep a pointer's moves coming to the grid even off its edge. Can refuse (a pointer already gone): harmless. */
  const capture = (id: number) => {
    try {
      view.current?.setPointerCapture?.(id)
    } catch {
      // Not capturing only means moves off the grid are missed.
    }
  }

  const startPan = (x: number, y: number, kind: 'maybe' | 'pan') => {
    const v = view.current
    gesture.current = { ...gesture.current, kind, x, y, left: v?.scrollLeft ?? 0, top: v?.scrollTop ?? 0 }
  }
  const pinchOf = () => {
    const [a, b] = [...pointers.current.values()]
    return { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!zoomable || (e.pointerType === 'mouse' && e.button !== 0)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      dragged.current = false
      startPan(e.clientX, e.clientY, 'maybe')
    } else if (pointers.current.size === 2) {
      dragged.current = true
      gesture.current = { ...gesture.current, kind: 'pinch', dist: pinchOf().dist, scale: scaleNow.current }
      for (const id of pointers.current.keys()) capture(id)
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = pointers.current.get(e.pointerId)
    const v = view.current
    if (!p || !v) return
    p.x = e.clientX
    p.y = e.clientY
    const gst = gesture.current
    if (gst.kind === 'pinch' && pointers.current.size >= 2) {
      const { dist, mx, my } = pinchOf()
      const r = v.getBoundingClientRect()
      zoomTo(gst.scale * (dist / gst.dist), mx - r.left, my - r.top)
      return
    }
    const dx = e.clientX - gst.x
    const dy = e.clientY - gst.y
    if (gst.kind === 'maybe' && !isTap(dx, dy)) {
      gst.kind = 'pan'
      dragged.current = true
      capture(e.pointerId)
    }
    if (gst.kind === 'pan') {
      v.scrollLeft = gst.left - dx
      v.scrollTop = gst.top - dy
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    const left = [...pointers.current.values()]
    if (left.length === 1) startPan(left[0].x, left[0].y, 'pan')
    else if (left.length === 0) gesture.current.kind = 'none'
  }

  // A press that turned into a pan or pinch must not also tap the square it started on.
  const onClickCapture = (e: MouseEvent) => {
    if (!dragged.current) return
    dragged.current = false
    e.preventDefault()
    e.stopPropagation()
  }

  const byId = useMemo(() => new Map(puzzle.answers.map((a) => [a.id, a])), [puzzle])
  const activeAnswer = activeAnswerId === null ? undefined : byId.get(activeAnswerId)

  // Keep the active answer, and the cursor within it, in view when either changes.
  const cursorRow = cursor?.row ?? -1
  const cursorCol = cursor?.col ?? -1
  useEffect(() => {
    const v = view.current
    const g = grid.current
    if (!v || !g || !activeAnswer) return
    if (g.offsetWidth <= v.clientWidth && g.offsetHeight <= v.clientHeight) return
    const step = size + GAP
    const x0 = g.offsetLeft + 1 + activeAnswer.col * step
    const y0 = g.offsetTop + 1 + activeAnswer.row * step
    const across = activeAnswer.dir === 'across'
    const x1 = x0 + (across ? activeAnswer.length : 1) * step - GAP
    const y1 = y0 + (across ? 1 : activeAnswer.length) * step - GAP
    const fx = cursorCol >= 0 ? g.offsetLeft + 1 + cursorCol * step : x0
    const fy = cursorRow >= 0 ? g.offsetTop + 1 + cursorRow * step : y0
    const margin = size / 2
    const left = revealScroll(v.scrollLeft, v.clientWidth, x0, x1, margin, [fx, fx + size])
    const top = revealScroll(v.scrollTop, v.clientHeight, y0, y1, margin, [fy, fy + size])
    if (Math.abs(left - v.scrollLeft) < 1 && Math.abs(top - v.scrollTop) < 1) return
    v.scrollTo({ left, top, behavior: reduced ? 'auto' : 'smooth' })
    // Only when the answer or the cursor moves: zooming keeps its own anchor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAnswer, cursorRow, cursorCol])

  /** The active answer's squares, as "row,col". */
  const active = useMemo(() => {
    const set = new Set<string>()
    if (activeAnswer)
      for (let i = 0; i < activeAnswer.length; i++)
        set.add(activeAnswer.dir === 'across' ? `${activeAnswer.row},${activeAnswer.col + i}` : `${activeAnswer.row + i},${activeAnswer.col}`)
    return set
  }, [activeAnswer])

  const cells: ReactElement[] = []
  if (space.w > 0) {
    puzzle.cells.forEach((line, r) =>
      line.forEach((cell, c) => {
        const place: CSSProperties = { gridRow: r + 1, gridColumn: c + 1 }
        if (cell.kind === 'picture') {
          if (cell.top !== r || cell.left !== c) return
          const on = activeAnswer?.from.kind === 'picture' && activeAnswer.from.pictureId === cell.pictureId
          const answer = puzzle.answers.find((a) => a.from.kind === 'picture' && a.from.pictureId === cell.pictureId)
          const Art = PICTURE_ART[cell.pictureId]
          cells.push(
            <button
              key={`${r},${c}`}
              type="button"
              tabIndex={-1}
              className={styles.picture}
              data-active={on ? 'true' : undefined}
              style={{ gridRow: `${r + 1} / span 3`, gridColumn: `${c + 1} / span 3` }}
              onMouseDown={keepFocus}
              onClick={() => onTap(r, c)}
              aria-label={answer ? pictureLabel(answer.lengths) : 'Picture clue'}
            >
              {Art && <Art size={size * 3 + GAP * 2} />}
            </button>,
          )
          return
        }
        if (cell.kind === 'clue') {
          const answers = cell.answerIds
            .map((id) => byId.get(id))
            .filter((a): a is Answer => a !== undefined && a.from.kind === 'clue')
            .sort((a, b) => Number(pointsRight((b.from as { arrow: Arrow }).arrow)) - Number(pointsRight((a.from as { arrow: Arrow }).arrow)))
          const two = answers.length === 2
          const boxH = (two ? (size - 3) / 2 : size - 4) - 1
          const on = activeAnswer !== undefined && answers.includes(activeAnswer)
          cells.push(
            <button
              key={`${r},${c}`}
              type="button"
              tabIndex={-1}
              className={styles.clue}
              data-active={on ? 'true' : undefined}
              data-two={two ? 'true' : undefined}
              style={place}
              onMouseDown={keepFocus}
              onClick={() => onTap(r, c)}
              aria-label={answers.map((a) => `${a.clue} ${a.dir}`).join('; ')}
            >
              {answers.map((a) => (
                <span key={a.id} className={styles.clueHalf} data-current={a === activeAnswer ? 'true' : undefined}>
                  <ClueText answer={a} w={size - 4} h={boxH} />
                </span>
              ))}
              {answers.map((a, i) => {
                const arrow = (a.from as { arrow: Arrow }).arrow
                const s = Math.max(6, Math.round(size * 0.3))
                const right = pointsRight(arrow)
                const pos: CSSProperties = right
                  ? { width: s, height: s, right: -s / 2, top: two && i === 0 ? size / 4 - s / 2 : size / 2 - s / 2 }
                  : { width: s, height: s, bottom: -s / 2, left: size / 2 - s / 2 }
                return <ClueArrow key={`arrow-${a.id}`} arrow={arrow} className={styles.clueArrow} style={pos} />
              })}
            </button>,
          )
          return
        }
        const selected = cursor !== null && cursor.row === r && cursor.col === c
        const entry = entries[r][c]
        cells.push(
          <button
            key={`${r},${c}`}
            type="button"
            tabIndex={-1}
            className={styles.letter}
            data-selected={selected ? 'true' : undefined}
            data-active={active.has(`${r},${c}`) ? 'true' : undefined}
            data-wrong={wrong[r][c] ? 'true' : undefined}
            data-revealed={revealed[r][c] ? 'true' : undefined}
            style={{ ...place, fontSize: `${Math.round(size * 0.58)}px` }}
            onMouseDown={keepFocus}
            onClick={() => onTap(r, c)}
            aria-label={`Row ${r + 1}, column ${c + 1}${entry ? `, ${entry}` : ', empty'}${wrong[r][c] ? ', wrong' : ''}${
              revealed[r][c] ? ', revealed' : ''
            }${selected ? `, selected, ${dir}` : ''}`}
          >
            {entry}
          </button>,
        )
      }),
    )
  }

  return (
    <div ref={host} className={styles.boardHost}>
      <div
        ref={view}
        className={styles.boardView}
        data-zoomable={zoomable ? 'true' : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {space.w > 0 && (
          <div
            ref={grid}
            className={styles.board}
            role="group"
            aria-label="Puzzle grid"
            style={{
              gridTemplateColumns: `repeat(${cols}, ${size}px)`,
              gridTemplateRows: `repeat(${rows}, ${size}px)`,
              gap: `${GAP}px`,
            }}
          >
            {cells}
          </div>
        )}
      </div>
      {zoomable &&
        space.w > 0 &&
        zoomSlot &&
        createPortal(
          <div className={styles.zoomButtons}>
            <button
              type="button"
              tabIndex={-1}
              className={styles.iconButton}
              aria-label="Zoom in"
              disabled={shown >= MAX_SCALE}
              onMouseDown={keepFocus}
              onClick={() => zoomBy(ZOOM_STEP)}
            >
              +
            </button>
            <button
              type="button"
              tabIndex={-1}
              className={styles.iconButton}
              aria-label="Zoom out"
              disabled={shown <= MIN_SCALE}
              onMouseDown={keepFocus}
              onClick={() => zoomBy(-ZOOM_STEP)}
            >
              −
            </button>
          </div>,
          zoomSlot,
        )}
    </div>
  )
})
