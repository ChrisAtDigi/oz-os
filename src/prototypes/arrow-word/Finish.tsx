import { useState } from 'react'
import { formatTime, hintsText, resultLine } from './shell'
import styles from './arrowWord.module.css'

export interface FinishStats {
  code: string
  elapsedMs: number
  hints: number
  streak: number
  clean: number
  best: number
  newBest: boolean
}

interface FinishProps {
  stats: FinishStats
  onCopy: (text: string) => Promise<boolean>
  onNew: () => void
  onBack: () => void
}

/** Solved: the time (with a small pop), hints, streak, clean solves, best, and the result line to share. */
export function Finish({ stats, onCopy, onNew, onBack }: FinishProps) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const line = resultLine(stats.code, stats.elapsedMs, stats.hints)
  return (
    <div className={styles.screen}>
      <div className={styles.panel} role="dialog" aria-labelledby="arrow-word-solved">
        <h2 id="arrow-word-solved" className={styles.heading}>
          Solved!
        </h2>
        <p className={styles.finishTime}>{formatTime(stats.elapsedMs)}</p>
        {stats.newBest && <p className={styles.newBest}>New best</p>}
        <dl className={styles.finishStats}>
          <dt>Hints</dt>
          <dd>{hintsText(stats.hints)}</dd>
          <dt>Best</dt>
          <dd>{formatTime(stats.best)}</dd>
          <dt>Streak</dt>
          <dd>
            {stats.streak} {stats.streak === 1 ? 'day' : 'days'}
          </dd>
          <dt>Clean solves</dt>
          <dd>{stats.clean}</dd>
        </dl>
        <p className={styles.resultLine}>{line}</p>
        <button type="button" className={styles.smallButton} onClick={async () => setCopied((await onCopy(line)) ? 'yes' : 'no')}>
          {copied === 'yes' ? 'Copied' : copied === 'no' ? 'Copy failed: select the line' : 'Copy'}
        </button>
        <button type="button" className={styles.button} onClick={onNew}>
          New puzzle
        </button>
        <button type="button" className={styles.linkButton} onClick={onBack}>
          Back to start
        </button>
      </div>
    </div>
  )
}
