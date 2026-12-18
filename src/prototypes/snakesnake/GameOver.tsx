import styles from './snakesnake.module.css'

interface GameOverProps {
  won: boolean
  score: number
  best: number
  newBest: boolean
  /** Wild: the cave the run ended in, and the deepest ever. */
  cave?: number
  deepest?: number
  onAgain: () => void
  onTitle: () => void
}

/** Score, best, play again or back to the title. The shell ignores presses for a moment after the end. */
export function GameOver({ won, score, best, newBest, cave, deepest, onAgain, onTitle }: GameOverProps) {
  return (
    <div className={styles.screen}>
      <div className={styles.panel}>
        <h2 className={styles.heading}>{won ? 'Board full!' : cave !== undefined ? 'Out of hearts' : 'Game over'}</h2>
        <p className={styles.lede}>Score {score}</p>
        {cave !== undefined && (
          <p className={styles.best}>
            Reached cave {cave}
            {deepest !== undefined && deepest > cave ? ` · deepest ${deepest}` : ''}
          </p>
        )}
        <p className={styles.best} data-new={newBest ? 'true' : 'false'}>
          {newBest ? 'New best!' : `Best ${best}`}
        </p>
        <button className={styles.button} onClick={onAgain}>
          Play again
        </button>
        <button className={styles.linkButton} onClick={onTitle}>
          Back to title
        </button>
      </div>
    </div>
  )
}
