// Shared types for the OZ-UI external API service layer.
// Pattern: each service wraps a free-tier API with local caching.

export interface ApiCacheEntry<T> {
  data: T
  fetchedAt: number  // Unix ms timestamp
}

export interface ApiResult<T> {
  data: T | null
  error: string | null
  fromCache: boolean
  fetchedAt: number | null
}
