import { describe, expect, it } from 'vitest'
import { CLUE_LINE, CLUE_MAX, GENERAL, wrapClue } from './bank'
import { SA_WORDS } from './bankSa'
import { PICTURES } from './pictureAnswers'

const ALL = [...GENERAL, ...SA_WORDS]

describe('wrapClue', () => {
  it('wraps greedily on word boundaries', () => {
    expect(wrapClue('Excuse for being elsewhere')).toEqual(['Excuse for', 'being', 'elsewhere'])
  })
  it('keeps short clues on one line', () => {
    expect(wrapClue('Sleep')).toEqual(['Sleep'])
  })
  it('splits a word longer than the width with a hyphen', () => {
    const lines = wrapClue('Extraordinarily', 10)
    expect(lines.every((l) => l.length <= 10)).toBe(true)
    expect(lines[0].endsWith('-')).toBe(true)
    expect(lines.join('').replace(/-/g, '')).toBe('Extraordinarily')
  })
})

describe('bank size and shape', () => {
  it('has enough words and 24 pictures', () => {
    expect(GENERAL.length).toBeGreaterThanOrEqual(700)
    expect(SA_WORDS.length).toBeGreaterThanOrEqual(80)
    expect(PICTURES.length).toBe(24)
  })

  it('every word is A-Z, 2-9 letters', () => {
    for (const w of ALL) expect(w.word, w.word).toMatch(/^[A-Z]{2,9}$/)
  })

  it('has few 2-letter words and mostly 3-6 letter words', () => {
    expect(GENERAL.filter((w) => w.word.length === 2).length).toBeLessThanOrEqual(40)
    const mid = GENERAL.filter((w) => w.word.length >= 3 && w.word.length <= 6).length
    expect(mid / GENERAL.length).toBeGreaterThanOrEqual(0.6)
  })

  it('has no duplicate words across the bank, SA set and pictures', () => {
    const all = [...ALL.map((w) => w.word), ...PICTURES.map((p) => p.answer)]
    const dupes = all.filter((w, i) => all.indexOf(w) !== i)
    expect(dupes).toEqual([])
  })

  it('has both levels, at least 450 at level 1', () => {
    expect(GENERAL.filter((w) => w.level === 1).length).toBeGreaterThanOrEqual(450)
    expect(GENERAL.filter((w) => w.level === 2).length).toBeGreaterThan(0)
  })
})

describe('clues', () => {
  it('every word has 1-3 usable clues that fit the clue squares', () => {
    for (const w of ALL) {
      expect(w.clues.length, w.word).toBeGreaterThanOrEqual(1)
      expect(w.clues.length, w.word).toBeLessThanOrEqual(3)
      for (const c of w.clues) {
        expect(c.length, `${w.word}: ${c}`).toBeGreaterThan(0)
        expect(c.length, `${w.word}: ${c}`).toBeLessThanOrEqual(CLUE_MAX)
        expect(wrapClue(c, CLUE_LINE).length, `${w.word}: ${c}`).toBeLessThanOrEqual(3)
      }
    }
  })

  it('SA clues end with (SA), general clues do not', () => {
    for (const w of SA_WORDS) {
      expect(w.sa, w.word).toBe(true)
      for (const c of w.clues) expect(c.endsWith('(SA)'), `${w.word}: ${c}`).toBe(true)
    }
    for (const w of GENERAL) {
      for (const c of w.clues) expect(c.endsWith('(SA)'), `${w.word}: ${c}`).toBe(false)
    }
  })

  it('no two words of the same length share an identical clue', () => {
    const seen = new Map<string, string>()
    const clashes: string[] = []
    for (const w of ALL) {
      for (const c of w.clues) {
        const key = `${w.word.length}:${c.toLowerCase()}`
        const other = seen.get(key)
        if (other && other !== w.word) clashes.push(`${other}/${w.word}: ${c}`)
        else seen.set(key, w.word)
      }
    }
    expect(clashes).toEqual([])
  })

  it('no clue contains its own answer', () => {
    for (const w of ALL) {
      for (const c of w.clues) {
        expect(c.toUpperCase().includes(w.word), `${w.word}: ${c}`).toBe(false)
      }
    }
  })
})

describe('picture answers', () => {
  it('are 3-7 letters with lengths that sum to the answer', () => {
    for (const p of PICTURES) {
      expect(p.answer, p.id).toMatch(/^[A-Z]{3,7}$/)
      expect(p.lengths.reduce((a, b) => a + b, 0), p.id).toBe(p.answer.length)
      expect(p.id, p.id).toMatch(/^[a-z]+(-[a-z]+)*$/)
    }
  })

  it('has unique ids', () => {
    const ids = PICTURES.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
