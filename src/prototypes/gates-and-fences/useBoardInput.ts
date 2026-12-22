import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { gapKey, type Game, type Gap } from './core/board'
import { nearestGap, type Layout } from './core/geometry'
import { pressDown, pressMove, pressUp, type Press } from './core/press'

/**
 * Pointer input on the paddock. Every position goes through `nearestGap` (the gaps' tap
 * areas overlap near the posts, so the element under the finger can't be trusted), then
 * through the press rule: press, then let go on the same gap, to build; sliding onto
 * another gap, or off the board, cancels. The pointer is captured, so leaving the board
 * still reports. A mouse hovering shows the ghost fence.
 */
export function useBoardInput(o: {
  game: Game | null
  layout: Layout
  canPlay: boolean
  onBuild: (gap: Gap) => void
}): {
  ghost: Gap | null
  handlers: {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => void
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => void
    onPointerLeave: (e: PointerEvent<HTMLDivElement>) => void
  }
} {
  const press = useRef<Press>({ state: 'idle' })
  const [ghost, setGhost] = useState<Gap | null>(null)
  const { game, layout, canPlay, onBuild } = o

  // A build, the computer's turn or a pause clears any press or ghost in flight.
  useEffect(() => {
    if (canPlay) return
    press.current = { state: 'idle' }
    setGhost(null)
  }, [canPlay])

  /** The open gap nearest the pointer, or null. */
  const openAt = (e: PointerEvent<HTMLDivElement>): Gap | null => {
    if (!game) return null
    const r = e.currentTarget.getBoundingClientRect()
    const gap = nearestGap(game.n, layout, e.clientX - r.left, e.clientY - r.top)
    return gap && !(gapKey(gap) in game.fences) ? gap : null
  }

  const release = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }

  return {
    ghost,
    handlers: {
      onPointerDown: (e) => {
        if (!canPlay || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const gap = openAt(e)
        press.current = pressDown(gap)
        setGhost(gap)
      },
      onPointerMove: (e) => {
        if (!canPlay || !e.isPrimary) return
        const gap = openAt(e)
        if (press.current.state === 'down') {
          press.current = pressMove(press.current, gap)
          setGhost(press.current.state === 'down' ? press.current.gap : null)
        } else if (press.current.state === 'idle' && e.pointerType === 'mouse') {
          setGhost((g) => (g && gap && gapKey(g) === gapKey(gap) ? g : gap))
        }
      },
      onPointerUp: (e) => {
        if (!e.isPrimary) return
        release(e)
        const gap = openAt(e)
        const built = canPlay ? pressUp(press.current, gap) : null
        press.current = { state: 'idle' }
        setGhost(canPlay && e.pointerType === 'mouse' && !built ? gap : null)
        if (built) onBuild(built)
      },
      onPointerCancel: (e) => {
        release(e)
        press.current = { state: 'idle' }
        setGhost(null)
      },
      onPointerLeave: (e) => {
        if (e.pointerType === 'mouse' && press.current.state === 'idle') setGhost(null)
      },
    },
  }
}
