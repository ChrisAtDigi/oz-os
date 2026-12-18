import { useLayoutEffect, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { useMotionStore } from './motionStore'
import { SLOW_MOTION_FACTOR, tokensToCssVars } from './tokens'
import { useReducedMotion } from './useMotion'

/**
 * Keeps the CSS custom properties on :root in step with the token store, and
 * tells both CSS (via data-reduced-motion) and Framer Motion when motion
 * should be reduced.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const tokens = useMotionStore((s) => s.tokens)
  const slowMotion = useMotionStore((s) => s.slowMotion)
  const reduced = useReducedMotion()

  useLayoutEffect(() => {
    const root = document.documentElement
    const vars = tokensToCssVars(tokens, slowMotion ? SLOW_MOTION_FACTOR : 1)
    for (const [name, value] of Object.entries(vars)) {
      root.style.setProperty(name, value)
    }
  }, [tokens, slowMotion])

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', String(reduced))
  }, [reduced])

  // With reducedMotion="always" Framer Motion skips transform and layout
  // animation and keeps opacity, which is exactly the fallback rule.
  return <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>{children}</MotionConfig>
}
