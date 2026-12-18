/**
 * USGS Earthquake service — free, no auth required.
 * Feed: https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php
 *
 * Fetches M2.5+ earthquakes from the past 24 hours.
 * TODO: Project quake coordinates onto 3D globe when Globe app is added.
 */

import { readCache, writeCache, isCacheFresh } from './apiCache'
import { safeFetch } from './apiClient'
import type { ApiResult } from './apiTypes'

export interface Earthquake {
  id: string
  magnitude: number
  place: string
  time: number                            // Unix ms
  url: string
  depth: number                           // km
  coordinates: [number, number, number]   // [longitude, latitude, depth]
}

const CACHE_KEY     = 'oz-ui:usgs:earthquakes'
const CACHE_MAX_AGE = 15 * 60 * 1000  // 15 min — feeds update every few minutes

// M2.5+ past day feed
const FEED_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson'

interface USGSFeature {
  id: string
  properties: { mag: number; place: string; time: number; url: string }
  geometry: { coordinates: [number, number, number] }
}

interface USGSResponse {
  features: USGSFeature[]
}

export async function getRecentEarthquakes(): Promise<ApiResult<Earthquake[]>> {
  const cached = readCache<Earthquake[]>(CACHE_KEY)
  if (cached && isCacheFresh(cached, CACHE_MAX_AGE)) {
    return { data: cached.data, error: null, fromCache: true, fetchedAt: cached.fetchedAt }
  }

  const result = await safeFetch<USGSResponse>(FEED_URL)

  if (result.error !== null) {
    if (cached) return { data: cached.data, error: `Stale — ${result.error}`, fromCache: true, fetchedAt: cached.fetchedAt }
    return { data: null, error: result.error, fromCache: false, fetchedAt: null }
  }

  const quakes: Earthquake[] = result.data.features.map((f) => ({
    id:          f.id,
    magnitude:   f.properties.mag,
    place:       f.properties.place,
    time:        f.properties.time,
    url:         f.properties.url,
    depth:       f.geometry.coordinates[2],
    coordinates: f.geometry.coordinates,
  }))

  writeCache(CACHE_KEY, quakes)
  return { data: quakes, error: null, fromCache: false, fetchedAt: Date.now() }
}

/** Returns a severity label for UI color-coding. */
export function magnitudeSeverity(mag: number): 'minor' | 'light' | 'moderate' | 'strong' {
  if (mag < 4.0) return 'minor'
  if (mag < 5.0) return 'light'
  if (mag < 6.0) return 'moderate'
  return 'strong'
}
