import type { Answer } from './core/types'
import { ClueArrow } from './Board'
import styles from './arrowWord.module.css'

/**
 * The active clue, large: its arrow, its text and the letter count, e.g. "(7)" or "(3,3)".
 * "Not quite" (every square filled, some wrong) shows as a small badge on the bar's edge,
 * so the clue stays readable while the player hunts for the mistake.
 */
export function ClueBar({ answer, notQuite }: { answer: Answer | null; notQuite: boolean }) {
  const lengths = answer ? `(${answer.lengths.join(',')})` : ''
  return (
    <div className={styles.clueBar} aria-live="polite">
      {answer ? (
        <>
          <ClueArrow
            arrow={answer.from.kind === 'clue' ? answer.from.arrow : answer.dir === 'across' ? 'right' : 'down'}
            className={styles.clueBarArrow}
          />
          <p className={styles.clueBarText}>
            {answer.from.kind === 'picture' ? 'What’s in the picture?' : answer.clue} <span className={styles.clueBarCount}>{lengths}</span>
          </p>
        </>
      ) : (
        <p className={styles.clueBarText} data-muted="true">
          Tap a square or a clue to start
        </p>
      )}
      {notQuite && (
        <p className={styles.notQuite} role="status">
          Not quite: something’s wrong
        </p>
      )}
    </div>
  )
}
