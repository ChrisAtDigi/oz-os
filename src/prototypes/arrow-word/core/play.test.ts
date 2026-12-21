import { describe, expect, it } from 'vitest'
import { HINT_MS, activeCells, answerAt, newPlay, play } from './play'
import type { PlayAction, PlayState } from './play'
import { legalFixture } from './testPuzzles'
import { FIXED } from './fixed'

// legalFixture():
//   r0  # A # B C      1 AE (down c1), 2 BC (across r0)
//   r1  D E # # #      3 DE (across r1)
//   r2  # # F G H      4 FGH (across r2), 5 FK, 6 GL, 7 HM (down)
//   r3  I J K L M      8 IJKLM (across r3)
// Shared squares: E (r1c1) in 1 and 3; F, G, H, K, L, M in an across and a down answer.

const run = (s: PlayState, ...actions: PlayAction[]) => actions.reduce(play, s)
const tap = (row: number, col: number): PlayAction => ({ type: 'tapCell', row, col })
const key = (letter: string): PlayAction => ({ type: 'type', letter })
const BS: PlayAction = { type: 'backspace' }
const typed = (word: string) => [...word].map(key)
const fresh = () => newPlay(legalFixture())
const cur = (s: PlayState) => s.cursor && [s.cursor.row, s.cursor.col]

/**
 * Tap each letter square in turn and type its solution, except one square given a wrong
 * letter (`wrongAt`) and one left alone (`skip`).
 */
function fillAll(s: PlayState, wrongAt?: [number, number], skip?: [number, number]): PlayState {
  let t = s
  s.puzzle.cells.forEach((line, r) =>
    line.forEach((cell, c) => {
      if (cell.kind !== 'letter' || (skip && skip[0] === r && skip[1] === c)) return
      const isWrong = wrongAt && wrongAt[0] === r && wrongAt[1] === c
      t = run(t, tap(r, c), key(isWrong ? (cell.solution === 'Z' ? 'Y' : 'Z') : cell.solution))
    }),
  )
  return t
}
const fillAllBut = (s: PlayState, row: number, col: number) => fillAll(s, undefined, [row, col])

describe('newPlay and helpers', () => {
  it('starts empty with no cursor and the timer stopped', () => {
    const s = fresh()
    expect(s.entries.flat().every((e) => e === '')).toBe(true)
    expect(s.revealed.flat().some(Boolean)).toBe(false)
    expect(s.wrong.flat().some(Boolean)).toBe(false)
    expect(s.cursor).toBeNull()
    expect(s.activeAnswerId).toBeNull()
    expect(s).toMatchObject({ started: false, elapsedMs: 0, hints: 0, done: false, notQuite: false })
    expect(s.entries.length).toBe(4)
    expect(s.entries[0].length).toBe(5)
  })

  it('answerAt finds the answer through a square in each direction', () => {
    const p = legalFixture()
    expect(answerAt(p, 1, 1, 'across')?.id).toBe(3)
    expect(answerAt(p, 1, 1, 'down')?.id).toBe(1)
    expect(answerAt(p, 0, 3, 'down')).toBeNull()
    expect(answerAt(p, 0, 0, 'across')).toBeNull()
    // bent answers run along their own direction: 4 FGH is across though its clue is above
    expect(answerAt(p, 2, 4, 'across')?.id).toBe(4)
    expect(answerAt(p, 3, 2, 'down')?.id).toBe(5)
  })

  it('activeCells lists the active answer in order, or nothing', () => {
    expect(activeCells(fresh())).toEqual([])
    const s = play(fresh(), tap(3, 2))
    expect(activeCells(s)).toEqual([0, 1, 2, 3, 4].map((col) => ({ row: 3, col })))
  })
})

describe('tapCell', () => {
  it('on a letter selects across first when it is in an across answer', () => {
    const s = play(fresh(), tap(3, 2))
    expect(cur(s)).toEqual([3, 2])
    expect(s.dir).toBe('across')
    expect(s.activeAnswerId).toBe(8)
  })

  it('on a letter only in a down answer selects down', () => {
    const s = play(fresh(), tap(0, 1))
    expect(s.dir).toBe('down')
    expect(s.activeAnswerId).toBe(1)
  })

  it('on the selected square again switches direction when it is in both', () => {
    let s = run(fresh(), tap(3, 2), tap(3, 2))
    expect(s.dir).toBe('down')
    expect(s.activeAnswerId).toBe(5)
    s = play(s, tap(3, 2))
    expect(s.dir).toBe('across')
    expect(s.activeAnswerId).toBe(8)
  })

  it('on the selected square again keeps the direction when it is in one answer only', () => {
    const s = run(fresh(), tap(0, 3), tap(0, 3))
    expect(s.dir).toBe('across')
    expect(s.activeAnswerId).toBe(2)
  })

  it('on a clue square selects its first answer, cursor on its first empty square', () => {
    let s = run(fresh(), tap(1, 0), key('D')) // fill D of answer 3
    s = play(s, tap(0, 0))
    expect(s.activeAnswerId).toBe(1) // 1 is the first answer of r0c0
    expect(s.dir).toBe('down')
    expect(cur(s)).toEqual([0, 1])
    // fill AE, then the clue for DE puts the cursor on its first empty square (E is filled)
    s = run(s, key('A'), key('E'), tap(0, 0))
    expect(s.activeAnswerId).toBe(3)
    expect(cur(s)).toEqual([1, 0])
  })

  it('on a clue square with a full answer puts the cursor on its first square', () => {
    const s = run(fresh(), tap(0, 3), ...typed('BC'), tap(0, 2))
    expect(s.activeAnswerId).toBe(2)
    expect(cur(s)).toEqual([0, 3])
  })

  it('on a two-clue square again cycles to its second answer and back', () => {
    let s = play(fresh(), tap(0, 0))
    expect(s.activeAnswerId).toBe(1)
    s = play(s, tap(0, 0))
    expect(s.activeAnswerId).toBe(3)
    expect(s.dir).toBe('across')
    expect(cur(s)).toEqual([1, 0])
    s = play(s, tap(0, 0))
    expect(s.activeAnswerId).toBe(1)
  })

  it('on a clue square with a bent arrow selects the answer it points to', () => {
    const s = play(fresh(), tap(1, 2))
    expect(s.activeAnswerId).toBe(4)
    expect(s.dir).toBe('across')
    expect(cur(s)).toEqual([2, 2])
  })

  it("on a picture selects the picture's answer, cursor on its first empty square", () => {
    const p = FIXED.small[0] // hot-dog picture at r0–2 c0–2; answer 4 HOTDOG across r1 c3–8
    let s = play(newPlay(p), tap(2, 1))
    expect(s.activeAnswerId).toBe(4)
    expect(s.dir).toBe('across')
    expect(cur(s)).toEqual([1, 3])
    s = run(s, key('H'), key('O'), tap(0, 0))
    expect(cur(s)).toEqual([1, 5])
  })

  it('outside the grid is ignored', () => {
    const s = play(fresh(), tap(3, 2))
    expect(play(s, tap(9, 9))).toBe(s)
  })
})

describe('type', () => {
  it('is ignored before a cursor', () => {
    const s = fresh()
    expect(play(s, key('A'))).toBe(s)
  })

  it('ignores anything but one letter A–Z', () => {
    const s = play(fresh(), tap(3, 0))
    for (const k of ['1', ' ', 'AB', '', 'é', '-']) expect(play(s, key(k))).toBe(s)
  })

  it('writes in upper case, sets started and moves on', () => {
    const s = run(fresh(), tap(3, 0), key('i'))
    expect(s.entries[3][0]).toBe('I')
    expect(s.started).toBe(true)
    expect(cur(s)).toEqual([3, 1])
  })

  it('moves to the next empty square later in the answer, skipping filled ones', () => {
    let s = run(fresh(), tap(3, 1), key('J'), key('K')) // J and K filled, cursor at L
    s = play(s, tap(3, 0)) // back to I
    s = play(s, key('I'))
    expect(cur(s)).toEqual([3, 3])
  })

  it('does not wrap back to empty squares earlier in the answer', () => {
    let s = run(fresh(), tap(3, 3), key('L'), key('M'))
    expect(cur(s)).toEqual([3, 4]) // stays on the last square
    s = play(s, tap(3, 2)) // K, with M filled and I, J empty
    s = play(s, key('K'))
    expect(cur(s)).toEqual([3, 3]) // no empty later: the next square
  })

  it('Review Focus 1: typing over a full answer moves one square at a time and stays on the last', () => {
    let s = run(fresh(), tap(3, 0), ...typed('IJKLM'))
    expect(cur(s)).toEqual([3, 4])
    s = play(s, tap(3, 0))
    expect(s.activeAnswerId).toBe(8)
    s = run(s, ...typed('XXXXXXX'))
    expect(s.entries[3]).toEqual(['X', 'X', 'X', 'X', 'X'])
    expect(cur(s)).toEqual([3, 4])
    expect(s.activeAnswerId).toBe(8)
  })

  it('on a revealed square writes nothing and just advances', () => {
    let s = run(fresh(), tap(3, 1), { type: 'hintLetter' }) // reveal J, cursor stays on it
    s = play(s, key('Q'))
    expect(s.entries[3][1]).toBe('J')
    expect(s.wrong[3][1]).toBe(false)
    expect(cur(s)).toEqual([3, 2])
  })

  it("clears that square's wrong mark", () => {
    let s = run(fresh(), tap(3, 0), key('Q'), { type: 'check' })
    expect(s.wrong[3][0]).toBe(true)
    s = run(s, tap(3, 0), key('Q'))
    expect(s.wrong[3][0]).toBe(false)
  })

  it('is ignored after done', () => {
    let s = fillAll(fresh())
    expect(s.done).toBe(true)
    s = play(s, tap(3, 0))
    const after = play(s, key('Q'))
    expect(after.entries[3][0]).toBe('I')
  })
})

describe('backspace', () => {
  it('clears a filled square and stays', () => {
    const s = run(fresh(), tap(3, 0), key('I'), tap(3, 0), BS)
    expect(s.entries[3][0]).toBe('')
    expect(cur(s)).toEqual([3, 0])
  })

  it('on an empty square steps back one and clears that', () => {
    const s = run(fresh(), tap(3, 0), key('I'), BS)
    expect(cur(s)).toEqual([3, 0])
    expect(s.entries[3][0]).toBe('')
  })

  it('Review Focus 1: on the empty first square stays in the answer', () => {
    // D of DE (r1c0) is the first square; to its left is the grid edge, above is a clue square
    let s = play(fresh(), tap(1, 0))
    s = run(s, BS, BS)
    expect(cur(s)).toEqual([1, 0])
    expect(s.activeAnswerId).toBe(3)
    // F of FGH (r2c2) has a clue square to its left
    s = run(s, tap(2, 2), BS)
    expect(cur(s)).toEqual([2, 2])
    expect(s.activeAnswerId).toBe(4)
  })

  it('does not clear a revealed square, stepping back onto it', () => {
    let s = run(fresh(), tap(3, 0), { type: 'hintLetter' }) // reveal I
    s = run(s, tap(3, 1), BS)
    expect(cur(s)).toEqual([3, 0])
    expect(s.entries[3][0]).toBe('I')
    expect(s.revealed[3][0]).toBe(true)
  })

  it('on a revealed square under the cursor steps back instead of clearing it', () => {
    let s = run(fresh(), tap(3, 0), key('I'), { type: 'hintLetter' }) // reveal J (cursor at J)
    expect(s.revealed[3][1]).toBe(true)
    s = play(s, BS)
    expect(s.entries[3][1]).toBe('J')
    expect(cur(s)).toEqual([3, 0])
    expect(s.entries[3][0]).toBe('')
  })

  it("clears the cleared square's wrong mark", () => {
    let s = run(fresh(), tap(3, 0), key('Q'), { type: 'check' })
    s = run(s, tap(3, 0), BS)
    expect(s.wrong[3][0]).toBe(false)
  })
})

describe('move', () => {
  const mv = (dr: -1 | 0 | 1, dc: -1 | 0 | 1): PlayAction => ({ type: 'move', dr, dc })

  it('is ignored before a cursor', () => {
    const s = fresh()
    expect(play(s, mv(0, 1))).toBe(s)
  })

  it('moves along a row and sets dir to the axis moved along', () => {
    let s = run(fresh(), tap(3, 2), tap(3, 2)) // down
    expect(s.dir).toBe('down')
    s = play(s, mv(0, 1))
    expect(cur(s)).toEqual([3, 3])
    expect(s.dir).toBe('across')
    expect(s.activeAnswerId).toBe(8)
  })

  it('skips over non-letter cells', () => {
    const s = run(fresh(), tap(0, 1), mv(0, 1)) // A → past # at c2 → B
    expect(cur(s)).toEqual([0, 3])
    expect(s.activeAnswerId).toBe(2)
  })

  it('stops at the edge', () => {
    let s = run(fresh(), tap(3, 4), mv(0, 1))
    expect(cur(s)).toEqual([3, 4])
    s = run(s, tap(1, 0), mv(0, -1))
    expect(cur(s)).toEqual([1, 0])
    s = run(s, tap(0, 4), mv(1, 0))
    expect(cur(s)).toEqual([2, 4]) // C → past # r1c4 → H
    s = run(s, tap(0, 3), mv(-1, 0))
    expect(cur(s)).toEqual([0, 3])
  })

  it('moving down onto a square with no down answer uses across', () => {
    const s = run(fresh(), tap(0, 1), mv(1, 0)) // A → E (down answer 1 continues)
    expect(s.dir).toBe('down')
    const t = run(fresh(), tap(0, 1), mv(1, 0), mv(1, 0)) // A → E → past # → J, no down answer
    expect(cur(t)).toEqual([3, 1])
    expect(t.dir).toBe('across')
    expect(t.activeAnswerId).toBe(8)
  })

  it('moving across onto a square with no across answer uses down', () => {
    const s = run(fresh(), tap(1, 1), mv(0, 1)) // E → nothing to the right but #: stays
    expect(cur(s)).toEqual([1, 1])
    const t = run(fresh(), tap(0, 4), mv(0, -1), mv(0, -1)) // C → B → past # → A (down only)
    expect(cur(t)).toEqual([0, 1])
    expect(t.dir).toBe('down')
    expect(t.activeAnswerId).toBe(1)
  })
})

describe('switchDir', () => {
  it('switches when the square is in answers both ways', () => {
    const s = run(fresh(), tap(1, 1), { type: 'switchDir' })
    expect(s.dir).toBe('down')
    expect(s.activeAnswerId).toBe(1)
    expect(cur(s)).toEqual([1, 1])
  })

  it('does nothing when the square is in one answer only', () => {
    const s = play(fresh(), tap(3, 0))
    expect(play(s, { type: 'switchDir' })).toEqual(s)
  })
})

describe('hints', () => {
  it('hintLetter reveals the cursor square and costs 10 s', () => {
    const s = run(fresh(), tap(3, 2), { type: 'hintLetter' })
    expect(s.entries[3][2]).toBe('K')
    expect(s.revealed[3][2]).toBe(true)
    expect(s.elapsedMs).toBe(HINT_MS.letter)
    expect(s.hints).toBe(1)
    expect(s.started).toBe(true)
  })

  it('hintLetter reveals the first wrong or empty square when the cursor square is right', () => {
    let s = run(fresh(), tap(3, 0), ...typed('IQ'), tap(3, 0), { type: 'hintLetter' })
    expect(s.revealed[3][0]).toBe(false)
    expect(s.revealed[3][1]).toBe(true)
    expect(s.entries[3][1]).toBe('J')
    s = run(s, tap(3, 0), { type: 'hintLetter' })
    expect(s.revealed[3][2]).toBe(true) // the first empty one now
  })

  it('hintLetter clears the wrong mark of the square it reveals', () => {
    let s = run(fresh(), tap(3, 0), key('Q'), { type: 'check' }, tap(3, 0))
    expect(s.wrong[3][0]).toBe(true)
    s = play(s, { type: 'hintLetter' })
    expect(s.wrong[3][0]).toBe(false)
    expect(s.entries[3][0]).toBe('I')
  })

  it('hintLetter with nothing to do is ignored and costs nothing', () => {
    const s = run(fresh(), tap(3, 0), ...typed('IJKLM'))
    expect(play(s, { type: 'hintLetter' })).toBe(s)
    expect(play(fresh(), { type: 'hintLetter' })).toEqual(fresh())
  })

  it('hintWord reveals the whole active answer and costs 30 s', () => {
    const s = run(fresh(), tap(3, 0), key('Q'), { type: 'check' }, tap(3, 0), { type: 'hintWord' })
    expect(s.entries[3]).toEqual(['I', 'J', 'K', 'L', 'M'])
    expect(s.revealed[3]).toEqual([true, true, true, true, true])
    expect(s.wrong[3][0]).toBe(false)
    expect(s.elapsedMs).toBe(HINT_MS.check + HINT_MS.word)
    expect(s.hints).toBe(2)
    expect(s.started).toBe(true)
  })

  it('hintWord with nothing to do is ignored', () => {
    const s = run(fresh(), tap(0, 3), ...typed('BC'))
    expect(play(s, { type: 'hintWord' })).toBe(s)
  })

  it('check marks every filled wrong square and costs 5 s', () => {
    let s = run(fresh(), tap(3, 0), ...typed('IQKZM'), tap(0, 3), ...typed('B'))
    s = play(s, { type: 'check' })
    expect(s.wrong[3]).toEqual([false, true, false, true, false])
    expect(s.wrong.flat().filter(Boolean).length).toBe(2)
    expect(s.elapsedMs).toBe(HINT_MS.check)
    expect(s.hints).toBe(1)
  })

  it('check with nothing to mark is ignored', () => {
    const s = run(fresh(), tap(3, 0), ...typed('IJ'))
    expect(play(s, { type: 'check' })).toBe(s)
    const marked = run(s, key('Q'), { type: 'check' })
    expect(play(marked, { type: 'check' })).toBe(marked) // already marked
  })
})

describe('Review Focus 5: squares shared by two answers', () => {
  it('a revealed shared square stays locked typing in either direction', () => {
    // K (r3c2) is in 8 IJKLM across and 5 FK down
    let s = run(fresh(), tap(3, 2), { type: 'hintLetter' })
    expect(s.revealed[3][2]).toBe(true)
    s = run(s, tap(3, 1), tap(3, 2), key('X')) // across, typing on K
    expect(s.activeAnswerId).toBe(8)
    expect(s.entries[3][2]).toBe('K')
    s = run(s, tap(2, 2), tap(2, 2)) // F, down
    expect(s.activeAnswerId).toBe(5)
    s = run(s, key('F'), key('X')) // F, then on to K and typing on it
    expect(cur(s)).toEqual([3, 2])
    expect(s.entries[3][2]).toBe('K')
    s = play(s, BS) // down: K revealed, step back to F and clear it
    expect(s.entries[3][2]).toBe('K')
    expect(s.entries[2][2]).toBe('')
    expect(s.revealed[3][2]).toBe(true)
  })

  it('a wrong mark clears when the square is typed over from the other direction', () => {
    // E (r1c1) is in 3 DE across and 1 AE down
    let s = run(fresh(), tap(1, 0), ...typed('DQ'), { type: 'check' })
    expect(s.wrong[1][1]).toBe(true)
    s = run(s, tap(0, 1), key('A'), key('E')) // down answer AE
    expect(s.dir).toBe('down')
    expect(s.wrong[1][1]).toBe(false)
    expect(s.entries[1][1]).toBe('E')
  })
})

describe('tick, done and notQuite', () => {
  it('Review Focus 4: tick before the first letter adds nothing', () => {
    let s = play(fresh(), { type: 'tick', ms: 1000 })
    expect(s.elapsedMs).toBe(0)
    s = run(s, tap(3, 0), { type: 'tick', ms: 1000 })
    expect(s.elapsedMs).toBe(0)
    s = run(s, key('I'), { type: 'tick', ms: 1000 })
    expect(s.elapsedMs).toBe(1000)
  })

  it('finishing via the last letter sets done and stops the timer', () => {
    let s = fillAllBut(fresh(), 3, 4)
    expect(s.done).toBe(false)
    s = run(s, tap(3, 4), { type: 'tick', ms: 500 })
    const before = s.elapsedMs
    s = play(s, key('M'))
    expect(s.done).toBe(true)
    expect(s.notQuite).toBe(false)
    s = play(s, { type: 'tick', ms: 5000 })
    expect(s.elapsedMs).toBe(before)
  })

  it('filling everything with one wrong letter sets notQuite and keeps the timer running', () => {
    let s = fillAll(fresh(), [2, 3])
    expect(s.done).toBe(false)
    expect(s.notQuite).toBe(true)
    const before = s.elapsedMs
    s = play(s, { type: 'tick', ms: 1000 })
    expect(s.elapsedMs).toBe(before + 1000)
    // fixing it finishes
    s = run(s, tap(2, 3), key('G'))
    expect(s.done).toBe(true)
    expect(s.notQuite).toBe(false)
  })

  it('notQuite clears when a square is emptied', () => {
    let s = fillAll(fresh(), [2, 3])
    s = run(s, tap(2, 3), BS)
    expect(s.notQuite).toBe(false)
  })

  it('finishing by a hint sets done', () => {
    let s = fillAllBut(fresh(), 0, 4)
    s = run(s, tap(0, 4), { type: 'hintLetter' })
    expect(s.done).toBe(true)
  })

  it('hints and other actions after done are ignored', () => {
    const s = fillAll(fresh())
    expect(play(s, { type: 'hintWord' })).toBe(s)
    expect(play(s, { type: 'check' })).toBe(s)
    expect(play(s, BS)).toBe(s)
  })
})

describe('purity', () => {
  it('never changes the puzzle or the previous state', () => {
    const s0 = play(fresh(), tap(3, 0))
    const snap = structuredClone(s0)
    run(s0, key('Q'), { type: 'check' }, BS, { type: 'hintWord' }, { type: 'move', dr: 1, dc: 0 })
    expect(s0).toEqual(snap)
  })

  it('a run of actions on a FIXED puzzle leaves FIXED unchanged', () => {
    const snap = structuredClone(FIXED)
    const p = FIXED.small[0]
    let s = newPlay(p)
    s = run(s, tap(1, 1), ...typed('HOTDOX'), { type: 'check' }, BS, { type: 'hintLetter' }, { type: 'hintWord' })
    s = run(s, tap(5, 0), ...typed('DRESS'), { type: 'move', dr: 1, dc: 0 }, { type: 'switchDir' }, { type: 'tick', ms: 100 })
    s = run(s, tap(0, 3), tap(0, 3), key('Q'), BS)
    s = fillAll(s)
    expect(s.done).toBe(true)
    expect(FIXED).toEqual(snap)
  })
})
