import { describe, expect, it } from 'vitest'
import { buildRegistry, matchesQuery, type PrototypeManifest } from './manifest'

function make(over: Partial<PrototypeManifest> & { id: string }): PrototypeManifest {
  return {
    title: over.id,
    icon: '•',
    category: 'Motion',
    description: '',
    load: async () => ({ default: () => null }),
    ...over,
  }
}

describe('buildRegistry', () => {
  it('indexes prototypes by id', () => {
    const r = buildRegistry({ './a/index.ts': { default: make({ id: 'a' }) } })
    expect(r.byId.a.id).toBe('a')
    expect(r.list).toHaveLength(1)
  })

  it('rejects duplicate ids and names both files', () => {
    expect(() =>
      buildRegistry({
        './a/index.ts': { default: make({ id: 'same' }) },
        './b/index.ts': { default: make({ id: 'same' }) },
      })
    ).toThrow(/Duplicate prototype id "same".*b\/index\.ts.*a\/index\.ts/)
  })

  it('rejects a module with no manifest', () => {
    expect(() => buildRegistry({ './a/index.ts': {} })).toThrow(/a\/index\.ts/)
  })

  it('groups non-system prototypes by category, sorted', () => {
    const r = buildRegistry({
      '1': { default: make({ id: 'z', title: 'Zed', category: 'Motion' }) },
      '2': { default: make({ id: 'w', title: 'Weather', category: 'Data' }) },
      '3': { default: make({ id: 'a', title: 'Alpha', category: 'Motion' }) },
      '4': { default: make({ id: 's', title: 'Settings', category: 'System', system: true }) },
    })
    expect(r.groups.map((g) => g.category)).toEqual(['Data', 'Motion'])
    expect(r.groups[1].items.map((i) => i.title)).toEqual(['Alpha', 'Zed'])
    expect(r.byId.s.system).toBe(true)
  })

  it('orders pinned items by dockOrder', () => {
    const r = buildRegistry({
      '1': { default: make({ id: 'settings', pinned: true, dockOrder: 30 }) },
      '2': { default: make({ id: 'launcher', pinned: true, dockOrder: 10 }) },
      '3': { default: make({ id: 'other' }) },
    })
    expect(r.pinned.map((p) => p.id)).toEqual(['launcher', 'settings'])
  })
})

describe('matchesQuery', () => {
  const m = make({ id: 'x', title: 'Weather Center', category: 'Data', description: 'Forecast card' })

  it('matches everything for an empty query', () => {
    expect(matchesQuery(m, '  ')).toBe(true)
  })

  it('searches title, category and description without case', () => {
    expect(matchesQuery(m, 'weather')).toBe(true)
    expect(matchesQuery(m, 'DATA')).toBe(true)
    expect(matchesQuery(m, 'forecast')).toBe(true)
    expect(matchesQuery(m, 'crypto')).toBe(false)
  })
})
