import { SIZES } from './types'
import type { Answer, Arrow, Cell, Dir, Puzzle } from './types'

const RIGHT_TYPE: Arrow[] = ['right', 'right-then-down']
const DOWN_TYPE: Arrow[] = ['down', 'down-then-across']

const at = (r: number, c: number) => `r${r}c${c}`

interface Run {
  row: number
  col: number
  dir: Dir
  length: number
}

/** Every maximal run of two or more letters, across and down. */
function findRuns(p: Puzzle): Run[] {
  const isLetter = (r: number, c: number) => p.cells[r]?.[c]?.kind === 'letter'
  const runs: Run[] = []
  for (const dir of ['across', 'down'] as const) {
    const dr = dir === 'down' ? 1 : 0
    const dc = dir === 'across' ? 1 : 0
    for (let r = 0; r < p.cells.length; r++) {
      for (let c = 0; c < (p.cells[r]?.length ?? 0); c++) {
        if (!isLetter(r, c) || isLetter(r - dr, c - dc)) continue
        let length = 0
        while (isLetter(r + dr * length, c + dc * length)) length++
        if (length >= 2) runs.push({ row: r, col: c, dir, length })
      }
    }
  }
  return runs
}

function wordAt(p: Puzzle, a: Answer): string | null {
  let word = ''
  for (let i = 0; i < a.length; i++) {
    const cell = p.cells[a.row + (a.dir === 'down' ? i : 0)]?.[a.col + (a.dir === 'across' ? i : 0)]
    if (cell?.kind !== 'letter') return null
    word += cell.solution
  }
  return word
}

/** The problem, if any, with an answer's arrow. */
function arrowProblem(p: Puzzle, a: Answer): string | null {
  const from = a.from
  if (from.kind === 'picture') {
    const block = findBlocks(p).find((b) => b.pictureId === from.pictureId)
    if (!block) return `picture arrow points at picture ${from.pictureId}, which is not in the grid`
    const beside = a.dir === 'across' ? a.row === block.top + 1 && a.col === block.left + 3 : a.row === block.top + 3 && a.col === block.left + 1
    return beside ? null : 'picture arrow must lead to an answer starting right of the middle row or below the middle column of the picture'
  }
  const source = p.cells[from.row]?.[from.col]
  if (source?.kind !== 'clue') return `arrow comes from ${at(from.row, from.col)}, which is not a clue square`
  const ok = (cond: boolean) => (cond ? null : `${from.arrow} arrow does not fit an answer ${a.dir === 'across' ? 'running across' : 'running down'} from ${at(from.row, from.col)}`)
  switch (from.arrow) {
    case 'right':
      return ok(a.dir === 'across' && from.row === a.row && from.col === a.col - 1)
    case 'down':
      return ok(a.dir === 'down' && from.col === a.col && from.row === a.row - 1)
    case 'down-then-across':
      return ok(a.dir === 'across' && from.col === a.col && from.row === a.row - 1)
    case 'right-then-down':
      return ok(a.dir === 'down' && from.row === a.row && from.col === a.col - 1)
  }
}

interface Block {
  pictureId: string
  top: number
  left: number
}

function findBlocks(p: Puzzle): Block[] {
  const blocks = new Map<string, Block>()
  for (const row of p.cells) {
    for (const cell of row) {
      if (cell.kind === 'picture' && !blocks.has(cell.pictureId)) {
        blocks.set(cell.pictureId, { pictureId: cell.pictureId, top: cell.top, left: cell.left })
      }
    }
  }
  return [...blocks.values()]
}

/** Empty when the puzzle follows every grid rule; otherwise one short sentence per problem. */
export function checkPuzzle(p: Puzzle): string[] {
  const out: string[] = []
  const cellAt = (r: number, c: number): Cell | undefined => p.cells[r]?.[c]

  // Shape.
  if (p.cells.length !== p.rows) out.push(`r0c0: grid has ${p.cells.length} rows, expected ${p.rows}`)
  p.cells.forEach((row, r) => {
    if (row.length !== p.cols) out.push(`${at(r, 0)}: row has ${row.length} cells, expected ${p.cols}`)
  })

  // Rule 1: the corner is a clue square or part of a picture.
  const corner = cellAt(0, 0)
  if (corner && corner.kind !== 'clue' && corner.kind !== 'picture') out.push('r0c0: corner must be a clue square or a picture')

  // Rule 2: runs and answers.
  const runs = findRuns(p)
  const ids = new Set<number>()
  for (const a of p.answers) {
    if (ids.has(a.id)) out.push(`${at(a.row, a.col)}: answer id ${a.id} is used twice`)
    ids.add(a.id)
  }
  for (const run of runs) {
    const matches = p.answers.filter((a) => a.row === run.row && a.col === run.col && a.dir === run.dir && a.length === run.length)
    if (matches.length === 0) out.push(`${at(run.row, run.col)}: run of ${run.length} letters ${run.dir} has no answer`)
    if (matches.length > 1) out.push(`${at(run.row, run.col)}: run of ${run.length} letters ${run.dir} has ${matches.length} answers`)
  }
  for (const a of p.answers) {
    const isRun = runs.some((r) => r.row === a.row && r.col === a.col && r.dir === a.dir && r.length === a.length)
    if (!isRun) {
      out.push(`${at(a.row, a.col)}: answer ${a.id} (${a.dir}, length ${a.length}) is not a run of letters`)
      continue
    }
    if (wordAt(p, a) !== a.word) out.push(`${at(a.row, a.col)}: answer ${a.id} word ${a.word} does not match the squares`)
    if (a.word.length !== a.length) out.push(`${at(a.row, a.col)}: answer ${a.id} word is not ${a.length} letters`)
    if (a.lengths.reduce((s, n) => s + n, 0) !== a.length) out.push(`${at(a.row, a.col)}: answer ${a.id} lengths do not add up to ${a.length}`)
  }

  // Rule 3: every letter is in an answer.
  p.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind !== 'letter') return
      const inAnswer = p.answers.some((a) => (a.dir === 'across' ? a.row === r && c >= a.col && c < a.col + a.length : a.col === c && r >= a.row && r < a.row + a.length))
      if (!inAnswer) out.push(`${at(r, c)}: letter in no answer`)
    }),
  )

  // Rule 4: arrows.
  for (const a of p.answers) {
    const problem = arrowProblem(p, a)
    if (problem) out.push(`${at(a.row, a.col)}: ${problem}`)
  }

  // Rule 5: clue squares.
  p.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind !== 'clue') return
      const owned = p.answers.filter((a) => a.from.kind === 'clue' && a.from.row === r && a.from.col === c)
      if (owned.length < 1 || owned.length > 2) out.push(`${at(r, c)}: clue square holds ${owned.length} answers (needs 1 or 2)`)
      for (const a of owned) if (!cell.answerIds.includes(a.id)) out.push(`${at(r, c)}: clue square does not list answer ${a.id}`)
      for (const id of cell.answerIds) {
        if (!owned.some((a) => a.id === id)) out.push(`${at(r, c)}: clue square lists answer ${id}, which does not come from it`)
      }
      const arrows = owned.map((a) => (a.from.kind === 'clue' ? a.from.arrow : 'right'))
      if (arrows.filter((x) => RIGHT_TYPE.includes(x)).length > 1) out.push(`${at(r, c)}: clue square has two right arrows`)
      if (arrows.filter((x) => DOWN_TYPE.includes(x)).length > 1) out.push(`${at(r, c)}: clue square has two down arrows`)
    }),
  )

  // Rule 6: picture blocks.
  const blocks = findBlocks(p)
  p.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind !== 'picture') return
      const block = blocks.find((b) => b.pictureId === cell.pictureId)!
      if (cell.top !== block.top || cell.left !== block.left) out.push(`${at(r, c)}: picture block ${cell.pictureId} has squares that disagree about where it is`)
    }),
  )
  for (const b of blocks) {
    let broken = false
    for (let dr = 0; dr < 3 && !broken; dr++) {
      for (let dc = 0; dc < 3 && !broken; dc++) {
        const cell = cellAt(b.top + dr, b.left + dc)
        if (cell?.kind !== 'picture' || cell.pictureId !== b.pictureId || cell.top !== b.top || cell.left !== b.left) {
          out.push(`${at(b.top + dr, b.left + dc)}: picture block ${b.pictureId} is not a complete 3×3`)
          broken = true
        }
      }
    }
    const clued = p.answers.filter((a) => a.from.kind === 'picture' && a.from.pictureId === b.pictureId).length
    if (clued !== 1) out.push(`${at(b.top, b.left)}: picture ${b.pictureId} must clue exactly one answer, found ${clued}`)
  }
  if (p.rows === SIZES[p.size].rows && p.cols === SIZES[p.size].cols && blocks.length !== SIZES[p.size].pictures) {
    out.push(`r0c0: expected ${SIZES[p.size].pictures} picture blocks, found ${blocks.length}`)
  }

  // Rule 7: no answer word twice.
  const seen = new Set<string>()
  for (const a of p.answers) {
    if (seen.has(a.word)) out.push(`${at(a.row, a.col)}: word ${a.word} appears twice`)
    seen.add(a.word)
  }

  return out
}
