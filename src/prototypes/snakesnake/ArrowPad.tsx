import { holdFocus } from './input'
import type { Dir } from './sim/types'
import styles from './snakesnake.module.css'

const BUTTONS: { dir: Dir; label: string; glyph: string }[] = [
  { dir: 'up', label: 'Up', glyph: '▲' },
  { dir: 'left', label: 'Left', glyph: '◀' },
  { dir: 'right', label: 'Right', glyph: '▶' },
  { dir: 'down', label: 'Down', glyph: '▼' },
]

/** Four big buttons at the bottom of the window. A press turns at once, on the finger going down. */
export function ArrowPad({ onTurn }: { onTurn: (dir: Dir) => void }) {
  return (
    <div className={styles.pad}>
      {BUTTONS.map((b) => (
        <button
          key={b.dir}
          className={styles.padButton}
          data-dir={b.dir}
          aria-label={b.label}
          tabIndex={-1}
          onPointerDown={(e) => {
            holdFocus(e)
            onTurn(b.dir)
          }}
        >
          {b.glyph}
        </button>
      ))}
    </div>
  )
}
