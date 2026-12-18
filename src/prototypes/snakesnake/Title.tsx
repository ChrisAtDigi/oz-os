import { CONFIG } from './config'
import styles from './snakesnake.module.css'

interface TitleProps {
  level: number
  best: number
  /** Wild's best score and the deepest cave reached (0 for none yet). */
  wildBest: number
  deepest: number
  pad: boolean
  onLevel: (level: number) => void
  onPad: (on: boolean) => void
  onPlay: () => void
  onPlayWild: () => void
}

/** The name, a Classic card with its speed level and best, and a Wild card with its best and deepest cave. */
export function Title({ level, best, wildBest, deepest, pad, onLevel, onPad, onPlay, onPlayWild }: TitleProps) {
  const { min, max } = CONFIG.classic.levels
  const levels = Array.from({ length: max - min + 1 }, (_, i) => min + i)
  return (
    <div className={styles.screen}>
      <div className={styles.titlePanel}>
        <h1 className={styles.title}>SnakeSnake</h1>
        <div className={styles.cards}>
          <section className={styles.card} aria-labelledby="snakesnake-classic">
            <h2 id="snakesnake-classic" className={styles.cardTitle}>
              Classic
            </h2>
            <p className={styles.cardText}>Eat, grow, don’t hit the wall or yourself.</p>
            <div className={styles.levels} role="radiogroup" aria-label="Speed level">
              {levels.map((l) => (
                <button
                  key={l}
                  role="radio"
                  aria-checked={l === level}
                  className={styles.levelButton}
                  data-on={l === level ? 'true' : 'false'}
                  onClick={() => onLevel(l)}
                >
                  {l}
                </button>
              ))}
            </div>
            <p className={styles.best}>Best {best}</p>
            <button className={styles.button} onClick={onPlay}>
              Play
            </button>
          </section>
          <section className={styles.card} data-wild="true" aria-labelledby="snakesnake-wild">
            <h2 id="snakesnake-wild" className={styles.cardTitle}>
              Wild
            </h2>
            <p className={styles.cardText}>Glow through dark caves. Eat glow-bugs to keep your light; three hearts.</p>
            <p className={styles.best}>Best {wildBest}</p>
            <p className={styles.best}>Deepest cave {deepest > 0 ? deepest : '–'}</p>
            <button className={styles.button} onClick={onPlayWild}>
              Play
            </button>
          </section>
        </div>
        <label className={styles.toggle}>
          <input type="checkbox" checked={pad} onChange={(e) => onPad(e.target.checked)} />
          Arrow buttons on screen
        </label>
        <p className={styles.keys}>
          <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to turn ·{' '}
          <kbd>P</kbd> to pause · swipe on a touch screen
        </p>
      </div>
    </div>
  )
}
