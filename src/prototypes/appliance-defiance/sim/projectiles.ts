import { CONFIG } from '../config'
import { hurt } from './damage'
import type { GameEvent, GameState, Projectile } from './types'

/** Metres a second a projectile travels down its lane. The spray does not travel: it fills the lane. */
function projectileSpeed(projectile: Projectile): number {
  return projectile.kind === 'spray' ? 0 : CONFIG.projectiles[projectile.kind].speed
}

/**
 * Projectiles travel straight down their lane. One that reaches Sarge's line
 * hurts him if he is in its lane and is gone either way. Darts pass through them.
 */
export function moveProjectiles(state: GameState, events: GameEvent[]): void {
  const kept: Projectile[] = []
  for (const shot of state.projectiles) {
    shot.age += CONFIG.step
    if (shot.kind === 'spray') {
      // The blender's spray arrives with the blender (a later stage); until then it simply fades.
      if (shot.age < CONFIG.projectiles.spray.life) kept.push(shot)
      continue
    }
    shot.z -= projectileSpeed(shot) * CONFIG.step
    if (shot.z > 0) {
      kept.push(shot)
      continue
    }
    if (shot.lane === state.player.lane) hurt(state, CONFIG.health.projectile, 'projectile', events)
  }
  state.projectiles = kept
}
