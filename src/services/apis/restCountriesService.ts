/**
 * REST Countries service — free, no auth required.
 * Docs: https://restcountries.com
 * Used as an enrichment/support layer for CountryIntel and future globe drilldowns.
 */

import { readCache, writeCache, isCacheFresh } from './apiCache'
import { safeFetch } from './apiClient'
import type { ApiResult } from './apiTypes'

export interface Country {
  cca2: string
  name: { common: string; official: string }
  flag: string   // emoji flag
  flags: { svg: string; png: string; alt?: string }
  region: string
  subregion?: string
  population: number
  currencies?: Record<string, { name: string; symbol: string }>
  languages?: Record<string, string>
}

const CACHE_KEY     = 'oz-ui:rest-countries:all'
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000  // 24h — country data rarely changes

export async function getAllCountries(): Promise<ApiResult<Country[]>> {
  const cached = readCache<Country[]>(CACHE_KEY)
  if (cached && isCacheFresh(cached, CACHE_MAX_AGE)) {
    return { data: cached.data, error: null, fromCache: true, fetchedAt: cached.fetchedAt }
  }

  const url = 'https://restcountries.com/v3.1/all?fields=cca2,name,flag,flags,region,subregion,population,currencies,languages'
  const result = await safeFetch<Country[]>(url)

  if (result.error !== null) {
    if (cached) return { data: cached.data, error: `Stale — ${result.error}`, fromCache: true, fetchedAt: cached.fetchedAt }
    return { data: null, error: result.error, fromCache: false, fetchedAt: null }
  }

  const sorted = [...result.data].sort((a, b) => a.name.common.localeCompare(b.name.common))
  writeCache(CACHE_KEY, sorted)
  return { data: sorted, error: null, fromCache: false, fetchedAt: Date.now() }
}
