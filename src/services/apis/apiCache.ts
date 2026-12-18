import type { ApiCacheEntry } from './apiTypes'

/**
 * Generic localStorage cache for external API responses.
 * Designed to minimize calls against free-tier monthly rate limits.
 */

export function readCache<T>(key: string): ApiCacheEntry<T> | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as ApiCacheEntry<T>
  } catch {
    return null
  }
}

export function writeCache<T>(key: string, data: T): void {
  const entry: ApiCacheEntry<T> = { data, fetchedAt: Date.now() }
  try {
    localStorage.setItem(key, JSON.stringify(entry))
  } catch {
    // Storage quota exceeded — silently skip caching
  }
}

export function isCacheFresh(entry: ApiCacheEntry<unknown>, maxAgeMs: number): boolean {
  return Date.now() - entry.fetchedAt < maxAgeMs
}
