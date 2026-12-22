import { useEffect, useRef } from 'react'
import { useWindowFrame } from './WindowContext'

/**
 * Call `onPause` each time the shell asks this window's prototype to pause
 * (the tablet nav bar's Pause button). Never fires on mount. Games pass their
 * existing pause path; the game then shows its own pause screen.
 */
export function usePauseRequest(onPause: () => void): void {
  const { pauseSignal } = useWindowFrame()
  const seen = useRef(pauseSignal)
  const latest = useRef(onPause)
  latest.current = onPause

  useEffect(() => {
    if (pauseSignal === seen.current) return
    seen.current = pauseSignal
    latest.current()
  }, [pauseSignal])
}
