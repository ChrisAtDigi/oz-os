import { CONFIG } from '../config'
import type { Player } from '../sim/types'

/** World x of a lane's centre. The middle lane is 0. */
export function laneX(lane: number): number {
  return (lane - (CONFIG.lanes - 1) / 2) * CONFIG.laneWidth
}

/** Where Sarge is drawn: eased between the lane he left and the one he is in. */
export function playerX(player: Player): number {
  const eased = 1 - (1 - player.slide) * (1 - player.slide)
  return laneX(player.fromLane) + (laneX(player.lane) - laneX(player.fromLane)) * eased
}
