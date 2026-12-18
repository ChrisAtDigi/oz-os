import { describe, expect, it } from 'vitest'
import {
  buildCardList,
  cardsForSection,
  defaultParams,
  numberSortKey,
  resolveParams,
  type CardManifest,
} from './types'

function card(over: Partial<CardManifest> & { id: string }): CardManifest {
  return {
    entries: [{ number: '2.1', section: 'micro' }],
    title: over.id,
    principle: '',
    before: '',
    after: '',
    Demo: () => null,
    ...over,
  }
}

const withParams = card({
  id: 'toggle',
  params: [
    { key: 'stretch', label: 'Stretch', default: 1.3, min: 1, max: 2, step: 0.05 },
    { key: 'duration', label: 'Duration', default: 200, min: 50, max: 800, step: 10 },
  ],
})

describe('params', () => {
  it('reads defaults from the manifest', () => {
    expect(defaultParams(withParams)).toEqual({ stretch: 1.3, duration: 200 })
    expect(defaultParams(card({ id: 'none' }))).toEqual({})
  })

  it('applies overrides, clamps them, and ignores unknown or bad values', () => {
    expect(resolveParams(withParams, { stretch: 1.6 })).toEqual({ stretch: 1.6, duration: 200 })
    expect(resolveParams(withParams, { stretch: 99, duration: 1 })).toEqual({ stretch: 2, duration: 50 })
    expect(resolveParams(withParams, { gone: 5, duration: Number.NaN })).toEqual({ stretch: 1.3, duration: 200 })
    expect(resolveParams(withParams, undefined)).toEqual({ stretch: 1.3, duration: 200 })
  })
})

describe('ordering', () => {
  it('sorts spec numbers numerically, not as text', () => {
    expect(numberSortKey('2.2')).toBeLessThan(numberSortKey('2.10'))
    expect(numberSortKey('2.16')).toBeLessThan(numberSortKey('3.1'))
  })

  it('lists a card in every section it names, in number order', () => {
    const toggle = card({
      id: 'toggle',
      entries: [
        { number: '2.1', section: 'micro' },
        { number: '3.5', section: 'timing' },
      ],
    })
    const menu = card({ id: 'menu', entries: [{ number: '2.10', section: 'micro' }] })
    const pill = card({ id: 'pill', entries: [{ number: '2.4', section: 'micro' }] })
    const all = [menu, toggle, pill]

    expect(cardsForSection(all, 'micro').map((c) => c.number)).toEqual(['2.1', '2.4', '2.10'])
    expect(cardsForSection(all, 'timing').map((c) => c.card.id)).toEqual(['toggle'])
    expect(cardsForSection(all, 'hero')).toEqual([])
  })
})

describe('buildCardList', () => {
  it('rejects duplicate ids', () => {
    expect(() =>
      buildCardList({ './a/index.tsx': { default: card({ id: 'x' }) }, './b/index.tsx': { default: card({ id: 'x' }) } })
    ).toThrow(/Duplicate card id "x"/)
  })

  it('rejects a module without a manifest', () => {
    expect(() => buildCardList({ './a/index.tsx': {} })).toThrow(/a\/index\.tsx/)
  })
})
