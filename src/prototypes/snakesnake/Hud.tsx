import { useReducedMotion } from '../../motion'
import { holdFocus } from './input'
import styles from './snakesnake.module.css'

/** What the Wild HUD shows, beside the score. */
export interface WildHud {
  hearts: number
  maxHearts: number
  cave: number
  /** Bugs eaten in this cave, and how many open the crack. */
  eaten: number
  seal: number
  open: boolean
  /** The light gauge, 0 (glow at its floor) to 1 (at its cap). */
  light: number
}

interface HudProps {
  score: number
  level: number
  /** Present in a Wild game: hearts, cave, bugs to the seal and the light gauge replace the speed level. */
  wild?: WildHud
  /** Shown while playing; hidden behind the other screens. */
  onPause?: () => void
}

function PauseButton({ onPause }: { onPause: () => void }) {
  return (
    <button className={styles.pause} onPointerDown={holdFocus} onMouseDown={holdFocus} onClick={onPause} aria-label="Pause">
      II
    </button>
  )
}

/** Score top left, speed level top right, in a bold monospace face from the device. Wild adds a second row. */
export function Hud({ score, level, wild, onPause }: HudProps) {
  const scoreText = String(Math.min(score, 9999)).padStart(4, '0')
  if (wild) {
    const toOpen = Math.max(0, wild.seal - wild.eaten)
    return (
      <div className={styles.wildHud}>
        <div className={styles.hudRow}>
          <span className={styles.hearts} aria-label={`${wild.hearts} of ${wild.maxHearts} hearts`}>
            {Array.from({ length: wild.maxHearts }, (_, i) => (
              <span key={i} className={styles.heart} data-full={i < wild.hearts ? 'true' : 'false'} aria-hidden="true">
                ♥
              </span>
            ))}
          </span>
          <span className={styles.score} aria-label={`Score ${score}`}>
            {scoreText}
          </span>
          <span className={styles.hudRight}>
            {onPause && <PauseButton onPause={onPause} />}
            <span className={styles.level} aria-label={`Cave ${wild.cave}`}>
              C{wild.cave}
            </span>
          </span>
        </div>
        <div className={styles.hudRow}>
          <span
            className={styles.bugs}
            data-open={wild.open ? 'true' : 'false'}
            aria-label={wild.open ? 'The crack is open' : `${toOpen} more bugs to open the crack`}
          >
            <span className={styles.bugDot} aria-hidden="true" />
            {wild.open ? 'Crack open!' : `${Math.min(wild.eaten, wild.seal)} / ${wild.seal}`}
          </span>
          <span className={styles.gauge} role="meter" aria-label="Light" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(wild.light * 100)}>
            <span className={styles.gaugeFill} style={{ width: `${Math.round(wild.light * 100)}%` }} />
          </span>
        </div>
      </div>
    )
  }
  return (
    <div className={styles.hud}>
      <span className={styles.score} aria-label={`Score ${score}`}>
        {scoreText}
      </span>
      <span className={styles.hudRight}>
        {onPause && <PauseButton onPause={onPause} />}
        <span className={styles.level} aria-label={`Speed level ${level}`}>
          L{level}
        </span>
      </span>
    </div>
  )
}

/** Points of the comic burst behind the cave word: a ring of uneven spikes, the same every time. */
function burstPoints(spikes: number): string {
  const points: string[] = []
  let seed = 11
  for (let i = 0; i < spikes * 2; i++) {
    seed = (seed * 16807) % 2147483647
    const jitter = seed / 2147483647
    const r = i % 2 === 0 ? 46 + jitter * 4 : 31 + jitter * 4
    const angle = (i / (spikes * 2)) * Math.PI * 2 + (jitter - 0.5) * 0.12
    points.push(`${(50 + Math.cos(angle) * r * 1.5).toFixed(1)},${(50 + Math.sin(angle) * r).toFixed(1)}`)
  }
  return points.join(' ')
}

const BURST = burstPoints(14)

/** "CAVE n": a comic burst in the middle of the screen as the snake arrives in a deeper cave. */
export function CaveBurst({ cave }: { cave: number }) {
  const reduced = useReducedMotion()
  return (
    <div className={styles.burst} data-reduced={reduced ? 'true' : 'false'} role="status">
      <svg className={styles.burstShape} viewBox="-25 0 150 100" aria-hidden="true">
        <polygon points={BURST} className={styles.burstInk} transform="translate(2 4)" />
        <polygon points={BURST} className={styles.burstFill} />
      </svg>
      <span className={styles.burstWord}>CAVE {cave}</span>
    </div>
  )
}
