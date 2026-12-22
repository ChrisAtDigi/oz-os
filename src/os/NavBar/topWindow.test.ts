import { describe, expect, it } from 'vitest'
import { pauseTargetOnSwitch } from './topWindow'

type W = { id: string; appId: string; zIndex: number; state: 'normal' | 'minimized' | 'maximized' }
const win = (id: string, zIndex: number, state: W['state'] = 'maximized'): W => ({ id, appId: id, zIndex, state })
const pausable = (appId: string) => appId.startsWith('game')

describe('pauseTargetOnSwitch', () => {
  it('pauses the game on top when the switcher opens', () => {
    expect(pauseTargetOnSwitch([win('settings', 10), win('game-a', 12)], pausable)).toBe('game-a')
  })

  it('leaves windows that are not games alone', () => {
    expect(pauseTargetOnSwitch([win('game-a', 10), win('settings', 12)], pausable)).toBeUndefined()
  })

  it('ignores minimised windows when finding the one on top', () => {
    expect(pauseTargetOnSwitch([win('game-a', 10), win('game-b', 14, 'minimized')], pausable)).toBe('game-a')
  })

  it('has nothing to pause when nothing is showing', () => {
    expect(pauseTargetOnSwitch([], pausable)).toBeUndefined()
  })
})
