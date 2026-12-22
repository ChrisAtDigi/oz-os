import { useEffect, useRef } from 'react'
import { COMPUTER_DELAY_MS, WALK_MS } from './config'
import { tryChooseMove, type Move } from './core/computer'
import type { Match } from './core/match'

/**
 * The computer's fence. While `mayMove` is true, wait COMPUTER_DELAY_MS, then hand its
 * move to `onMove`. The move is worked out WALK_MS.max into the wait, after the child's
 * farmer has walked home (so the walk never stutters), and held until the wait ends: Fox
 * can think for a while on a phone, and the wait hides it. A null move (no open gap) is
 * passed on so the shell can fall back. When `mayMove` or the match changes (paused, hidden, the input lock,
 * a new board), both timers are cleared and the held move is thrown away; the next turn
 * starts a fresh wait.
 */
export function useComputerTurn(match: Match | null, mayMove: boolean, onMove: (m: Match, move: Move | null) => void): void {
  const latest = useRef(onMove)
  latest.current = onMove

  useEffect(() => {
    if (!mayMove || !match || match.mode.kind !== 'computer') return
    const level = match.mode.level
    let held: Move | null = null
    const think = () => tryChooseMove(match.game, level, Math.random)
    const thinkId = setTimeout(() => {
      held = think()
    }, WALK_MS.max)
    const moveId = setTimeout(() => latest.current(match, held !== null ? held : think()), COMPUTER_DELAY_MS)
    return () => {
      clearTimeout(thinkId)
      clearTimeout(moveId)
      held = null
    }
  }, [match, mayMove])
}
