import { beforeEach, describe, expect, it } from 'vitest'
import { bestKey, DEEPEST_KEY, forgetSessionBests, loadBest, loadDeepest, saveBest, saveDeepest } from './best'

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

describe('best scores', () => {
  beforeEach(() => forgetSessionBests())

  it('keys live under oz.snakesnake', () => {
    expect(bestKey('classic', 3)).toMatch(/^oz\.snakesnake\./)
    expect(bestKey('classic', 3)).not.toBe(bestKey('classic', 4))
  })

  it('keeps the best per level separately', () => {
    const s = memory()
    expect(loadBest('classic', 1, s)).toBe(0)
    expect(saveBest('classic', 1, 40, s)).toBe(40)
    expect(saveBest('classic', 2, 25, s)).toBe(25)
    expect(loadBest('classic', 1, s)).toBe(40)
    expect(loadBest('classic', 2, s)).toBe(25)
    expect(loadBest('classic', 3, s)).toBe(0)
  })

  it('a lower score does not replace the best', () => {
    const s = memory()
    saveBest('classic', 5, 90, s)
    expect(saveBest('classic', 5, 60, s)).toBe(90)
    expect(s.data[bestKey('classic', 5)]).toBe('90')
  })

  it('reads junk as 0', () => {
    for (const junk of ['', 'abc', '-5', 'NaN', '1e400']) {
      expect(loadBest('classic', 1, memory({ [bestKey('classic', 1)]: junk }))).toBe(0)
    }
  })

  it('with storage throwing, load returns 0 and save still returns the best this session', () => {
    expect(loadBest('classic', 1, broken)).toBe(0)
    expect(() => saveBest('classic', 1, 30, broken)).not.toThrow()
    expect(saveBest('classic', 1, 30, broken)).toBe(30)
    expect(saveBest('classic', 1, 12, broken)).toBe(30)
    expect(saveBest('classic', 1, 55, broken)).toBe(55)
    // Another level is its own.
    expect(saveBest('classic', 2, 5, broken)).toBe(5)
  })

  it('keeps one Wild best, at oz.snakesnake.best.wild, apart from Classic', () => {
    const s = memory()
    expect(bestKey('wild', 1)).toBe('oz.snakesnake.best.wild')
    expect(bestKey('wild', 7)).toBe('oz.snakesnake.best.wild')
    expect(saveBest('wild', 1, 120, s)).toBe(120)
    expect(s.data['oz.snakesnake.best.wild']).toBe('120')
    expect(loadBest('classic', 1, s)).toBe(0)
    expect(saveBest('wild', 1, 80, s)).toBe(120)
  })

  it('keeps the deepest cave at oz.snakesnake.deepest, only ever deeper', () => {
    const s = memory()
    expect(DEEPEST_KEY).toBe('oz.snakesnake.deepest')
    expect(loadDeepest(s)).toBe(0)
    expect(saveDeepest(3, s)).toBe(3)
    expect(saveDeepest(2, s)).toBe(3)
    expect(s.data[DEEPEST_KEY]).toBe('3')
    expect(saveDeepest(5, s)).toBe(5)
    expect(loadDeepest(s)).toBe(5)
  })

  it('with storage throwing, the deepest cave is still kept this session', () => {
    expect(loadDeepest(broken)).toBe(0)
    expect(saveDeepest(4, broken)).toBe(4)
    expect(loadDeepest(broken)).toBe(4)
  })
})
