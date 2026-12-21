import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactElement } from 'react'
import type { PlayState } from './core/play'
import type { Answer, Arrow, Puzzle } from './core/types'
import { PICTURE_ART, pictureLabel } from './pictures'
import { fitClue } from './shell'
import styles from './arrowWord.module.css'

/** Gap between squares, in px: the grid lines. */
const GAP = 1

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

/** The grid: letter, clue and picture squares as buttons, sized to fill the space it is given. */
export const Board = memo(function Board({ puzzle, entries, revealed, wrong, cursor, dir, activeAnswerId, onTap }: BoardProps) {
  const host = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const measure = () => setSpace({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { rows, cols } = puzzle
  const size = Math.max(
    8,
    Math.min(Math.floor((space.w - 2 - (cols - 1) * GAP) / cols), Math.floor((space.h - 2 - (rows - 1) * GAP) / rows)),
  )

  const byId = useMemo(() => new Map(puzzle.answers.map((a) => [a.id, a])), [puzzle])
  const activeAnswer = activeAnswerId === null ? undefined : byId.get(activeAnswerId)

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
      {space.w > 0 && (
        <div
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
  )
})
