import { useState, type FormEvent } from 'react'
import type { Size } from './core/types'
import { formatTime } from './shell'
import styles from './arrowWord.module.css'

interface TitleProps {
  sa: boolean
  best: Record<Size, number | null>
  streak: number
  clean: number
  /** The code of the puzzle in progress, if it can be continued. */
  continueCode: string | null
  /** The saved puzzle is still being checked: Continue shows but waits, and new games wait too (they would replace it). */
  checking?: boolean
  /** A one-line message, such as a puzzle that couldn't be made. */
  notice?: string | null
  onSa: (on: boolean) => void
  onPlay: (size: Size) => void
  /** Load a typed code; returns the one-line reason it can't, or null. */
  onCode: (text: string) => string | null
  onContinue: () => void
}

/** The opening screen: Small or Medium, the South African switch, a code, Continue, bests and streak. */
export function Title({ sa, best, streak, clean, continueCode, checking = false, notice, onSa, onPlay, onCode, onContinue }: TitleProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError(onCode(code))
  }

  return (
    <div className={styles.screen}>
      <div className={styles.panel}>
        <h1 className={styles.title}>Arrow Word</h1>

        {notice && (
          <p className={styles.notice} role="alert">
            {notice}
          </p>
        )}

        {continueCode && (
          <button type="button" className={styles.button} onClick={onContinue} disabled={checking} aria-busy={checking}>
            Continue <span className={styles.buttonNote}>{checking ? 'Checking your saved puzzle…' : continueCode}</span>
          </button>
        )}

        <div className={styles.sizes}>
          <button type="button" className={styles.sizeButton} onClick={() => onPlay('small')} disabled={checking}>
            <span className={styles.sizeName}>Small</span>
            <span className={styles.sizeNote}>9 × 13</span>
            <span className={styles.sizeNote}>Best {best.small === null ? '–' : formatTime(best.small)}</span>
          </button>
          <button type="button" className={styles.sizeButton} onClick={() => onPlay('medium')} disabled={checking}>
            <span className={styles.sizeName}>Medium</span>
            <span className={styles.sizeNote}>11 × 15</span>
            <span className={styles.sizeNote}>Best {best.medium === null ? '–' : formatTime(best.medium)}</span>
          </button>
        </div>

        <button type="button" role="switch" aria-checked={sa} className={styles.switch} onClick={() => onSa(!sa)}>
          <span className={styles.switchTrack} data-on={sa ? 'true' : 'false'} aria-hidden="true">
            <span className={styles.switchThumb} />
          </span>
          South African words
        </button>

        <form className={styles.codeForm} onSubmit={submit}>
          <label className={styles.codeLabel} htmlFor="arrow-word-code">
            Enter a code
          </label>
          <div className={styles.codeRow}>
            <input
              id="arrow-word-code"
              className={styles.codeInput}
              value={code}
              onChange={(e) => {
                setCode(e.target.value)
                setError(null)
              }}
              placeholder="S-ZEBRA-4821"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={error !== null}
              aria-describedby={error ? 'arrow-word-code-error' : undefined}
            />
            <button type="submit" className={styles.smallButton} disabled={checking}>
              Play
            </button>
          </div>
          {error && (
            <p id="arrow-word-code-error" className={styles.codeError} role="alert">
              {error}
            </p>
          )}
        </form>

        <p className={styles.stats}>
          Streak <strong>{streak}</strong> {streak === 1 ? 'day' : 'days'} · Clean solves <strong>{clean}</strong>
        </p>
      </div>
    </div>
  )
}
