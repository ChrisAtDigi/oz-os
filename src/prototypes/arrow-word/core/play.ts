import type { Answer, Dir, Puzzle } from './types'

/** Time added for each hint, in ms. */
export const HINT_MS = { letter: 10_000, word: 30_000, check: 5_000 }

export interface PlayState {
  puzzle: Puzzle
  entries: string[][] // '' or 'A'–'Z'
  revealed: boolean[][] // revealed squares are correct and locked
  wrong: boolean[][] // marked by the last check, cleared when that square changes
  cursor: { row: number; col: number } | null
  dir: Dir
  activeAnswerId: number | null
  started: boolean // true after the first letter typed or revealed
  elapsedMs: number // includes hint time
  hints: number
  done: boolean
  notQuite: boolean // every square filled, some wrong
}

export type PlayAction =
  | { type: 'tapCell'; row: number; col: number }
  | { type: 'type'; letter: string }
  | { type: 'backspace' }
  | { type: 'move'; dr: -1 | 0 | 1; dc: -1 | 0 | 1 }
  | { type: 'switchDir' }
  | { type: 'hintLetter' }
  | { type: 'hintWord' }
  | { type: 'check' }
  | { type: 'tick'; ms: number }

type Pos = { row: number; col: number }

const other = (d: Dir): Dir => (d === 'across' ? 'down' : 'across')
const grid = <T>(p: Puzzle, v: T): T[][] => p.cells.map((line) => line.map(() => v))
const copy = <T>(g: T[][]): T[][] => g.map((line) => line.slice())

export function newPlay(puzzle: Puzzle): PlayState {
  return {
    puzzle,
    entries: grid(puzzle, ''),
    revealed: grid(puzzle, false),
    wrong: grid(puzzle, false),
    cursor: null,
    dir: 'across',
    activeAnswerId: null,
    started: false,
    elapsedMs: 0,
    hints: 0,
    done: false,
    notQuite: false,
  }
}

/** The answer running in `dir` through a square, judged by each answer's own cells. */
export function answerAt(p: Puzzle, row: number, col: number, dir: Dir): Answer | null {
  for (const a of p.answers) {
    if (a.dir !== dir) continue
    if (dir === 'across' ? row === a.row && col >= a.col && col < a.col + a.length : col === a.col && row >= a.row && row < a.row + a.length)
      return a
  }
  return null
}

function cellsOf(a: Answer): Pos[] {
  return Array.from({ length: a.length }, (_, i) =>
    a.dir === 'across' ? { row: a.row, col: a.col + i } : { row: a.row + i, col: a.col },
  )
}

function activeAnswer(s: PlayState): Answer | null {
  return s.activeAnswerId === null ? null : (s.puzzle.answers.find((a) => a.id === s.activeAnswerId) ?? null)
}

export function activeCells(s: PlayState): Pos[] {
  const a = activeAnswer(s)
  return a ? cellsOf(a) : []
}

const solutionAt = (p: Puzzle, r: number, c: number) => {
  const cell = p.cells[r][c]
  return cell.kind === 'letter' ? cell.solution : ''
}
const isRight = (s: PlayState, r: number, c: number) => s.entries[r][c] === solutionAt(s.puzzle, r, c)
const inGrid = (p: Puzzle, r: number, c: number) => r >= 0 && c >= 0 && r < p.rows && c < p.cols

/** Select an answer with the cursor on its first empty square, else its first square. */
function selectAnswer(s: PlayState, a: Answer): PlayState {
  const cells = cellsOf(a)
  const cursor = cells.find((q) => s.entries[q.row][q.col] === '') ?? cells[0]
  return { ...s, cursor, dir: a.dir, activeAnswerId: a.id }
}

/** Index of the cursor within the active answer, or -1. */
function cursorIndex(s: PlayState, cells: Pos[]): number {
  const c = s.cursor
  return c ? cells.findIndex((q) => q.row === c.row && q.col === c.col) : -1
}

/** Set `done` and `notQuite` from the entries. */
function settle(s: PlayState): PlayState {
  let filled = true
  let right = true
  s.puzzle.cells.forEach((line, r) =>
    line.forEach((cell, c) => {
      if (cell.kind !== 'letter') return
      if (s.entries[r][c] === '') filled = false
      if (s.entries[r][c] !== cell.solution) right = false
    }),
  )
  const done = filled && right
  return { ...s, done, notQuite: filled && !done }
}

/** Reveal squares: correct letter, locked, wrong mark cleared. */
function reveal(s: PlayState, squares: Pos[], cost: number): PlayState {
  const entries = copy(s.entries)
  const revealed = copy(s.revealed)
  const wrong = copy(s.wrong)
  for (const { row, col } of squares) {
    entries[row][col] = solutionAt(s.puzzle, row, col)
    revealed[row][col] = true
    wrong[row][col] = false
  }
  return settle({ ...s, entries, revealed, wrong, started: true, elapsedMs: s.elapsedMs + cost, hints: s.hints + 1 })
}

function tapCell(s: PlayState, row: number, col: number): PlayState {
  const p = s.puzzle
  if (!inGrid(p, row, col)) return s
  const cell = p.cells[row][col]
  if (cell.kind === 'clue') {
    const ids = cell.answerIds
    if (ids.length === 0) return s
    const at = s.activeAnswerId === null ? -1 : ids.indexOf(s.activeAnswerId)
    const next = p.answers.find((a) => a.id === ids[(at + 1) % ids.length])
    return next ? selectAnswer(s, next) : s
  }
  if (cell.kind === 'picture') {
    const a = p.answers.find((x) => x.from.kind === 'picture' && x.from.pictureId === cell.pictureId)
    return a ? selectAnswer(s, a) : s
  }
  const same = s.cursor !== null && s.cursor.row === row && s.cursor.col === col
  if (same) {
    const flip = answerAt(p, row, col, other(s.dir))
    return flip ? { ...s, dir: flip.dir, activeAnswerId: flip.id } : s
  }
  const a = answerAt(p, row, col, 'across') ?? answerAt(p, row, col, 'down')
  return { ...s, cursor: { row, col }, dir: a ? a.dir : s.dir, activeAnswerId: a ? a.id : null }
}

function typeLetter(s: PlayState, letter: string): PlayState {
  if (!/^[a-z]$/i.test(letter)) return s
  const a = activeAnswer(s)
  if (!a || !s.cursor) return s
  const cells = cellsOf(a)
  const i = cursorIndex(s, cells)
  if (i < 0) return s
  const { row, col } = cells[i]
  let t = s
  if (!s.revealed[row][col]) {
    const entries = copy(s.entries)
    const wrong = copy(s.wrong)
    entries[row][col] = letter.toUpperCase()
    wrong[row][col] = false
    t = settle({ ...s, entries, wrong, started: true })
  }
  const later = cells.findIndex((q, j) => j > i && t.entries[q.row][q.col] === '')
  const to = later >= 0 ? later : Math.min(i + 1, cells.length - 1)
  return { ...t, cursor: cells[to] }
}

function backspace(s: PlayState): PlayState {
  const a = activeAnswer(s)
  if (!a || !s.cursor) return s
  const cells = cellsOf(a)
  const i = cursorIndex(s, cells)
  if (i < 0) return s
  const here = cells[i]
  const clear = (q: Pos, cursor: Pos): PlayState => {
    if (s.revealed[q.row][q.col] || s.entries[q.row][q.col] === '') return cursor === s.cursor ? s : { ...s, cursor }
    const entries = copy(s.entries)
    const wrong = copy(s.wrong)
    entries[q.row][q.col] = ''
    wrong[q.row][q.col] = false
    return settle({ ...s, entries, wrong, cursor })
  }
  if (!s.revealed[here.row][here.col] && s.entries[here.row][here.col] !== '') return clear(here, s.cursor)
  if (i === 0) return s
  const back = cells[i - 1]
  return clear(back, back)
}

function move(s: PlayState, dr: number, dc: number): PlayState {
  if (!s.cursor || Math.abs(dr) + Math.abs(dc) !== 1) return s
  const p = s.puzzle
  let r = s.cursor.row + dr
  let c = s.cursor.col + dc
  while (inGrid(p, r, c) && p.cells[r][c].kind !== 'letter') {
    r += dr
    c += dc
  }
  if (!inGrid(p, r, c)) return s
  const axis: Dir = dr !== 0 ? 'down' : 'across'
  const a = answerAt(p, r, c, axis) ?? answerAt(p, r, c, other(axis))
  return { ...s, cursor: { row: r, col: c }, dir: a ? a.dir : s.dir, activeAnswerId: a ? a.id : null }
}

function switchDir(s: PlayState): PlayState {
  if (!s.cursor) return s
  const flip = answerAt(s.puzzle, s.cursor.row, s.cursor.col, other(s.dir))
  return flip ? { ...s, dir: flip.dir, activeAnswerId: flip.id } : s
}

function hintLetter(s: PlayState): PlayState {
  const a = activeAnswer(s)
  if (!a || !s.cursor) return s
  const { row, col } = s.cursor
  if (!s.revealed[row][col] && !isRight(s, row, col)) return reveal(s, [s.cursor], HINT_MS.letter)
  const target = cellsOf(a).find((q) => !isRight(s, q.row, q.col))
  return target ? reveal(s, [target], HINT_MS.letter) : s
}

function hintWord(s: PlayState): PlayState {
  const a = activeAnswer(s)
  if (!a) return s
  const cells = cellsOf(a)
  if (cells.every((q) => isRight(s, q.row, q.col))) return s
  return reveal(s, cells, HINT_MS.word)
}

function check(s: PlayState): PlayState {
  const marks: Pos[] = []
  s.puzzle.cells.forEach((line, r) =>
    line.forEach((cell, c) => {
      if (cell.kind === 'letter' && s.entries[r][c] !== '' && !isRight(s, r, c) && !s.wrong[r][c]) marks.push({ row: r, col: c })
    }),
  )
  if (marks.length === 0) return s
  const wrong = copy(s.wrong)
  for (const q of marks) wrong[q.row][q.col] = true
  return { ...s, wrong, elapsedMs: s.elapsedMs + HINT_MS.check, hints: s.hints + 1 }
}

/** The play rules. Pure: never changes `s`, its puzzle or its arrays. */
export function play(s: PlayState, a: PlayAction): PlayState {
  if (a.type === 'tick') {
    return s.started && !s.done && a.ms > 0 ? { ...s, elapsedMs: s.elapsedMs + a.ms } : s
  }
  if (s.done) return s
  switch (a.type) {
    case 'tapCell':
      return tapCell(s, a.row, a.col)
    case 'type':
      return typeLetter(s, a.letter)
    case 'backspace':
      return backspace(s)
    case 'move':
      return move(s, a.dr, a.dc)
    case 'switchDir':
      return switchDir(s)
    case 'hintLetter':
      return hintLetter(s)
    case 'hintWord':
      return hintWord(s)
    case 'check':
      return check(s)
  }
}
