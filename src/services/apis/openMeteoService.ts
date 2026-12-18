/**
 * Open-Meteo service — free weather data, no API key required.
 * Docs: https://open-meteo.com/en/docs
 */

import { readCache, writeCache, isCacheFresh } from './apiCache'
import { safeFetch } from './apiClient'
import type { ApiResult } from './apiTypes'

export interface WeatherLocation {
  name: string
  latitude: number
  longitude: number
}

export interface WeatherCurrent {
  temperature: number   // °C
  weatherCode: number   // WMO code
  windspeed: number     // km/h
  time: string
}

export interface WeatherHourly {
  times: string[]
  temperatures: number[]
}

export interface WeatherData {
  location: WeatherLocation
  current: WeatherCurrent
  hourly: WeatherHourly
}

// WMO weather code → human-readable description
export const WMO_DESCRIPTIONS: Record<number, string> = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Icy fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  61: 'Slight rain', 63: 'Rain', 65: 'Heavy rain',
  71: 'Slight snow', 73: 'Snow', 75: 'Heavy snow',
  80: 'Rain showers', 81: 'Showers', 82: 'Heavy showers',
  95: 'Thunderstorm', 96: 'Thunderstorm w/ hail', 99: 'Thunderstorm w/ heavy hail',
}

export function describeWeather(code: number): string {
  return WMO_DESCRIPTIONS[code] ?? 'Unknown'
}

export function weatherEmoji(code: number): string {
  if (code <= 1)  return '☀️'
  if (code === 2) return '⛅'
  if (code === 3) return '☁️'
  if (code <= 48) return '🌫️'
  if (code <= 57) return '🌦️'
  if (code <= 67) return '🌧️'
  if (code <= 77) return '❄️'
  if (code <= 82) return '🌦️'
  return '⛈️'
}

// Default location: Cape Town, South Africa
export const DEFAULT_LOCATION: WeatherLocation = {
  name: 'Cape Town',
  latitude: -33.9249,
  longitude: 18.4241,
}

interface OpenMeteoResponse {
  current: {
    time: string
    temperature_2m: number
    weathercode: number
    windspeed_10m: number
  }
  hourly: {
    time: string[]
    temperature_2m: number[]
  }
}

const CACHE_KEY     = 'oz-ui:open-meteo:weather'
const CACHE_MAX_AGE = 60 * 60 * 1000  // 1 hour

export async function getWeather(
  location: WeatherLocation = DEFAULT_LOCATION,
): Promise<ApiResult<WeatherData>> {
  const cached = readCache<WeatherData>(CACHE_KEY)
  if (cached && isCacheFresh(cached, CACHE_MAX_AGE)) {
    return { data: cached.data, error: null, fromCache: true, fetchedAt: cached.fetchedAt }
  }

  const { latitude, longitude } = location
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weathercode,windspeed_10m&hourly=temperature_2m&forecast_days=1&timezone=auto`

  const result = await safeFetch<OpenMeteoResponse>(url)

  if (result.error !== null) {
    if (cached) return { data: cached.data, error: `Stale — ${result.error}`, fromCache: true, fetchedAt: cached.fetchedAt }
    return { data: null, error: result.error, fromCache: false, fetchedAt: null }
  }

  const raw = result.data
  const data: WeatherData = {
    location,
    current: {
      temperature: raw.current.temperature_2m,
      weatherCode: raw.current.weathercode,
      windspeed:   raw.current.windspeed_10m,
      time:        raw.current.time,
    },
    hourly: {
      times:        raw.hourly.time.slice(0, 12),
      temperatures: raw.hourly.temperature_2m.slice(0, 12),
    },
  }

  writeCache(CACHE_KEY, data)
  return { data, error: null, fromCache: false, fetchedAt: Date.now() }
}
