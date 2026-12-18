import { CONFIG } from '../config'
import { loseNewest } from './upgrades'
import type { DamageSource, GameEvent, GameState } from './types'

/**
 * Sarge takes a hit. Nothing happens while he is safe or once the run is over.
 * A shield takes the whole hit and is used up; otherwise he loses `amount`
 * health and his newest upgrade. Either way he is then safe for a while, so
 * several sources landing together cost one hit.
 */
export function hurt(state: GameState, amount: number, source: DamageSource, events: GameEvent[]): void {
  const p = state.player
  if (p.safe > 0 || state.over) return
  p.safe = CONFIG.safeTime
  const shield = p.upgrades.lastIndexOf('shield')
  if (shield >= 0) {
    p.upgrades.splice(shield, 1)
    events.push({ type: 'shieldPopped' })
    return
  }
  p.health = Math.max(0, p.health - amount)
  const lost = loseNewest(p)
  events.push({ type: 'damaged', amount, source, health: p.health, lost })
  if (lost) events.push({ type: 'upgradeLost', upgrade: lost })
  if (p.health <= 0) {
    state.over = true
    events.push({ type: 'gameOver' })
  }
}
