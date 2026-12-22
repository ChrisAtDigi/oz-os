import { beforeEach, describe, expect, it } from 'vitest'
import { useWindowStore } from './windowStore'

const store = () => useWindowStore.getState()
const byId = (id: string) => store().windows.find((w) => w.id === id)!

function open(appId: string, state: 'normal' | 'maximized' = 'normal') {
  return store().openWindow({ appId, title: appId, state })
}

beforeEach(() => useWindowStore.setState({ windows: [], nextZIndex: 10 }))

describe('goBack', () => {
  it('closes the focused window and focuses the one used before it', () => {
    const a = open('a')
    const b = open('b')
    const c = open('c')
    store().focusWindow(a) // order of use: b, c, a
    store().goBack()
    expect(byId(a)).toBeUndefined()
    expect(byId(c).focused).toBe(true)
    expect(byId(b).focused).toBe(false)
  })

  it('leaves minimised windows minimised when nothing else is showing', () => {
    const a = open('a')
    const b = open('b')
    store().setWindowState(a, 'minimized')
    store().goBack()
    expect(byId(b)).toBeUndefined()
    expect(byId(a).state).toBe('minimized')
    expect(byId(a).focused).toBe(false)
  })

  it('does nothing when no window is showing', () => {
    const a = open('a')
    store().setWindowState(a, 'minimized')
    store().goBack()
    expect(byId(a).state).toBe('minimized')
  })
})

describe('goHome', () => {
  it('minimises every window and remembers how each was showing', () => {
    const a = open('a', 'maximized')
    const b = open('b')
    store().goHome()
    expect(store().windows.every((w) => w.state === 'minimized' && !w.focused)).toBe(true)
    expect(byId(a).restoreState).toBe('maximized')
    expect(byId(b).restoreState).toBe('normal')
  })
})

describe('maximizeAll', () => {
  it('maximises normal windows and minimised ones come back maximised', () => {
    const a = open('a')
    const b = open('b')
    store().setWindowState(b, 'minimized')
    store().maximizeAll()
    expect(byId(a).state).toBe('maximized')
    expect(byId(b).state).toBe('minimized')
    store().restoreWindow(b)
    expect(byId(b).state).toBe('maximized')
  })
})

describe('requestPause', () => {
  it('bumps only that window’s pause signal', () => {
    const a = open('a')
    const b = open('b')
    expect(byId(a).pauseSignal).toBe(0)
    store().requestPause(a)
    store().requestPause(a)
    expect(byId(a).pauseSignal).toBe(2)
    expect(byId(b).pauseSignal).toBe(0)
  })
})
