import { CONFIG } from '../config'
import { hurt } from './damage'
import { random } from './stages'
import type { GameEvent, GameState, Hole } from './types'

/** Whether `hole` covers the stretch of road from `z` to `z + length` in its lane. */
function overlaps(hole: Hole, z: number, length: number): boolean {
  return hole.z < z + length && z < hole.z + hole.length
}

/**
 * Holes scroll with the road. A grounded Sarge in a hole's lane falls in once
 * the hole is under his feet past its lip; each hole gets one chance, safe or not.
 */
export function moveHoles(state: GameState, events: GameEvent[]): void {
  const p = state.player
  const kept: Hole[] = []
  for (const hole of state.holes) {
    hole.z -= CONFIG.scrollSpeed * CONFIG.step
    const under = hole.z + CONFIG.holes.lip <= 0 && hole.z + hole.length - CONFIG.holes.lip > 0
    if (under && !hole.sprung && hole.lane === p.lane && p.move !== 'jump') {
      hole.sprung = true
      // A fall he is safe from is no fall at all: he skips over it.
      if (p.safe <= 0 && !state.over) events.push({ type: 'fellIn', lane: hole.lane })
      hurt(state, CONFIG.health.hole, 'hole', events)
    }
    if (hole.z + hole.length > 0) kept.push(hole)
  }
  state.holes = kept
}

/** Seconds until the next hole: a seeded span within `holes.every`. */
function nextGap(state: GameState): number {
  const [least, most] = CONFIG.holes.every
  return least + random(state) * (most - least)
}

/**
 * A new hole at the far end, in a lane where it overlaps no other hole and does
 * not close the last open lane. Holes all scroll at one speed, so a layout that
 * leaves a lane open at the far end leaves it open all the way down.
 */
export function spawnHole(state: GameState): void {
  if (state.stage === 1 && state.stageTime < CONFIG.stageLength * CONFIG.holes.stage1From) return
  state.holeTimer -= CONFIG.step
  if (state.holeTimer > 0) return
  state.holeTimer += nextGap(state)
  const z = CONFIG.roadLength
  const length = CONFIG.holes.length
  const lanes: number[] = []
  for (let lane = 0; lane < CONFIG.lanes; lane++) {
    if (state.holes.some((h) => h.lane === lane && overlaps(h, z, length))) continue
    const others = new Set(state.holes.filter((h) => h.lane !== lane && overlaps(h, z, length)).map((h) => h.lane))
    if (others.size + 1 >= CONFIG.lanes) continue
    lanes.push(lane)
  }
  if (lanes.length === 0) return
  const lane = lanes[Math.floor(random(state) * lanes.length)]
  state.holes.push({ id: state.nextId++, lane, z, length, sprung: false })
}
