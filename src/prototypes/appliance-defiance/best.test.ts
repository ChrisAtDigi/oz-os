import { describe, expect, it } from 'vitest'
import { BEST_KEY, loadBest, saveBest } from './best'

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => (key in data ? data[key] : null),
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

const broken = {
  getItem: (): string | null => {
    throw new Error('blocked')
  },
  setItem: (): void => {
    throw new Error('blocked')
  },
}

describe('best score', () => {
  it('starts at 0 when nothing is saved', () => {
    expect(loadBest(memory())).toBe(0)
  })

  it('reads 0 for junk values', () => {
    for (const junk of ['', 'abc', '-5', 'NaN', 'Infinity']) {
      expect(loadBest(memory({ [BEST_KEY]: junk }))).toBe(0)
    }
  })

  it('saves only when higher', () => {
    const s = memory()
    expect(saveBest(120, s)).toBe(120)
    expect(s.data[BEST_KEY]).toBe('120')
    expect(saveBest(80, s)).toBe(120)
    expect(s.data[BEST_KEY]).toBe('120')
    expect(saveBest(300, s)).toBe(300)
    expect(loadBest(s)).toBe(300)
  })

  it('swallows a storage that throws', () => {
    expect(loadBest(broken)).toBe(0)
    expect(saveBest(50, broken)).toBe(50)
  })
})
