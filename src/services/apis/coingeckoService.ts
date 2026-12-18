/**
 * CoinGecko service — richer crypto market data.
 * Free tier, no API key required for basic endpoints.
 * Rate limit: ~10–30 req/min (unauthenticated).
 *
 * Role in OZ-UI:
 *   Coinlayer  = lightweight price source (strict 100 req/month budget)
 *   CoinGecko  = richer market data (market cap, rank, 24h change, logo URLs)
 */

import { readCache, writeCache, isCacheFresh } from './apiCache'
import { safeFetch } from './apiClient'
import type { ApiResult } from './apiTypes'

export interface CoinMarket {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number
  market_cap: number
  market_cap_rank: number
  price_change_percentage_24h: number | null
  total_volume: number
}

const CACHE_KEY     = 'oz-ui:coingecko:markets'
const CACHE_MAX_AGE = 30 * 60 * 1000  // 30 min

const COIN_IDS = 'bitcoin,ethereum,solana,ripple,cardano,dogecoin'

export async function getCoinMarkets(): Promise<ApiResult<CoinMarket[]>> {
  const cached = readCache<CoinMarket[]>(CACHE_KEY)
  if (cached && isCacheFresh(cached, CACHE_MAX_AGE)) {
    return { data: cached.data, error: null, fromCache: true, fetchedAt: cached.fetchedAt }
  }

  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${COIN_IDS}&order=market_cap_desc&per_page=10&page=1&sparkline=false`
  const result = await safeFetch<CoinMarket[]>(url)

  if (result.error) {
    if (cached) return { data: cached.data, error: `Stale — ${result.error}`, fromCache: true, fetchedAt: cached.fetchedAt }
    return { data: null, error: result.error, fromCache: false, fetchedAt: null }
  }

  writeCache(CACHE_KEY, result.data)
  return { data: result.data, error: null, fromCache: false, fetchedAt: Date.now() }
}
