import { CONFIG } from '../config'
import type { GameEvent, GameState } from './types'

/** Sarge takes a hit: one heart, then a safe period. Does nothing while safe or once the game is over. */
export function loseHeart(state: GameState, events: GameEvent[]): void {
  const p = state.player
  if (p.safe > 0 || state.over) return
  p.hearts -= 1
  p.safe = CONFIG.safeTime
  events.push({ type: 'heartLost', hearts: p.hearts })
  if (p.hearts <= 0) {
    state.over = true
    events.push({ type: 'gameOver' })
  }
}
