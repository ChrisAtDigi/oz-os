import { useEffect, useState } from 'react'
import { getRecentEarthquakes } from '../../services/apis/usgsEarthquakeService'
import type { Earthquake } from '../../services/apis/usgsEarthquakeService'
import { EarthquakeFeed } from './EarthquakeFeed'
import styles from './GlobalEventsWindow.module.css'

function formatTimestamp(ms: number): string {
  return new Date(ms).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export function GlobalEventsApp({ windowId: _ }: { windowId: string }) {
  const [quakes, setQuakes]     = useState<Earthquake[] | null>(null)
  const [error, setError]       = useState<string | null>(null)
  const [loading, setLoading]   = useState(true)
  const [fromCache, setFromCache] = useState(false)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)

  async function load(force = false) {
    setLoading(true)
    if (force) localStorage.removeItem('oz-ui:usgs:earthquakes')
    const result = await getRecentEarthquakes()
    setQuakes(result.data)
    setError(result.error)
    setFromCache(result.fromCache)
    setFetchedAt(result.fetchedAt)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  return (
    <div className={styles.root}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.headerIcon}>🌋</span>
          <div>
            <div className={styles.title}>Global Events — Earthquakes</div>
            {fetchedAt && (
              <div className={styles.subtitle}>
                {fromCache ? 'Cached' : 'Live'} · {formatTimestamp(fetchedAt)}
                {quakes && ` · ${quakes.length} events (M2.5+, 24h)`}
              </div>
            )}
          </div>
        </div>
        <button
          className={styles.refreshBtn}
          onClick={() => load(true)}
          disabled={loading}
          title="Refresh feed"
        >
          {loading ? '...' : '↻ Refresh'}
        </button>
      </div>

      {/* Stale-data warning */}
      {error && quakes && (
        <div className={styles.warningBanner}>Showing stale data — {error}</div>
      )}

      {/* Content */}
      <div className={styles.content}>
        {loading && !quakes && (
          <div className={styles.centered}>
            <div className={styles.spinner} />
            <span className={styles.loadingText}>Fetching earthquake feed…</span>
          </div>
        )}

        {!loading && error && !quakes && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>⚠</div>
            <div className={styles.errorTitle}>Unable to load feed</div>
            <div className={styles.errorMsg}>{error}</div>
            <button className={styles.retryBtn} onClick={() => load()}>Try again</button>
          </div>
        )}

        {quakes && <EarthquakeFeed quakes={quakes} />}
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <span>Data: USGS Earthquake Hazards · Free, no key required</span>
        <span>Cache: 15 min · M2.5+ feed</span>
      </div>
    </div>
  )
}
