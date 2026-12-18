import { CONFIG } from '../config'
import type { ModeConfig } from './types'

export type Orientation = 'portrait' | 'landscape'

/** Keep a speed level within what the title screen offers. */
export function clampLevel(level: number): number {
  const { min, max } = CONFIG.classic.levels
  return Math.min(max, Math.max(min, Math.round(level) || min))
}

/**
 * Classic: a walled board with no walls inside, a 4-long snake in the middle
 * moving right, and a bonus critter after every few dots. A higher speed
 * level ticks faster and scores more.
 */
export function classicConfig(level: number, orientation: Orientation): ModeConfig {
  const c = CONFIG.classic
  const lv = clampLevel(level)
  const { width, height } = c[orientation]
  return {
    width,
    height,
    walls: [],
    wallsDeadly: true,
    startLength: c.startLength,
    startDir: 'right',
    // The head just right of the middle, so the body sits centred.
    start: { x: Math.floor(width / 2) + Math.floor(c.startLength / 2) - 1, y: Math.floor(height / 2) },
    tick: c.tick(lv),
    pointsPerDot: c.pointsPerDot(lv),
    bonus: { every: c.bonus.every, life: c.bonus.life, points: c.bonus.points(lv) },
  }
}
