import { memo, type MouseEvent } from 'react'
import styles from './arrowWord.module.css'

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

interface KeyboardProps {
  onLetter: (letter: string) => void
  onBackspace: () => void
  onSwitch: () => void
  onHintLetter: () => void
  onHintWord: () => void
  onCheck: () => void
}

/** Pressing a key must not take focus from the game root, which holds the real keyboard. */
const keepFocus = (e: MouseEvent) => e.preventDefault()

/** Our own keyboard: three rows of letters with ⇄ (switch direction) and ⌫, then the hints. */
export const Keyboard = memo(function Keyboard({ onLetter, onBackspace, onSwitch, onHintLetter, onHintWord, onCheck }: KeyboardProps) {
  return (
    <div className={styles.keyboard} aria-label="Keyboard" role="group">
      {ROWS.map((row, i) => (
        <div key={row} className={styles.keyRow}>
          {i === 2 && (
            <button type="button" className={styles.key} data-wide="true" onMouseDown={keepFocus} onClick={onSwitch} aria-label="Switch direction">
              ⇄
            </button>
          )}
          {[...row].map((l) => (
            <button key={l} type="button" className={styles.key} onMouseDown={keepFocus} onClick={() => onLetter(l)}>
              {l}
            </button>
          ))}
          {i === 2 && (
            <button type="button" className={styles.key} data-wide="true" onMouseDown={keepFocus} onClick={onBackspace} aria-label="Backspace">
              ⌫
            </button>
          )}
        </div>
      ))}
      <div className={styles.hintRow}>
        <button type="button" className={styles.hint} onMouseDown={keepFocus} onClick={onHintLetter}>
          Letter <span className={styles.hintCost}>+10s</span>
        </button>
        <button type="button" className={styles.hint} onMouseDown={keepFocus} onClick={onHintWord}>
          Word <span className={styles.hintCost}>+30s</span>
        </button>
        <button type="button" className={styles.hint} onMouseDown={keepFocus} onClick={onCheck}>
          Check <span className={styles.hintCost}>+5s</span>
        </button>
      </div>
    </div>
  )
})
