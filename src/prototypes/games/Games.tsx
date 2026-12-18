import { launchPrototype } from '../../os/launch'
import { useWindowStore } from '../../stores/windowStore'
import type { PrototypeProps } from '../manifest'
import { registry } from '../registry'
// The shelf is the launcher showing one category, so it wears the launcher's styles.
import styles from '../launcher/Launcher.module.css'

/** The category a prototype's manifest must name to appear on this shelf. */
const CATEGORY = 'Games'

/** The games shelf: every prototype in the "Games" category, one click from the dock. */
export function Games(_: PrototypeProps) {
  const windows = useWindowStore((s) => s.windows)
  const running = new Set(windows.map((w) => w.appId))
  const games = registry.groups.find((g) => g.category === CATEGORY)?.items ?? []

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Games</h1>
          <p className={styles.sub}>
            {games.length} {games.length === 1 ? 'game' : 'games'} to play
          </p>
        </div>
      </header>

      <div className={styles.body}>
        {games.length === 0 && <p className={styles.empty}>No games yet.</p>}
        <div className={styles.grid}>
          {games.map((m) => (
            <button key={m.id} className={styles.card} onClick={() => launchPrototype(m.id)}>
              <span className={styles.icon} aria-hidden>
                {m.icon}
              </span>
              <span className={styles.text}>
                <span className={styles.title}>
                  {m.title}
                  {running.has(m.id) && <span className={styles.running}>Open</span>}
                </span>
                <span className={styles.description}>{m.description}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
