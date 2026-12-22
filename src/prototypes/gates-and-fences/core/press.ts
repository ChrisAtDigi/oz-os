import { gapKey, type Gap } from './board'

export type Press = { state: 'idle' } | { state: 'down'; gap: Gap } | { state: 'cancelled' }

const same = (a: Gap, b: Gap | null): boolean => b !== null && gapKey(a) === gapKey(b)

export function pressDown(gap: Gap | null): Press {
  return gap ? { state: 'down', gap } : { state: 'cancelled' }
}

/** A different gap (or none) cancels; once cancelled it stays cancelled until the next pressDown. */
export function pressMove(p: Press, gap: Gap | null): Press {
  if (p.state !== 'down') return p
  return same(p.gap, gap) ? p : { state: 'cancelled' }
}

/** The gap to build, or null. */
export function pressUp(p: Press, gap: Gap | null): Gap | null {
  return p.state === 'down' && same(p.gap, gap) ? p.gap : null
}
