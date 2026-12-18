import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'weather-center',
  title: 'Weather Center',
  icon: '🌤',
  category: 'Data',
  description: 'Current weather and a 12-hour outlook from Open-Meteo',
  defaultWidth: 600,
  defaultHeight: 480,
  load: () => import('./WeatherCenterWindow').then((m) => ({ default: m.WeatherCenterApp })),
}

export default manifest
