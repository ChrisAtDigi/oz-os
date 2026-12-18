import type { Cell, GameState } from './types'

/**
 * Wild's light. Light reaches by straight-line distance across the grid and is
 * not blocked by walls (readable and cheap; revisit after playing). Classic has
 * no darkness, so every cell counts as lit there.
 */

/** Mark every cell within `radius` of `c` as lit. */
function paint(out: Uint8Array, width: number, height: number, c: Cell, radius: number): void {
  const r = Math.floor(radius)
  const r2 = radius * radius
  for (let dy = -r; dy <= r; dy++) {
    const y = c.y + dy
    if (y < 0 || y >= height) continue
    for (let dx = -r; dx <= r; dx++) {
      const x = c.x + dx
      if (x < 0 || x >= width || dx * dx + dy * dy > r2) continue
      out[y * width + x] = 1
    }
  }
}

/** 1 where a cell is lit now: the head's glow, the body's light, the open crack and lit crystals. */
export function litCells(state: GameState): Uint8Array {
  const { width, height, wild: wc } = state.config
  const out = new Uint8Array(width * height)
  const w = state.wild
  if (!w || !wc) return out.fill(1)
  paint(out, width, height, state.snake[0], w.glow)
  for (const c of state.snake) paint(out, width, height, c, wc.bodyLight)
  if (w.crack.open) paint(out, width, height, w.crack.cell, wc.crackLight)
  for (const c of w.crystals) if (c.lit) paint(out, width, height, c.cell, wc.crystalLight)
  return out
}

/** Remember every cell lit now as seen. */
export function markSeen(state: GameState): void {
  const w = state.wild
  if (!w) return
  const lit = litCells(state)
  for (let i = 0; i < lit.length; i++) if (lit[i]) w.seen[i] = 1
}

/** Fade the glow by `dt` seconds of play, stopped or not; never below its floor. */
export function advanceGlow(state: GameState, dt: number): void {
  const w = state.wild
  const wc = state.config.wild
  if (!w || !wc || state.over || !(dt > 0)) return
  w.glow = Math.max(wc.glow.min, 0, w.glow - wc.glow.fade * dt)
}
