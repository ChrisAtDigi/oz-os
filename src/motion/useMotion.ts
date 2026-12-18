import { useMemo, useSyncExternalStore } from 'react'
import { useMotionStore } from './motionStore'
import { SLOW_MOTION_FACTOR, makeTransitions, type MotionTokens, type Transitions } from './tokens'

const QUERY = '(prefers-reduced-motion: reduce)'

function subscribeSystem(onChange: () => void) {
  const mq = window.matchMedia(QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

function readSystem() {
  return window.matchMedia(QUERY).matches
}

/** True when the operating system asks for reduced motion. */
export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(subscribeSystem, readSystem, () => false)
}

/**
 * True when motion should be reduced: the system asks for it, or it has been
 * forced on from the tuning panel.
 *
 * The rule for anything that reads this: replace movement and scaling with an
 * opacity-only change or an instant state change. Canvas and WebGL effects
 * draw one still frame.
 */
export function useReducedMotion(): boolean {
  const system = useSystemReducedMotion()
  const forced = useMotionStore((s) => s.forceReducedMotion)
  return system || forced
}

export interface Motion {
  tokens: MotionTokens
  /** Ready-made Framer Motion transitions built from the live tokens. */
  t: Transitions
  reduced: boolean
  /** 1 normally; larger when slow motion is on. */
  timeScale: number
}

/** Live motion values. Components re-render when a token is tuned. */
export function useMotion(): Motion {
  const tokens = useMotionStore((s) => s.tokens)
  const slowMotion = useMotionStore((s) => s.slowMotion)
  const reduced = useReducedMotion()
  const timeScale = slowMotion ? SLOW_MOTION_FACTOR : 1
  const t = useMemo(() => makeTransitions(tokens, timeScale), [tokens, timeScale])
  return { tokens, t, reduced, timeScale }
}
