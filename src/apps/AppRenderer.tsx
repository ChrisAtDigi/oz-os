import { lazy, Suspense } from 'react'

const appMap: Record<string, React.LazyExoticComponent<React.ComponentType<{ windowId: string }>>> = {
  files:         lazy(() => import('./Files/FilesApp').then((m) => ({ default: m.FilesApp }))),
  dashboard:     lazy(() => import('./Dashboard/DashboardApp').then((m) => ({ default: m.DashboardApp }))),
  settings:      lazy(() => import('./Settings/SettingsApp').then((m) => ({ default: m.SettingsApp }))),
  cryptomonitor: lazy(() => import('./CryptoMonitor/CryptoMonitorWindow').then((m) => ({ default: m.CryptoMonitorApp }))),
  weathercenter: lazy(() => import('./WeatherCenter/WeatherCenterWindow').then((m) => ({ default: m.WeatherCenterApp }))),
  countryintel:  lazy(() => import('./CountryIntel/CountryIntelWindow').then((m) => ({ default: m.CountryIntelApp }))),
  globalevents:  lazy(() => import('./GlobalEvents/GlobalEventsWindow').then((m) => ({ default: m.GlobalEventsApp }))),
}

interface Props {
  appId: string
  windowId: string
}

export function AppRenderer({ appId, windowId }: Props) {
  const App = appMap[appId]
  if (!App) {
    return (
      <div style={{ padding: 24, color: 'var(--color-muted)' }}>
        App "{appId}" not found.
      </div>
    )
  }
  return (
    <Suspense fallback={<AppLoader />}>
      <App windowId={windowId} />
    </Suspense>
  )
}

function AppLoader() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      color: 'var(--color-muted)',
      fontSize: 13,
    }}>
      Loading…
    </div>
  )
}
