import { describe, expect, it } from 'vitest'
import { hashAnswers, type InProgress } from './core/saves'
import { legalFixture } from './core/testPuzzles'
import {
  clampScale,
  fitClue,
  formatTime,
  isTap,
  localDay,
  planResume,
  restorePlay,
  resultLine,
  revealScroll,
  saveOf,
  saveParts,
  shownStreak,
  tickMs,
} from './shell'
import { newPlay, play } from './core/play'

describe('formatTime', () => {
  it('shows m:ss', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(9_999)).toBe('0:09')
    expect(formatTime(192_000)).toBe('3:12')
    expect(formatTime(3_725_000)).toBe('62:05')
  })
  it('treats junk as zero', () => {
    expect(formatTime(-5)).toBe('0:00')
    expect(formatTime(Number.NaN)).toBe('0:00')
  })
})

describe('resultLine', () => {
  it('counts hints in words', () => {
    expect(resultLine('S-ZEBRA-4821', 192_000, 1)).toBe('S-ZEBRA-4821 · 3:12 · 1 hint')
    expect(resultLine('S-ZEBRA-4821', 192_000, 2)).toBe('S-ZEBRA-4821 · 3:12 · 2 hints')
    expect(resultLine('S-ZEBRA-4821', 192_000, 0)).toBe('S-ZEBRA-4821 · 3:12 · no hints')
  })
})

describe('localDay', () => {
  it('uses the local calendar, not UTC', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(localDay(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31')
  })
})

describe('shownStreak', () => {
  const now = new Date(2026, 2, 1, 9, 0) // 1 March 2026
  it('keeps a streak solved today or yesterday', () => {
    expect(shownStreak({ count: 4, lastDay: '2026-03-01' }, now)).toBe(4)
    expect(shownStreak({ count: 4, lastDay: '2026-02-28' }, now)).toBe(4)
  })
  it('shows 0 once a day has been missed', () => {
    expect(shownStreak({ count: 4, lastDay: '2026-02-27' }, now)).toBe(0)
    expect(shownStreak({ count: 0, lastDay: null }, now)).toBe(0)
  })
})

describe('tickMs', () => {
  it('passes only finite time, capped at 250 ms', () => {
    expect(tickMs(0.016)).toBe(16)
    expect(tickMs(5)).toBe(250)
    expect(tickMs(Number.POSITIVE_INFINITY)).toBe(0)
    expect(tickMs(Number.NaN)).toBe(0)
    expect(tickMs(-1)).toBe(0)
  })
})

describe('saveOf and restorePlay', () => {
  const puzzle = legalFixture()
  const played = () => {
    let s = newPlay(puzzle)
    s = play(s, { type: 'tapCell', row: 3, col: 0 })
    for (const l of 'IJX') s = play(s, { type: 'type', letter: l })
    s = play(s, { type: 'check' })
    s = play(s, { type: 'tapCell', row: 1, col: 0 })
    s = play(s, { type: 'hintLetter' })
    return play(s, { type: 'tick', ms: 4_000 })
  }

  it('round-trips entries, checks, reveals, time and hints', () => {
    const s = played()
    const save = saveOf(s, 'S-ZEBRA-0001')
    expect(save.code).toBe('S-ZEBRA-0001')
    expect(save.answersHash).toBe(hashAnswers(puzzle))
    expect(save.checked).toEqual(s.wrong)
    const back = restorePlay(puzzle, JSON.parse(JSON.stringify(save)) as InProgress)
    expect(back).not.toBeNull()
    expect(back!.entries).toEqual(s.entries)
    expect(back!.revealed).toEqual(s.revealed)
    expect(back!.wrong).toEqual(s.wrong)
    expect(back!.elapsedMs).toBe(s.elapsedMs)
    expect(back!.hints).toBe(s.hints)
    expect(back!.started).toBe(true)
    expect(back!.done).toBe(false)
  })

  it('is not started when nothing was typed and no time passed', () => {
    const back = restorePlay(puzzle, saveOf(newPlay(puzzle), 'S-ZEBRA-0001'))
    expect(back!.started).toBe(false)
  })

  it('is started when time passed even with an empty grid', () => {
    const save = { ...saveOf(newPlay(puzzle), 'S-ZEBRA-0001'), elapsedMs: 1200 }
    expect(restorePlay(puzzle, save)!.started).toBe(true)
  })

  it('refuses a save for a different puzzle', () => {
    const save = { ...saveOf(played(), 'S-ZEBRA-0001'), answersHash: 'deadbeef' }
    expect(restorePlay(puzzle, save)).toBeNull()
  })

  it('refuses grids of the wrong size', () => {
    const good = saveOf(played(), 'S-ZEBRA-0001')
    expect(restorePlay(puzzle, { ...good, entries: good.entries.slice(1) })).toBeNull()
    expect(restorePlay(puzzle, { ...good, checked: good.checked.map((r) => r.slice(1)) })).toBeNull()
    expect(restorePlay(puzzle, { ...good, revealed: [...good.revealed, good.revealed[0]] })).toBeNull()
  })

  it('refuses entries that are not single letters', () => {
    const good = saveOf(played(), 'S-ZEBRA-0001')
    const entries = good.entries.map((r) => r.slice())
    entries[0][1] = 'ab'
    expect(restorePlay(puzzle, { ...good, entries })).toBeNull()
  })

  it('never shares arrays with the save or the puzzle', () => {
    const save = saveOf(played(), 'S-ZEBRA-0001')
    const back = restorePlay(puzzle, save)!
    expect(back.entries).not.toBe(save.entries)
    expect(back.entries[0]).not.toBe(save.entries[0])
  })
})

describe('fitClue', () => {
  it('uses one large size when the clue fits', () => {
    const fit = fitClue('Cat', 40, 40, 20)
    expect(fit.lines).toEqual(['Cat'])
    expect(fit.size).toBeGreaterThan(10)
    expect(fit.size).toBeLessThanOrEqual(20)
  })
  it('wraps a long clue and shrinks to fit', () => {
    const fit = fitClue('Tall spotted animal', 40, 40, 20)
    expect(fit.lines.length).toBeGreaterThan(1)
    expect(fit.size).toBeGreaterThanOrEqual(7)
    expect(fit.lines.join(' ').replace(/-/g, '')).toContain('Tall')
    expect(fit.lines.some((l) => l.endsWith('…'))).toBe(false)
  })
  it('prefers a smaller size to splitting a short word', () => {
    const fit = fitClue('Leave', 26, 26, 12)
    expect(fit.lines).toEqual(['Leave'])
  })
  it('never goes below 7 px; cuts with … instead', () => {
    const fit = fitClue('A very long clue that cannot fit', 12, 9, 20)
    expect(fit.size).toBe(7)
    expect(fit.lines.length).toBe(1)
    expect(fit.lines[0].endsWith('…')).toBe(true)
  })
})

describe('saveParts', () => {
  const save = (code: string) => ({ ...saveOf(newPlay(legalFixture()), code) })
  it('reads the parts of a save whose code is good', () => {
    expect(saveParts(save('S-ZEBRA-4821'))).toEqual({ size: 'small', sa: false, seed: 4821 })
    expect(saveParts(save('M-PANDA-0007-SA'))).toEqual({ size: 'medium', sa: true, seed: 10_007 })
  })
  it('is null for a code that no longer parses', () => {
    expect(saveParts(save('S-NOTAWORD-4821'))).toBeNull()
    expect(saveParts(save(''))).toBeNull()
  })
})

describe('planResume', () => {
  const puzzle = legalFixture()
  const parts = { size: 'small' as const, sa: false, seed: 4821 }
  const code = 'S-ZEBRA-4821'
  const typed = () => {
    let s = newPlay(puzzle)
    s = play(s, { type: 'tapCell', row: 3, col: 0 })
    return play(s, { type: 'type', letter: 'I' })
  }

  it('offers nothing without a save', () => {
    expect(planResume(null, { parts, game: typed() })).toEqual({ kind: 'none' })
  })

  it('drops a save whose code no longer reads', () => {
    expect(planResume(saveOf(typed(), 'S-NOTAWORD-4821'), { parts: null, game: null })).toEqual({ kind: 'drop' })
  })

  it('checks a save when no game is in memory (the game just opened)', () => {
    const save = saveOf(typed(), code)
    expect(planResume(save, { parts: null, game: null })).toEqual({ kind: 'check', parts, save })
  })

  it('uses the game in memory when it is the saved one (Pause → Back to start)', () => {
    const game = typed()
    const save = saveOf(game, code)
    expect(planResume(save, { parts, game })).toEqual({ kind: 'ready', parts, play: game, code })
  })

  it('checks instead when the game in memory is another puzzle, solved, or a different layout', () => {
    const game = typed()
    const save = saveOf(game, code)
    expect(planResume(save, { parts: { ...parts, seed: 4822 }, game }).kind).toBe('check')
    expect(planResume(save, { parts, game: { ...game, done: true } }).kind).toBe('check')
    expect(planResume({ ...save, answersHash: 'deadbeef' }, { parts, game }).kind).toBe('check')
  })
})

describe('zoom helpers', () => {
  it('clampScale keeps the zoom between 1 and 3', () => {
    expect(clampScale(0.4)).toBe(1)
    expect(clampScale(2.2)).toBe(2.2)
    expect(clampScale(9)).toBe(3)
    expect(clampScale(Number.NaN)).toBe(1)
  })

  it('isTap: under 8 px of movement is a tap', () => {
    expect(isTap(3, 4)).toBe(true)
    expect(isTap(5, 6)).toBe(true)
    expect(isTap(6, 6)).toBe(false)
    expect(isTap(8, 0)).toBe(false)
  })

  it('revealScroll leaves a span already in view alone', () => {
    expect(revealScroll(100, 300, 150, 250)).toBe(100)
  })

  it('revealScroll brings a span in from either side, with a margin', () => {
    expect(revealScroll(100, 300, 40, 80, 10)).toBe(30)
    expect(revealScroll(100, 300, 380, 420, 10)).toBe(130)
  })

  it('revealScroll shows the start of a span longer than the view', () => {
    expect(revealScroll(0, 100, 150, 400)).toBe(150)
    expect(revealScroll(0, 100, 150, 400, 0, [160, 180])).toBe(150)
    // The focus (the cursor's square) must stay in view even then.
    expect(revealScroll(0, 100, 150, 400, 0, [380, 400])).toBe(300)
  })
})
