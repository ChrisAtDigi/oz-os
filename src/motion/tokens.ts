/**
 * Motion tokens: the single source of truth for timing in OZ.
 *
 * Defaults come from UI-motion-prototypes-spec.md ("Suggested motion tokens").
 * The same values are exposed as CSS custom properties (for CSS transitions)
 * and as Framer Motion transition objects (for components). Nothing outside
 * this folder should contain a literal duration or easing curve.
 */

export type Bezier = [number, number, number, number]

export interface MotionTokens {
  /** ms */
  durFast: number
  /** ms */
  durBase: number
  /** ms */
  durSlow: number
  /** ms between cascading items */
  stagger: number
  /** start scale for popovers and windows */
  popScale: number
  /** exits take this fraction of the entrance time */
  exitFactor: number
  easeOut: Bezier
  easeInOut: Bezier
}

export const defaultTokens: MotionTokens = {
  durFast: 150,
  durBase: 220,
  durSlow: 350,
  stagger: 50,
  popScale: 0.95,
  exitFactor: 0.7,
  easeOut: [0.22, 1, 0.36, 1],
  easeInOut: [0.65, 0, 0.35, 1],
}

export type NumericTokenKey = 'durFast' | 'durBase' | 'durSlow' | 'stagger' | 'popScale' | 'exitFactor'
export type CurveTokenKey = 'easeOut' | 'easeInOut'

export interface TokenMeta {
  key: NumericTokenKey
  label: string
  cssVar: string
  min: number
  max: number
  step: number
  unit: 'ms' | '×' | ''
  /** true when the value is a length of time and so stretches in slow motion */
  isTime: boolean
}

export const tokenMeta: TokenMeta[] = [
  { key: 'durFast', label: 'Fast', cssVar: '--dur-fast', min: 50, max: 600, step: 10, unit: 'ms', isTime: true },
  { key: 'durBase', label: 'Base', cssVar: '--dur-base', min: 50, max: 1000, step: 10, unit: 'ms', isTime: true },
  { key: 'durSlow', label: 'Slow', cssVar: '--dur-slow', min: 100, max: 1500, step: 10, unit: 'ms', isTime: true },
  { key: 'stagger', label: 'Stagger', cssVar: '--stagger', min: 0, max: 200, step: 5, unit: 'ms', isTime: true },
  { key: 'popScale', label: 'Pop scale', cssVar: '--pop-scale', min: 0, max: 1, step: 0.01, unit: '', isTime: false },
  { key: 'exitFactor', label: 'Exit factor', cssVar: '--exit-factor', min: 0.3, max: 1.5, step: 0.05, unit: '×', isTime: false },
]

export const curveMeta: { key: CurveTokenKey; label: string; cssVar: string }[] = [
  { key: 'easeOut', label: 'Ease out', cssVar: '--ease-out' },
  { key: 'easeInOut', label: 'Ease in-out', cssVar: '--ease-in-out' },
]

/** How much longer everything takes when slow motion is on. */
export const SLOW_MOTION_FACTOR = 5

export interface SpringPreset {
  stiffness: number
  damping: number
}

/** Spring presets. Not in the spec; chosen for OZ. */
export const springPresets = {
  /** quick, no overshoot: everyday UI */
  snappy: { stiffness: 420, damping: 34 },
  /** soft settle: things returning to rest */
  gentle: { stiffness: 180, damping: 22 },
  /** visible overshoot: playful, used sparingly */
  bouncy: { stiffness: 400, damping: 14 },
} satisfies Record<string, SpringPreset>

export type SpringName = keyof typeof springPresets

export function bezierCss(curve: Bezier): string {
  return `cubic-bezier(${curve.join(', ')})`
}

export function clampToken(key: NumericTokenKey, value: number): number {
  const meta = tokenMeta.find((m) => m.key === key)
  if (!meta || !Number.isFinite(value)) return defaultTokens[key]
  return Math.min(meta.max, Math.max(meta.min, value))
}

/** Stretch a spring in time by `timeScale` without changing how it overshoots. */
export function scaleSpring(spring: SpringPreset, timeScale: number): SpringPreset {
  return {
    stiffness: spring.stiffness / (timeScale * timeScale),
    damping: spring.damping / timeScale,
  }
}

export function tokensToCssVars(tokens: MotionTokens, timeScale: number): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const meta of tokenMeta) {
    const value = tokens[meta.key]
    vars[meta.cssVar] = meta.isTime ? `${value * timeScale}ms` : String(value)
  }
  for (const meta of curveMeta) {
    vars[meta.cssVar] = bezierCss(tokens[meta.key])
  }
  return vars
}

export interface TweenTransition {
  duration: number
  ease: Bezier
}

export interface SpringTransition extends SpringPreset {
  type: 'spring'
}

export interface Transitions {
  /** ease-out, fast */
  fast: TweenTransition
  /** ease-out, base: the default for things appearing */
  base: TweenTransition
  /** ease-out, slow */
  slow: TweenTransition
  /** ease-in-out, base: for things moving from one on-screen place to another */
  move: TweenTransition
  /** ease-out, base × exit factor: for things leaving */
  exit: TweenTransition
  spring: Record<SpringName, SpringTransition>
  /** stagger between items, in seconds */
  stagger: number
  /** convert any millisecond value to seconds, honouring slow motion */
  seconds: (ms: number) => number
}

export function makeTransitions(tokens: MotionTokens, timeScale: number): Transitions {
  const seconds = (ms: number) => (ms * timeScale) / 1000
  const spring = (name: SpringName): SpringTransition => ({
    type: 'spring',
    ...scaleSpring(springPresets[name], timeScale),
  })
  return {
    fast: { duration: seconds(tokens.durFast), ease: tokens.easeOut },
    base: { duration: seconds(tokens.durBase), ease: tokens.easeOut },
    slow: { duration: seconds(tokens.durSlow), ease: tokens.easeOut },
    move: { duration: seconds(tokens.durBase), ease: tokens.easeInOut },
    exit: { duration: seconds(tokens.durBase * tokens.exitFactor), ease: tokens.easeOut },
    spring: { snappy: spring('snappy'), gentle: spring('gentle'), bouncy: spring('bouncy') },
    stagger: seconds(tokens.stagger),
    seconds,
  }
}
