import { readCache, writeCache, isCacheFresh } from './apiCache'
import type { ApiResult } from './apiTypes'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CoinlayerRate {
  symbol: string
  name: string              // filled in from KNOWN_NAMES map — not in API response
  price: number             // USD rate
  previousPrice?: number    // price from the prior fetch — used for movement arrows
  change?: number | null    // 24h % change (not available on free plan)
}

export interface CoinlayerRates {
  [symbol: string]: number
}

interface CoinlayerResponse {
  success: boolean
  timestamp: number
  target: string
  rates: CoinlayerRates
  error?: { code: number; type: string; info: string }
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const CACHE_KEY = 'oz-ui:coinlayer:rates'
// 6 hours — keeps usage well within 100 req/month limit
const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000

const SYMBOLS = ['BTC', 'ETH', 'SOL', 'XRP', 'ADA', 'DOGE']

// Human-readable names (Coinlayer free plan doesn't return asset names)
const KNOWN_NAMES: Record<string, string> = {
  BTC:  'Bitcoin',
  ETH:  'Ethereum',
  SOL:  'Solana',
  XRP:  'XRP',
  ADA:  'Cardano',
  DOGE: 'Dogecoin',
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * Returns crypto rates for the target symbols.
 * - Reads from localStorage cache first.
 * - Only hits the Coinlayer API when the cache is older than 6 hours.
 * - Requires VITE_COINLAYER_API_KEY in the environment.
 */
export async function getCryptoRates(): Promise<ApiResult<CoinlayerRate[]>> {
  // 1. Check cache
  const cached = readCache<CoinlayerRate[]>(CACHE_KEY)
  if (cached && isCacheFresh(cached, CACHE_MAX_AGE_MS)) {
    return { data: cached.data, error: null, fromCache: true, fetchedAt: cached.fetchedAt }
  }

  // 2. Fetch from API
  const apiKey = import.meta.env.VITE_COINLAYER_API_KEY as string | undefined
  if (!apiKey) {
    return {
      data: null,
      error: 'Missing VITE_COINLAYER_API_KEY. Add it to your .env file.',
      fromCache: false,
      fetchedAt: null,
    }
  }

  const symbols = SYMBOLS.join(',')
  const url = `http://api.coinlayer.com/live?access_key=${apiKey}&symbols=${symbols}&target=USD`

  try {
    const res = await fetch(url)
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`)
    }

    const json: CoinlayerResponse = await res.json()

    if (!json.success) {
      const msg = json.error?.info ?? 'Unknown Coinlayer API error'
      return { data: null, error: msg, fromCache: false, fetchedAt: null }
    }

    // Build a previous-price map from stale cache for movement arrows
    const oldPrices: Record<string, number> = {}
    if (cached) {
      for (const r of cached.data) oldPrices[r.symbol] = r.price
    }

    const rates: CoinlayerRate[] = SYMBOLS.map((sym) => ({
      symbol: sym,
      name: KNOWN_NAMES[sym] ?? sym,
      price: json.rates[sym] ?? 0,
      previousPrice: oldPrices[sym],
      change: null,  // not available on the free plan
    }))

    // 3. Store in cache
    writeCache(CACHE_KEY, rates)

    return { data: rates, error: null, fromCache: false, fetchedAt: Date.now() }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error'

    // On error fall back to stale cache rather than showing nothing
    if (cached) {
      return { data: cached.data, error: `Stale data — ${message}`, fromCache: true, fetchedAt: cached.fetchedAt }
    }

    return { data: null, error: message, fromCache: false, fetchedAt: null }
  }
}

/**
 * Clears the locally cached rates, forcing a fresh fetch on next call.
 */
export function clearCryptoCache(): void {
  localStorage.removeItem(CACHE_KEY)
}
