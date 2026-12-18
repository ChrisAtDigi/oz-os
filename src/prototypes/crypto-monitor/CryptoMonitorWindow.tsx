import { useEffect, useState } from 'react'
import { getCryptoRates, clearCryptoCache } from '../../services/apis/coinlayerService'
import type { CoinlayerRate } from '../../services/apis/coinlayerService'
import { CryptoMonitorTable } from './CryptoMonitorTable'
import styles from './CryptoMonitorWindow.module.css'

const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000  // 6 hours, matches service layer

function formatTimestamp(ms: number): string {
  return new Date(ms).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function cacheAge(fetchedAt: number): string {
  const diffMs = Date.now() - fetchedAt
  const diffMin = Math.floor(diffMs / 60_000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  return `${diffHr}h ago`
}

export function CryptoMonitorApp({ windowId: _ }: { windowId: string }) {
  const [rates, setRates] = useState<CoinlayerRate[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [fromCache, setFromCache] = useState(false)
  const [fetchedAt, setFetchedAt] = useState<number | null>(null)

  async function load(force = false) {
    setLoading(true)
    if (force) clearCryptoCache()
    const result = await getCryptoRates()
    setRates(result.data)
    setError(result.error)
    setFromCache(result.fromCache)
    setFetchedAt(result.fetchedAt)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  // How long until cache expires (for progress bar)
  const cacheProgress = fetchedAt
    ? Math.min(1, (Date.now() - fetchedAt) / CACHE_MAX_AGE_MS)
    : 0

  return (
    <div className={styles.root}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.headerIcon}>₿</span>
          <div>
            <div className={styles.title}>Crypto Monitor</div>
            {fetchedAt && (
              <div className={styles.subtitle}>
                {fromCache ? 'Cached' : 'Live'} · Updated {formatTimestamp(fetchedAt)}
                {fromCache && <span className={styles.cacheAge}> ({cacheAge(fetchedAt)})</span>}
              </div>
            )}
          </div>
        </div>

        <div className={styles.headerRight}>
          {/* Cache freshness bar */}
          {fetchedAt && (
            <div className={styles.cacheMeta} title="Cache freshness — refreshes every 6 hours">
              <div className={styles.cacheBarTrack}>
                <div
                  className={styles.cacheBarFill}
                  style={{ width: `${(1 - cacheProgress) * 100}%` }}
                />
              </div>
              <span className={styles.cacheLabel}>
                {fromCache ? 'cached' : 'fresh'}
              </span>
            </div>
          )}

          <button
            className={styles.refreshBtn}
            onClick={() => load(true)}
            disabled={loading}
            title="Force refresh (uses 1 API call)"
          >
            {loading ? '...' : '↻ Refresh'}
          </button>
        </div>
      </div>

      {/* Warning banner for stale-data errors */}
      {error && rates && (
        <div className={styles.warningBanner}>
          Showing stale data — {error}
        </div>
      )}

      {/* Main content */}
      <div className={styles.content}>
        {loading && !rates && (
          <div className={styles.centered}>
            <div className={styles.spinner} />
            <span className={styles.loadingText}>Fetching rates…</span>
          </div>
        )}

        {!loading && error && !rates && (
          <div className={styles.errorState}>
            <div className={styles.errorIcon}>⚠</div>
            <div className={styles.errorTitle}>Unable to load data</div>
            <div className={styles.errorMsg}>{error}</div>
            <button className={styles.retryBtn} onClick={() => load()}>
              Try again
            </button>
          </div>
        )}

        {rates && <CryptoMonitorTable rates={rates} />}
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <span>Data: Coinlayer · Free plan · ~100 req/mo</span>
        <span>Cache: 6h window · ~4 req/day max</span>
      </div>
    </div>
  )
}
