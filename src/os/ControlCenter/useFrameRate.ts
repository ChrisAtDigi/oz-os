import { useEffect, useState } from 'react'

/**
 * The page's measured frame rate, updated twice a second while mounted.
 * Null until the first measurement is in.
 */
export function useFrameRate(): number | null {
  const [fps, setFps] = useState<number | null>(null)

  useEffect(() => {
    let frames = 0
    let start = performance.now()
    let raf = requestAnimationFrame(function tick(now) {
      frames++
      const elapsed = now - start
      if (elapsed >= 500) {
        setFps(Math.round((frames * 1000) / elapsed))
        frames = 0
        start = now
      }
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  return fps
}
