import styles from './snakesnake.module.css'

interface GameOverProps {
  won: boolean
  score: number
  best: number
  newBest: boolean
  onAgain: () => void
  onTitle: () => void
}

/** Score, best, play again or back to the title. The shell ignores presses for a moment after the end. */
export function GameOver({ won, score, best, newBest, onAgain, onTitle }: GameOverProps) {
  return (
    <div className={styles.screen}>
      <div className={styles.panel}>
        <h2 className={styles.heading}>{won ? 'Board full!' : 'Game over'}</h2>
        <p className={styles.lede}>Score {score}</p>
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
