import { useEffect, useRef, type RefObject } from 'react'

/**
 * Calls handler on a pointer press outside ref. Presses inside any of the
 * ignore refs (such as the button that toggles the element) are left alone,
 * so that button can close it without it reopening straight away.
 */
export function useOnClickOutside<T extends HTMLElement>(
  ref: RefObject<T | null>,
  handler: () => void,
  ignore: ReadonlyArray<RefObject<HTMLElement | null>> = []
) {
  // Always read the latest handler and ignore list without re-subscribing.
  const latest = useRef({ handler, ignore })
  useEffect(() => {
    latest.current = { handler, ignore }
  })

  useEffect(() => {
    function listener(e: MouseEvent) {
      const target = e.target as Node
      if (!ref.current || ref.current.contains(target)) return
      if (latest.current.ignore.some((r) => r.current?.contains(target))) return
      latest.current.handler()
    }
    document.addEventListener('mousedown', listener)
    return () => document.removeEventListener('mousedown', listener)
  }, [ref])
}
