import { useMemo, useState } from 'react'
import { launchPrototype } from '../../os/launch'
import { useWindowStore } from '../../stores/windowStore'
import { matchesQuery, type PrototypeManifest, type PrototypeProps } from '../manifest'
import { registry } from '../registry'
import styles from './Launcher.module.css'

export function Launcher(_: PrototypeProps) {
  const [query, setQuery] = useState('')
  const windows = useWindowStore((s) => s.windows)
  const running = useMemo(() => new Set(windows.map((w) => w.appId)), [windows])

  const groups = useMemo(
    () =>
      registry.groups
        .map((g) => ({ ...g, items: g.items.filter((m) => matchesQuery(m, query)) }))
        .filter((g) => g.items.length > 0),
    [query]
  )

  const total = registry.groups.reduce((n, g) => n + g.items.length, 0)

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Prototypes</h1>
          <p className={styles.sub}>
            {total} {total === 1 ? 'idea' : 'ideas'} in the workbench
          </p>
        </div>
        <input
          className={styles.search}
          type="search"
          placeholder="Search prototypes"
          aria-label="Search prototypes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </header>

      <div className={styles.body}>
        {groups.length === 0 && <p className={styles.empty}>Nothing matches “{query}”.</p>}
        {groups.map((group) => (
          <section key={group.category} className={styles.group}>
            <h2 className={styles.category}>{group.category}</h2>
            <div className={styles.grid}>
              {group.items.map((m) => (
                <Card key={m.id} manifest={m} running={running.has(m.id)} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function Card({ manifest, running }: { manifest: PrototypeManifest; running: boolean }) {
  return (
    <button className={styles.card} onClick={() => launchPrototype(manifest.id)}>
      <span className={styles.icon} aria-hidden>
        {manifest.icon}
      </span>
      <span className={styles.text}>
        <span className={styles.title}>
          {manifest.title}
          {running && <span className={styles.running}>Open</span>}
        </span>
        <span className={styles.description}>{manifest.description}</span>
      </span>
    </button>
  )
}
