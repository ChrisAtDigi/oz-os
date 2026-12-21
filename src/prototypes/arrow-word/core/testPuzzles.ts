import type { Answer, Arrow, Cell, Dir, Puzzle } from './types'

/**
 * Build a puzzle from text rows, for tests. One character per cell: `#` clue square,
 * A–Z a letter. Every run of two or more letters becomes an answer, ids in reading
 * order (across before down). Its arrow is straight from the square before it, else
 * bent from the square above (across) or left (down). `sources` overrides one answer's
 * arrow, keyed `row,col,dir`. Throws if a run has no clue square to come from.
 */
export function fromRows(rows: string[], sources: Record<string, [number, number, Arrow]> = {}): Puzzle {
  const h = rows.length
  const w = rows[0].length
  const at = (r: number, c: number) => (r >= 0 && c >= 0 && r < h && c < w ? rows[r][c] : '')
  const isLetter = (ch: string) => ch >= 'A' && ch <= 'Z'
  const answers: Answer[] = []
  const starts: { row: number; col: number; dir: Dir }[] = []
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (!isLetter(at(r, c))) continue
      if (!isLetter(at(r, c - 1)) && isLetter(at(r, c + 1))) starts.push({ row: r, col: c, dir: 'across' })
      if (!isLetter(at(r - 1, c)) && isLetter(at(r + 1, c))) starts.push({ row: r, col: c, dir: 'down' })
    }
  }
  starts.sort((a, b) => a.row - b.row || a.col - b.col || (a.dir === b.dir ? 0 : a.dir === 'across' ? -1 : 1))
  starts.forEach((s, i) => {
    const dr = s.dir === 'down' ? 1 : 0
    const dc = s.dir === 'across' ? 1 : 0
    let word = ''
    while (isLetter(at(s.row + dr * word.length, s.col + dc * word.length))) {
      word += at(s.row + dr * word.length, s.col + dc * word.length)
    }
    const straight = at(s.row - dr, s.col - dc) === '#'
    const bent = at(s.row - dc, s.col - dr) === '#' // above an across answer, left of a down one
    const given = sources[`${s.row},${s.col},${s.dir}`]
    let from: [number, number, Arrow]
    if (given) from = given
    else if (straight) from = [s.row - dr, s.col - dc, s.dir === 'across' ? 'right' : 'down']
    else if (bent) from = [s.row - dc, s.col - dr, s.dir === 'across' ? 'down-then-across' : 'right-then-down']
    else throw new Error(`fromRows: no clue square to clue the answer at r${s.row}c${s.col}`)
    answers.push({
      id: i + 1,
      row: s.row,
      col: s.col,
      dir: s.dir,
      length: word.length,
      word,
      clue: `Clue ${word}`,
      lengths: [word.length],
      from: { kind: 'clue', row: from[0], col: from[1], arrow: from[2] },
    })
  })
  const cells: Cell[][] = rows.map((line, r) =>
    [...line].map((ch, c): Cell => {
      if (ch === '#') {
        const ids = answers.filter((a) => a.from.kind === 'clue' && a.from.row === r && a.from.col === c).map((a) => a.id)
        return { kind: 'clue', answerIds: ids }
      }
      return { kind: 'letter', solution: ch }
    }),
  )
  return { size: 'small', sa: false, seed: 0, rows: h, cols: w, cells, answers, fixed: false }
}

/**
 * A small legal puzzle (4 rows by 5 columns) with letters on the edges and bent arrows,
 * two of them from squares away from the edge. Ids: 1 AE, 2 BC, 3 DE, 4 FGH, 5 FK, 6 GL,
 * 7 HM, 8 IJKLM. Clue squares: r0c0 holds 1 and 3, r0c2 holds 2, r1c2 holds 4 (bent,
 * down-then-across), r1c3 holds 6, r1c4 holds 7, r2c0 holds 8, r2c1 holds 5 (bent,
 * right-then-down).
 */
export function legalFixture(): Puzzle {
  return fromRows(['#A#BC', 'DE###', '##FGH', 'IJKLM'], {
    '2,2,across': [1, 2, 'down-then-across'],
    '2,2,down': [2, 1, 'right-then-down'],
  })
}
