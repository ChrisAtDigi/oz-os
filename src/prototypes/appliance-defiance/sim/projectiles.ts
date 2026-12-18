import { CONFIG } from '../config'
import { hurt } from './damage'
import type { GameEvent, GameState, Player, Projectile, ProjectileKind } from './types'

/** How each kind flies: popcorn high (duck under it), ice low (jump it), spray fills the lane (leave it). */
export const PROJECTILE_HEIGHT: Record<ProjectileKind, 'high' | 'low' | 'lane'> = {
  popcorn: 'high',
  ice: 'low',
  spray: 'lane',
}

/** Whether Sarge's jump or duck takes him out of a shot's way. */
function avoids(p: Player, projectile: Projectile): boolean {
  const height = PROJECTILE_HEIGHT[projectile.kind]
  return (height === 'high' && p.move === 'duck') || (height === 'low' && p.move === 'jump')
}

/** Metres a second a projectile travels down its lane. The spray does not travel: it fills the lane. */
function projectileSpeed(projectile: Projectile): number {
  return projectile.kind === 'spray' ? 0 : CONFIG.projectiles[projectile.kind].speed
}

/**
 * Projectiles travel straight down their lane. One that reaches Sarge's line
 * hurts him if he is in its lane, unless he is ducking under it or jumping
 * over it, and is gone either way. Darts pass through them.
 */
export function moveProjectiles(state: GameState, events: GameEvent[]): void {
  const kept: Projectile[] = []
  for (const shot of state.projectiles) {
    shot.age += CONFIG.step
    if (shot.kind === 'spray') {
      // The blender's spray fills its lane from the blender to the line for its whole life:
      // Sarge is hurt if he is in that lane at any moment of it, whatever he is doing.
      if (shot.age > CONFIG.projectiles.spray.life) continue
      if (shot.lane === state.player.lane) hurt(state, CONFIG.health.projectile, 'projectile', events)
      kept.push(shot)
      continue
    }
    shot.z -= projectileSpeed(shot) * CONFIG.step
    if (shot.z > 0) {
      kept.push(shot)
      continue
    }
    if (shot.lane === state.player.lane && !avoids(state.player, shot)) hurt(state, CONFIG.health.projectile, 'projectile', events)
  }
  state.projectiles = kept
}
