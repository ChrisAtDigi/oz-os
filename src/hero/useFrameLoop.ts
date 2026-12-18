import { useEffect, useRef } from 'react'

/**
 * Run `tick` on every animation frame while `active` is true, and stop
 * completely when it is false (window minimised or closed, hero scrolled away).
 *
 * `tick` receives the seconds since the previous frame (capped, so a paused
 * tab does not produce one huge step) and the seconds the loop has run.
 * The latest `tick` is always used, so it may close over fresh props.
 */
export function useFrameLoop(tick: (dt: number, elapsed: number) => void, active: boolean): void {
  const tickRef = useRef(tick)
  tickRef.current = tick

  useEffect(() => {
    if (!active) return
    let raf = 0
    let last = performance.now()
    let elapsed = 0
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      elapsed += dt
      tickRef.current(dt, elapsed)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [active])
}
