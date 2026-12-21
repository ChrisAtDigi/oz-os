import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { makePuzzle } from './maker'
import {
  addClean,
  forgetSessionSaves,
  hashAnswers,
  loadBestTime,
  loadClean,
  loadInProgress,
  loadSa,
  loadStreak,
  recordSolve,
  saveBestTime,
  saveInProgress,
  saveSa,
} from './saves'
import type { InProgress } from './saves'

function memory(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k: string) => m.get(k) ?? null,
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => void m.set(k, v),
  }
}
function broken(): Storage {
  const fail = () => {
    throw new Error('blocked')
  }
  return { length: 0, clear: fail, getItem: fail, key: fail, removeItem: fail, setItem: fail }
}

beforeEach(() => forgetSessionSaves())

describe('best time', () => {
  it('keeps the lower time per size', () => {
    const s = memory()
    expect(loadBestTime('small', s)).toBeNull()
    expect(saveBestTime('small', 90_000, s)).toBe(90_000)
    expect(saveBestTime('small', 120_000, s)).toBe(90_000)
    expect(saveBestTime('small', 80_000, s)).toBe(80_000)
    expect(loadBestTime('small', s)).toBe(80_000)
    expect(loadBestTime('medium', s)).toBeNull()
    expect(s.getItem('oz.arrow-word.best.small')).toBe('80000')
  })
  it('still returns the best when storage throws', () => {
    const s = broken()
    expect(saveBestTime('medium', 100_000, s)).toBe(100_000)
    expect(saveBestTime('medium', 150_000, s)).toBe(100_000)
    expect(loadBestTime('medium', s)).toBe(100_000)
  })
  it('ignores junk', () => {
    const s = memory()
    s.setItem('oz.arrow-word.best.small', 'abc')
    expect(loadBestTime('small', s)).toBeNull()
  })
})

describe('streak', () => {
  it('counts consecutive days', () => {
    const s = memory()
    expect(loadStreak(s)).toEqual({ count: 0, lastDay: null })
    expect(recordSolve('2026-12-21', s)).toEqual({ count: 1, lastDay: '2026-12-21' })
    expect(recordSolve('2026-12-21', s)).toEqual({ count: 1, lastDay: '2026-12-21' })
    expect(recordSolve('2026-12-22', s)).toEqual({ count: 2, lastDay: '2026-12-22' })
    expect(loadStreak(s)).toEqual({ count: 2, lastDay: '2026-12-22' })
    expect(recordSolve('2026-12-31', s)).toEqual({ count: 1, lastDay: '2026-12-31' })
  })
  it('carries across the new year', () => {
    const s = memory()
    recordSolve('2026-12-31', s)
    expect(recordSolve('2027-01-01', s).count).toBe(2)
  })
  it('handles a leap day', () => {
    const s = memory()
    expect(recordSolve('2028-02-28', s).count).toBe(1)
    expect(recordSolve('2028-02-29', s).count).toBe(2)
    expect(recordSolve('2028-03-01', s).count).toBe(3)
  })
  it('does not treat 29 Feb as a day in a non-leap year gap', () => {
    const s = memory()
    recordSolve('2027-02-28', s)
    expect(recordSolve('2027-03-01', s).count).toBe(2)
  })
  it('leaves the streak alone when the clock goes back or the day is junk', () => {
    const s = memory()
    recordSolve('2026-12-21', s)
    recordSolve('2026-12-22', s)
    expect(recordSolve('2026-12-20', s)).toEqual({ count: 2, lastDay: '2026-12-22' })
    expect(recordSolve('tomorrow', s)).toEqual({ count: 2, lastDay: '2026-12-22' })
    expect(recordSolve('2026-13-01', s)).toEqual({ count: 2, lastDay: '2026-12-22' })
    expect(recordSolve('2026-02-30', s)).toEqual({ count: 2, lastDay: '2026-12-22' })
    expect(loadStreak(s)).toEqual({ count: 2, lastDay: '2026-12-22' })
  })
  it('survives junk and blocked storage', () => {
    const s = memory()
    s.setItem('oz.arrow-word.streak', '{nope')
    expect(loadStreak(s)).toEqual({ count: 0, lastDay: null })
    expect(loadStreak(broken())).toEqual({ count: 0, lastDay: null })
    expect(recordSolve('2026-12-21', broken()).count).toBe(1)
  })
})

describe('clean count and SA switch', () => {
  it('counts clean solves', () => {
    const s = memory()
    expect(loadClean(s)).toBe(0)
    expect(addClean(s)).toBe(1)
    expect(addClean(s)).toBe(2)
    expect(loadClean(s)).toBe(2)
  })
  it('round-trips the SA switch', () => {
    const s = memory()
    expect(loadSa(s)).toBe(false)
    saveSa(true, s)
    expect(loadSa(s)).toBe(true)
    saveSa(false, s)
    expect(loadSa(s)).toBe(false)
    expect(loadSa(broken())).toBe(false)
  })
})

describe('in progress', () => {
  const sample: InProgress = {
    code: 'S-ZEBRA-0042',
    entries: [['A', ''], ['', 'B']],
    elapsedMs: 12_345,
    hints: 2,
    checked: [[true, false], [false, false]],
    revealed: [[false, false], [false, true]],
    answersHash: 'abc123',
  }
  it('round-trips and clears', () => {
    const s = memory()
    expect(loadInProgress(s)).toBeNull()
    saveInProgress(sample, s)
    expect(loadInProgress(s)).toEqual(sample)
    saveInProgress(null, s)
    expect(loadInProgress(s)).toBeNull()
  })
  it('drops junk, wrong shapes and blocked storage', () => {
    const s = memory()
    const put = (v: unknown) => s.setItem('oz.arrow-word.progress', typeof v === 'string' ? v : JSON.stringify(v))
    put('{nope')
    expect(loadInProgress(s)).toBeNull()
    put('null')
    expect(loadInProgress(s)).toBeNull()
    put({ ...sample, hints: 'two' })
    expect(loadInProgress(s)).toBeNull()
    put({ ...sample, answersHash: undefined })
    expect(loadInProgress(s)).toBeNull()
    put({ ...sample, entries: [['A']] }) // different dimensions to checked
    expect(loadInProgress(s)).toBeNull()
    put({ ...sample, checked: [[true, 'no'], [false, false]] })
    expect(loadInProgress(s)).toBeNull()
    put({ ...sample, revealed: [[false, false]] })
    expect(loadInProgress(s)).toBeNull()
    put({ ...sample, entries: 'x' })
    expect(loadInProgress(s)).toBeNull()
    expect(loadInProgress(broken())).toBeNull()
    expect(() => saveInProgress(sample, broken())).not.toThrow()
  })
})

describe('storage the browser refuses to hand out', () => {
  // Safari's "Block All Cookies": merely reading globalThis.localStorage throws.
  let original: PropertyDescriptor | undefined
  beforeEach(() => {
    original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError')
      },
    })
  })
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  })

  it('never throws from any save or load', () => {
    const sample: InProgress = {
      code: 'S-ZEBRA-0042',
      entries: [['A']],
      elapsedMs: 1,
      hints: 0,
      checked: [[false]],
      revealed: [[false]],
      answersHash: 'abc123',
    }
    expect(() => saveInProgress(sample)).not.toThrow()
    expect(() => saveInProgress(null)).not.toThrow()
    expect(loadInProgress()).toBeNull()
    expect(saveBestTime('small', 5_000)).toBe(5_000)
    expect(loadBestTime('small')).toBe(5_000)
    expect(recordSolve('2026-12-21').count).toBe(1)
    expect(loadStreak().count).toBe(1)
    expect(addClean()).toBe(1)
    expect(loadClean()).toBe(1)
    saveSa(true)
    expect(loadSa()).toBe(true)
  })
})

describe('hashAnswers', () => {
  it('is stable and changes when one answer word changes', () => {
    const p = makePuzzle('small', false, 5)
    expect(hashAnswers(p)).toBe(hashAnswers(makePuzzle('small', false, 5)))
    const q = { ...p, answers: p.answers.map((a, i) => (i === 0 ? { ...a, word: a.word.slice(0, -1) + (a.word.endsWith('Z') ? 'Y' : 'Z') } : a)) }
    expect(hashAnswers(q)).not.toBe(hashAnswers(p))
    expect(hashAnswers(p)).toMatch(/^[0-9a-f]{8}$/)
  })
})
