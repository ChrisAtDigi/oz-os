import { CONFIG } from '../config'
import type { GameEvent, GameState, UpgradeKind } from './types'

export function grant(state: GameState, upgrade: UpgradeKind, events: GameEvent[]): void {
  const p = state.player
  if (upgrade === 'rapid') p.fireLevel = Math.min(CONFIG.rapidFireMax, p.fireLevel + 1)
  else if (upgrade === 'double') p.dartCount = Math.min(CONFIG.dartCountMax, p.dartCount + 1)
  else if (upgrade === 'buddy') p.buddyTime = CONFIG.buddyTime
  else p.hearts = Math.min(CONFIG.hearts, p.hearts + 1)
  events.push({ type: 'upgradeGained', upgrade })
}
