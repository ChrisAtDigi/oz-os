import { CONFIG } from '../config'
import { loseHeart } from './damage'
import type { GameEvent, GameState } from './types'

export function moveEnemies(state: GameState, events: GameEvent[]): void {
  const kept = []
  for (const enemy of state.enemies) {
    enemy.z -= CONFIG[enemy.kind].speed * CONFIG.step
    enemy.flash = Math.max(0, enemy.flash - CONFIG.step / CONFIG.flashTime)
    if (enemy.z > 0) {
      kept.push(enemy)
      continue
    }
    // Reached Sarge's line. It is gone either way; it only hurts outside the safe period.
    loseHeart(state, events)
  }
  state.enemies = kept
}
