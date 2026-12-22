import { useEffect, useState } from 'react'
import { END_COUNT_STEP_MS, FARMER_COLOURS, type FarmerColour } from '../config'
import type { Player } from '../core/board'
import styles from '../gates.module.css'
import { ScoreRoll } from './Scoreboard'

/** Scores shown after `tick` steps: the first farmer counts up, then the second. */
export function countedScores(scores: [number, number], tick: number): [number, number] {
  const a = Math.min(tick, scores[0])
  const b = Math.min(Math.max(tick - scores[0], 0), scores[1])
  return [a, b]
}

/** The winner line shows once reduced motion is on or the count has finished, whichever comes first. */
export const winnerShown = (reduced: boolean, tick: number, total: number): boolean => reduced || tick >= total

export function End(p: {
  names: [string, string]
  colours: [FarmerColour, FarmerColour]
  scores: [number, number]
  result: Player | 'tie'
  reduced?: boolean
  onAgain: () => void
  onMenu: () => void
}) {
  const reduced = p.reduced ?? false
  const total = p.scores[0] + p.scores[1]
  const [tick, setTick] = useState(reduced ? total : 0)
  const done = winnerShown(reduced, tick, total)
  const shown = reduced ? p.scores : countedScores(p.scores, tick)

  useEffect(() => {
    if (done) return
    const id = setTimeout(() => setTick((k) => k + 1), END_COUNT_STEP_MS)
    return () => clearTimeout(id)
  }, [done, tick])

  const line = p.result === 'tie' ? "It's a tie! Both farms win." : `${p.names[p.result]} wins!`
  const sides: Player[] = [0, 1]

  return (
    <div className={styles.title}>
      <div className={styles.endScores}>
        {sides.map((s) => (
          <div key={s} className={styles.side} style={{ ['--gf-farmer' as string]: FARMER_COLOURS[p.colours[s]] }}>
            <span className={styles.swatch} aria-hidden="true" />
            <span className={styles.name}>{p.names[s]}</span>
            <ScoreRoll value={shown[s]} reduced={reduced} />
          </div>
        ))}
      </div>
      <p className={styles.winLine} role="status" aria-live="polite">
        {done ? line : '\u00a0'}
      </p>
      <div className={styles.choices} data-row="true">
        <button type="button" className={styles.choice} data-primary="true" onClick={p.onAgain}>
          Play again
        </button>
        <button type="button" className={styles.choice} onClick={p.onMenu}>
          Menu
        </button>
      </div>
    </div>
  )
}
