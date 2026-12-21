import { describe, expect, it } from 'vitest'
import { CODE_WORDS, parseCode, toCode } from './codes'
import type { CodeParts } from './codes'

const W = CODE_WORDS[7]

describe('CODE_WORDS', () => {
  it('has 100 unique A-Z words of 4-7 letters', () => {
    expect(CODE_WORDS).toHaveLength(100)
    expect(new Set(CODE_WORDS).size).toBe(100)
    for (const w of CODE_WORDS) expect(w).toMatch(/^[A-Z]{4,7}$/)
  })
  it('has no word ending in SA, so a code without dashes is never ambiguous', () => {
    for (const w of CODE_WORDS) expect(w.endsWith('SA')).toBe(false)
  })
})

describe('toCode', () => {
  it('writes the word and four digits', () => {
    expect(toCode({ size: 'small', sa: false, seed: 42 })).toBe('S-' + CODE_WORDS[0] + '-0042')
    expect(toCode({ size: 'medium', sa: true, seed: 20_005 })).toBe('M-' + CODE_WORDS[2] + '-0005-SA')
  })
  it('round-trips 200 parts', () => {
    for (let i = 0; i < 200; i++) {
      const parts: CodeParts = {
        size: i % 2 ? 'medium' : 'small',
        sa: i % 4 >= 2,
        seed: (i * 104_729 + 17) % 1_000_000,
      }
      const r = parseCode(toCode(parts))
      expect(r).toEqual({ ok: true, parts })
    }
  })
})

describe('parseCode', () => {
  const want: CodeParts = { size: 'small', sa: false, seed: 7 * 10_000 + 4821 }
  it('forgives case, spaces and missing separators', () => {
    for (const t of [` s-${W.toLowerCase()}-4821 `, `S ${W} 4821`, `s${W.toLowerCase()}4821`, `S - ${W} - 4821`, `S${W}-4821`]) {
      expect(parseCode(t)).toEqual({ ok: true, parts: want })
    }
  })
  it('reads the SA flag in any style', () => {
    const sa: CodeParts = { size: 'medium', sa: true, seed: want.seed }
    for (const t of [`M-${W}-4821-sa`, `m ${W.toLowerCase()} 4821 SA`, `M${W}4821SA`, `M${W}4821sa`]) {
      expect(parseCode(t)).toEqual({ ok: true, parts: sa })
    }
  })
  it('gives one-line reasons', () => {
    expect(parseCode(`X-${W}-4821`)).toEqual({ ok: false, reason: 'Start with S or M' })
    expect(parseCode('S-NOTAWORD-4821')).toEqual({ ok: false, reason: "That word isn't one of ours" })
    expect(parseCode(`S-${W}-482`)).toEqual({ ok: false, reason: 'End with four digits' })
    expect(parseCode(`S-${W}-48211`)).toEqual({ ok: false, reason: 'End with four digits' })
    expect(parseCode(`S-${W}`)).toEqual({ ok: false, reason: 'End with four digits' })
    expect(parseCode('')).toEqual({ ok: false, reason: "That doesn't look like a puzzle code" })
    expect(parseCode('   ')).toEqual({ ok: false, reason: "That doesn't look like a puzzle code" })
    expect(parseCode('🦒')).toEqual({ ok: false, reason: "That doesn't look like a puzzle code" })
    expect(parseCode(`S-${W}-4$21`)).toEqual({ ok: false, reason: "That doesn't look like a puzzle code" })
  })
  it('a bad size letter wins over other problems', () => {
    expect(parseCode('Q-NOTAWORD-1')).toEqual({ ok: false, reason: 'Start with S or M' })
  })
})
