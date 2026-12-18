import { useEffect, useState } from 'react'
import { getWeather, DEFAULT_LOCATION } from '../../services/apis/openMeteoService'
import type { WeatherData } from '../../services/apis/openMeteoService'
import { WeatherSummaryCard } from './WeatherSummaryCard'
import styles from './WeatherCenterWindow.module.css'

function formatTimestamp(ms: number): string {
  return new Date(ms).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export function WeatherCenterApp({ windowId: _ }: { windowId: string }) {
  const [data, setData]         = useState<WeatherData | null>(null)
  const [error, setError]       = useState<string | null>(null)
  const [loading, setLoading]   = useState(true)
  const [fromCache, setFromCache] = useState(false)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)

  async function load(force = false) {
    setLoading(true)
    if (force) localStorage.removeItem('oz-ui:open-meteo:weather')
    const result = await getWeather(DEFAULT_LOCATION)
    setData(result.data)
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
          <span className={styles.headerIcon}>🌤</span>
          <div>
            <div className={styles.title}>Weather Center — {DEFAULT_LOCATION.name}</div>
            {fetchedAt && (
              <div className={styles.subtitle}>
                {fromCache ? 'Cached' : 'Live'} · {formatTimestamp(fetchedAt)}
              </div>
            )}
          </div>
        </div>
        <button
          className={styles.refreshBtn}
          onClick={() => load(true)}
          disabled={loading}
          title="Refresh weather (free API)"
        >
          {loading ? '...' : '↻ Refresh'}
        </button>
      </div>

      {/* Content */}
      <div className={styles.content}>
        {loading && !data && (
          <div className={styles.centered}>
            <div className={styles.spinner} />
            <span className={styles.loadingText}>Fetching weather…</span>
          </div>
        )}

        {!loading && error && !data && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>⚠</div>
            <div className={styles.errorTitle}>Unable to load weather</div>
            <div className={styles.errorMsg}>{error}</div>
            <button className={styles.retryBtn} onClick={() => load()}>Try again</button>
          </div>
        )}

        {data && <WeatherSummaryCard data={data} />}
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <span>Data: Open-Meteo · Free, no key required</span>
        <span>Cache: 1h · {DEFAULT_LOCATION.latitude}°, {DEFAULT_LOCATION.longitude}°</span>
      </div>
    </div>
  )
}
