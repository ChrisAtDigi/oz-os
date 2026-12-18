import { useEffect, useRef, useState } from 'react'

/**
 * A task that appears, is timed until the user completes it, then comes back
 * after a pause. Used by the UX-law cards to show the cost of a design in
 * seconds rather than by assertion.
 */
export function useTimedTask(restMs: number) {
  const [shown, setShown] = useState(true)
  const [lastMs, setLastMs] = useState<number | null>(null)
  const startedAt = useRef(performance.now())
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  function complete() {
    if (!shown) return
    setLastMs(performance.now() - startedAt.current)
    setShown(false)
    timer.current = window.setTimeout(() => {
      startedAt.current = performance.now()
      setShown(true)
    }, restMs)
  }

  return { shown, lastMs, complete }
}

export function formatSeconds(ms: number | null): string {
  return ms === null ? '—' : `${(ms / 1000).toFixed(2)} s`
}
