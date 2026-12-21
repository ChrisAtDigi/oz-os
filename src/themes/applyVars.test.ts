import { describe, expect, it } from 'vitest'
import { applyVars } from './applyVars'

function fakeElement() {
  const props = new Map<string, string>()
  const el = {
    style: {
      setProperty: (k: string, v: string) => void props.set(k, v),
      removeProperty: (k: string) => void props.delete(k),
    },
  } as unknown as HTMLElement
  return { el, props }
}

describe('applyVars', () => {
  it('sets new variables and removes ones the new set leaves out', () => {
    const { el, props } = fakeElement()
    const first = applyVars(el, { '--a': '1', '--clay': 'x' }, new Set())
    applyVars(el, { '--a': '2' }, first)
    expect(props.get('--a')).toBe('2')
    expect(props.has('--clay')).toBe(false)
  })
})
