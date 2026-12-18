/**
 * Shared fetch wrapper for all OZ-UI external API services.
 * Returns a discriminated union — never throws.
 */

export type FetchOk<T>     = { data: T;    error: null }
export type FetchErr       = { data: null; error: string }
export type FetchResult<T> = FetchOk<T> | FetchErr

export async function safeFetch<T>(url: string): Promise<FetchResult<T>> {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
    const data = await res.json() as T
    return { data, error: null }
  } catch (err) {
    return { data: null, error: err instanceof Error ? err.message : 'Network error' }
  }
}
