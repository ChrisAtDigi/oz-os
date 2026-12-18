import { useEffect, useState, useMemo } from 'react'
import { getAllCountries } from '../../services/apis/restCountriesService'
import type { Country } from '../../services/apis/restCountriesService'
import styles from './CountryIntelWindow.module.css'

function formatPopulation(n: number): string {
  return new Intl.NumberFormat('en-US').format(n)
}

function CountryDetail({ country }: { country: Country }) {
  const currencies = country.currencies
    ? Object.values(country.currencies).map((c) => `${c.name} (${c.symbol})`).join(', ')
    : '—'

  const languages = country.languages
    ? Object.values(country.languages).join(', ')
    : '—'

  return (
    <div className={styles.detail}>
      <div className={styles.detailFlag}>{country.flag}</div>
      <div className={styles.detailName}>{country.name.common}</div>
      <div className={styles.detailOfficial}>{country.name.official}</div>

      <div className={styles.detailGrid}>
        <div className={styles.detailCard}>
          <div className={styles.detailCardLabel}>Region</div>
          <div className={styles.detailCardValue}>{country.region}{country.subregion ? ` · ${country.subregion}` : ''}</div>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.detailCardLabel}>Population</div>
          <div className={styles.detailCardValue}>{formatPopulation(country.population)}</div>
        </div>

        <div className={`${styles.detailCard} ${styles.detailCardFull}`}>
          <div className={styles.detailCardLabel}>Currencies</div>
          <div className={styles.detailCardValue}>{currencies}</div>
        </div>

        <div className={`${styles.detailCard} ${styles.detailCardFull}`}>
          <div className={styles.detailCardLabel}>Languages</div>
          <div className={styles.detailCardValue}>{languages}</div>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.detailCardLabel}>ISO Code</div>
          <div className={styles.detailCardValue}>{country.cca2}</div>
        </div>
      </div>
    </div>
  )
}

export function CountryIntelApp({ windowId: _ }: { windowId: string }) {
  const [countries, setCountries] = useState<Country[] | null>(null)
  const [error, setError]         = useState<string | null>(null)
  const [loading, setLoading]     = useState(true)
  const [query, setQuery]         = useState('')
  const [selected, setSelected]   = useState<Country | null>(null)

  async function load() {
    setLoading(true)
    const result = await getAllCountries()
    setCountries(result.data)
    setError(result.error)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    if (!countries) return []
    const q = query.toLowerCase().trim()
    if (!q) return countries
    return countries.filter((c) => c.name.common.toLowerCase().includes(q))
  }, [countries, query])

  return (
    <div className={styles.root}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.headerIcon}>🌍</span>
          <div>
            <div className={styles.title}>Country Intel</div>
            {countries && (
              <div className={styles.subtitle}>{countries.length} countries · REST Countries API</div>
            )}
          </div>
        </div>
      </div>

      {/* Loading / error states */}
      {loading && (
        <div className={styles.centered}>
          <div className={styles.spinner} />
          <span className={styles.loadingText}>Loading countries…</span>
        </div>
      )}

      {!loading && error && !countries && (
        <div className={styles.errorState}>
          <div className={styles.errorIcon}>⚠</div>
          <div className={styles.errorTitle}>Unable to load countries</div>
          <div className={styles.errorMsg}>{error}</div>
          <button className={styles.retryBtn} onClick={load}>Try again</button>
        </div>
      )}

      {/* Main body */}
      {countries && (
        <>
          <div className={styles.searchBar}>
            <input
              className={styles.searchInput}
              type="text"
              placeholder="Search countries…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className={styles.body}>
            {/* List */}
            <div className={styles.list}>
              {filtered.length === 0 ? (
                <div className={styles.emptyList}>No results</div>
              ) : (
                filtered.map((c) => (
                  <div
                    key={c.cca2}
                    className={`${styles.listItem} ${selected?.cca2 === c.cca2 ? styles.selected : ''}`}
                    onClick={() => setSelected(c)}
                  >
                    <span className={styles.listFlag}>{c.flag}</span>
                    <span className={styles.listName}>{c.name.common}</span>
                  </div>
                ))
              )}
            </div>

            {/* Detail */}
            {selected
              ? <CountryDetail country={selected} />
              : <div className={styles.detailEmpty}>Select a country to see details</div>
            }
          </div>
        </>
      )}

      {/* Footer */}
      <div className={styles.footer}>
        <span>Data: REST Countries v3 · Free, no key required</span>
        <span>Cache: 24h</span>
      </div>
    </div>
  )
}
