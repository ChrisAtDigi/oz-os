import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'tuning',
  title: 'Tuning',
  icon: '🎛️',
  category: 'System',
  description: 'Tune the global motion tokens live',
  defaultWidth: 340,
  defaultHeight: 560,
  system: true,
  pinned: true,
  dockOrder: 30,
  load: () => import('./TuningPanel').then((m) => ({ default: m.TuningPanel })),
}

export default manifest
