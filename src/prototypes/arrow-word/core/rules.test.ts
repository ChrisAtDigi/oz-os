import { describe, expect, it } from 'vitest'
import { GENERAL } from './bank'
import { PICTURES } from './pictureAnswers'
import { checkPuzzle } from './rules'
import { fromRows, legalFixture } from './testPuzzles'
import { FIXED } from './fixed'
import { SIZES } from './types'
import type { Arrow, Puzzle } from './types'

const hit = (p: Puzzle, prefix: string, text = '') => checkPuzzle(p).some((m) => m.startsWith(prefix) && m.includes(text))
const answer = (p: Puzzle, id: number) => p.answers.find((a) => a.id === id)!

describe('fromRows', () => {
  it('derives answers, arrows and clue squares', () => {
    const p = legalFixture()
    expect(p.answers.map((a) => a.word)).toEqual(['AE', 'BC', 'DE', 'FGH', 'FK', 'GL', 'HM', 'IJKLM'])
    expect(p.cells[0][0]).toEqual({ kind: 'clue', answerIds: [1, 3] })
    expect(p.cells[1][2]).toEqual({ kind: 'clue', answerIds: [4] })
    expect(p.cells[2][1]).toEqual({ kind: 'clue', answerIds: [5] })
  })
  it('throws on a run with no clue square to come from', () => {
    expect(() => fromRows(['AB#', '##C'])).toThrow()
  })
})

describe('checkPuzzle on a legal grid', () => {
  it('reports nothing', () => {
    expect(checkPuzzle(legalFixture())).toEqual([])
  })
  it('accepts bent arrows from squares away from the edge', () => {
    const p = legalFixture()
    const bent = (id: number) => answer(p, id).from as { row: number; col: number; arrow: string }
    expect(bent(4)).toMatchObject({ row: 1, col: 2, arrow: 'down-then-across' })
    expect(bent(5)).toMatchObject({ row: 2, col: 1, arrow: 'right-then-down' })
    expect(checkPuzzle(p)).toEqual([])
  })
})

describe('rule 1: the corner', () => {
  it('flags a corner that is neither a clue square nor a picture', () => {
    const p = legalFixture()
    p.cells[0][0] = { kind: 'letter', solution: 'Z' }
    expect(hit(p, 'r0c0', 'corner')).toBe(true)
  })
})

describe('rule 2: runs and answers', () => {
  it('flags a run with no answer', () => {
    const p = legalFixture()
    p.answers = p.answers.filter((a) => a.id !== 8)
    expect(hit(p, 'r3c0', 'no answer')).toBe(true)
  })
  it('flags an answer that is not a run', () => {
    const p = legalFixture()
    answer(p, 2).length = 3
    expect(hit(p, 'r0c3', 'not a run')).toBe(true)
  })
  it('flags a word that does not match the squares', () => {
    const p = legalFixture()
    answer(p, 4).word = 'FGX'
    expect(hit(p, 'r2c2', 'word')).toBe(true)
  })
  it('flags lengths that do not sum to the length', () => {
    const p = legalFixture()
    answer(p, 8).lengths = [3]
    expect(hit(p, 'r3c0', 'lengths')).toBe(true)
  })
})

describe('rule 3: every letter is in an answer', () => {
  it('flags a letter that is in no answer', () => {
    const p = legalFixture()
    p.answers = p.answers.filter((a) => a.id !== 8) // I is only in IJKLM
    expect(hit(p, 'r3c0', 'letter in no answer')).toBe(true)
  })
})

describe('rule 4: arrows', () => {
  const setFrom = (p: Puzzle, id: number, row: number, col: number, arrow: Arrow) => {
    answer(p, id).from = { kind: 'clue', row, col, arrow }
  }
  it('flags a right arrow on a down answer', () => {
    const p = legalFixture()
    setFrom(p, 6, 1, 3, 'right')
    expect(hit(p, 'r2c3', 'arrow')).toBe(true)
  })
  it('flags a straight arrow from a square that is not directly before the answer', () => {
    const p = legalFixture()
    setFrom(p, 2, 2, 0, 'right')
    expect(hit(p, 'r0c3', 'arrow')).toBe(true)
  })
  it('flags a right-then-down arrow whose clue square is not directly left of the first square', () => {
    const p = legalFixture()
    setFrom(p, 1, 2, 0, 'right-then-down')
    expect(hit(p, 'r0c1', 'arrow')).toBe(true)
  })
  it('flags a down-then-across arrow whose clue square is not directly above the first square', () => {
    const p = legalFixture()
    setFrom(p, 3, 2, 0, 'down-then-across')
    expect(hit(p, 'r1c0', 'arrow')).toBe(true)
  })
  it('flags an arrow from a square that is not a clue square', () => {
    const p = legalFixture()
    setFrom(p, 5, 3, 2, 'down')
    expect(hit(p, 'r2c2', 'clue square')).toBe(true)
  })
  it('flags a picture arrow to an answer that does not start beside the block', () => {
    const p = structuredClone(FIXED.small[0])
    const a = p.answers.find((x) => x.from.kind === 'picture')!
    const other = p.answers.find((x) => x.from.kind === 'clue' && x.dir === a.dir)!
    other.from = { kind: 'picture', pictureId: (a.from as { pictureId: string }).pictureId }
    expect(hit(p, `r${other.row}c${other.col}`, 'picture')).toBe(true)
  })
})

describe('rule 5: clue squares', () => {
  const ids = (p: Puzzle, r: number, c: number) => p.cells[r][c] as { answerIds: number[] }
  it('flags a clue square that does not list its answer', () => {
    const p = legalFixture()
    ids(p, 0, 0).answerIds = [1]
    expect(hit(p, 'r0c0', 'does not list')).toBe(true)
  })
  it('flags a clue square listing an answer that does not come from it', () => {
    const p = legalFixture()
    ids(p, 0, 2).answerIds = [2, 7]
    expect(hit(p, 'r0c2', 'does not come from')).toBe(true)
  })
  it('flags a clue square with no answer', () => {
    const p = legalFixture()
    p.cells[3][4] = { kind: 'clue', answerIds: [] }
    expect(hit(p, 'r3c4', '1 or 2')).toBe(true)
  })
  it('flags two right-type arrows in one square', () => {
    const p = legalFixture()
    answer(p, 8).from = { kind: 'clue', row: 0, col: 2, arrow: 'right' }
    ids(p, 0, 2).answerIds = [2, 8]
    expect(hit(p, 'r0c2', 'two right')).toBe(true)
  })
  it('flags two down-type arrows in one square', () => {
    const p = legalFixture()
    answer(p, 8).from = { kind: 'clue', row: 0, col: 0, arrow: 'down-then-across' }
    ids(p, 0, 0).answerIds = [1, 3, 8]
    expect(hit(p, 'r0c0', 'two down')).toBe(true)
  })
})

describe('rule 6: picture blocks', () => {
  it('flags a block with a cell missing', () => {
    const p = structuredClone(FIXED.small[0])
    p.cells[2][2] = { kind: 'clue', answerIds: [] }
    expect(hit(p, 'r2c2', 'picture block')).toBe(true)
  })
  it('flags a picture that clues no answer', () => {
    const p = structuredClone(FIXED.small[0])
    p.answers = p.answers.filter((a) => a.from.kind !== 'picture')
    expect(hit(p, 'r0c0', 'exactly one answer')).toBe(true)
  })
  it('flags the wrong number of blocks', () => {
    const p = structuredClone(FIXED.small[0])
    p.size = 'medium'
    p.rows = SIZES.medium.rows
    p.cols = SIZES.medium.cols
    // a small grid claiming to be medium: dimensions are padded so the count check applies
    for (const row of p.cells) while (row.length < p.cols) row.push({ kind: 'clue', answerIds: [] })
    while (p.cells.length < p.rows) p.cells.push(Array.from({ length: p.cols }, () => ({ kind: 'clue', answerIds: [] }) as const))
    expect(hit(p, 'r0c0', 'expected 2 picture')).toBe(true)
  })
  it('skips the block count when the grid is not full size', () => {
    expect(checkPuzzle(legalFixture()).some((m) => m.includes('picture block'))).toBe(false)
  })
})

describe('rule 7: no repeated words', () => {
  it('flags a word used twice', () => {
    const p = legalFixture()
    answer(p, 2).word = 'AE'
    expect(hit(p, 'r0c3', 'twice')).toBe(true)
  })
})

describe('the hand-made puzzles', () => {
  it('are legal', () => {
    expect(checkPuzzle(FIXED.small[0])).toEqual([])
    expect(checkPuzzle(FIXED.medium[0])).toEqual([])
  })
  it('have the right size, flags and picture count', () => {
    for (const size of ['small', 'medium'] as const) {
      for (const p of FIXED[size]) {
        expect(p.size).toBe(size)
        expect(p.rows).toBe(SIZES[size].rows)
        expect(p.cols).toBe(SIZES[size].cols)
        expect(p.fixed).toBe(true)
        expect(p.sa).toBe(false)
        expect(p.answers.filter((a) => a.from.kind === 'picture')).toHaveLength(SIZES[size].pictures)
      }
    }
  })
  it('use only bank words, with the bank clue, apart from picture answers', () => {
    const bank = new Map(GENERAL.map((w) => [w.word, w]))
    for (const p of [...FIXED.small, ...FIXED.medium]) {
      for (const a of p.answers) {
        if (a.from.kind === 'picture') {
          const pic = PICTURES.find((x) => x.id === (a.from as { pictureId: string }).pictureId)!
          expect(a.word).toBe(pic.answer)
          expect(a.lengths).toEqual(pic.lengths)
          expect(a.clue).toBe(`(${pic.lengths.join(',')})`)
        } else {
          const w = bank.get(a.word)
          expect(w, a.word).toBeDefined()
          expect(w!.clues).toContain(a.clue)
        }
      }
    }
  })
})
