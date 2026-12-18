import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'global-events',
  title: 'Global Events',
  icon: '🌋',
  category: 'Data',
  description: 'Recent earthquakes from the USGS feed',
  defaultWidth: 680,
  defaultHeight: 560,
  load: () => import('./GlobalEventsWindow').then((m) => ({ default: m.GlobalEventsApp })),
}

export default manifest
