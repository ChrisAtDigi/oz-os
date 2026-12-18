import styles from './snakesnake.module.css'

interface HudProps {
  score: number
  level: number
  /** Shown while playing; hidden behind the other screens. */
  onPause?: () => void
}

/** Score top left, speed level top right, in a bold monospace face from the device. */
export function Hud({ score, level, onPause }: HudProps) {
  return (
    <div className={styles.hud}>
      <span className={styles.score} aria-label={`Score ${score}`}>
        {String(Math.min(score, 9999)).padStart(4, '0')}
      </span>
      <span className={styles.hudRight}>
        {onPause && (
          <button
            className={styles.pause}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onPause}
            aria-label="Pause"
          >
            II
          </button>
        )}
        <span className={styles.level} aria-label={`Speed level ${level}`}>
          L{level}
        </span>
      </span>
    </div>
  )
}
