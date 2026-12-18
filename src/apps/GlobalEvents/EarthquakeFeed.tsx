import { magnitudeSeverity } from '../../services/apis/usgsEarthquakeService'
import type { Earthquake } from '../../services/apis/usgsEarthquakeService'
import styles from './GlobalEventsWindow.module.css'

const MAG_CLASS: Record<ReturnType<typeof magnitudeSeverity>, string> = {
  minor:    styles.magMinor,
  light:    styles.magLight,
  moderate: styles.magModerate,
  strong:   styles.magStrong,
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms
  const min  = Math.floor(diff / 60_000)
  if (min < 1)  return 'just now'
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24)  return `${hr}h ago`
  return `${Math.floor(hr / 24)}d ago`
}

interface Props {
  quakes: Earthquake[]
}

export function EarthquakeFeed({ quakes }: Props) {
  if (quakes.length === 0) {
    return (
      <div style={{ padding: 24, color: 'var(--color-muted)', textAlign: 'center', fontSize: 12 }}>
        No earthquakes M2.5+ in the past 24 hours.
      </div>
    )
  }

  return (
    <div className={styles.feed}>
      {quakes.map((q) => {
        const severity = magnitudeSeverity(q.magnitude)
        return (
          <div key={q.id} className={styles.feedItem}>
            {/* Magnitude badge */}
            <div className={`${styles.magBadge} ${MAG_CLASS[severity]}`}>
              {q.magnitude.toFixed(1)}
            </div>

            {/* Event info */}
            <div className={styles.eventInfo}>
              <div className={styles.eventPlace}>{q.place}</div>
              <div className={styles.eventMeta}>
                <span>Depth: {q.depth.toFixed(0)} km</span>
                <span>{timeAgo(q.time)}</span>
              </div>
            </div>

            {/* Globe placeholder — TODO: wire to Globe app (Phase 3) */}
            <button
              className={styles.globeBtn}
              title="Globe view — coming in Phase 3"
              disabled
            >
              🌐 Globe
            </button>
          </div>
        )
      })}
    </div>
  )
}
