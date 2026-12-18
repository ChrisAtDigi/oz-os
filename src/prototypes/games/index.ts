import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'games',
  title: 'Games',
  icon: '🎮',
  category: 'System',
  description: 'Every game in OZ, ready to play',
  defaultWidth: 560,
  defaultHeight: 420,
  system: true,
  pinned: true,
  dockOrder: 25,
  load: () => import('./Games').then((m) => ({ default: m.Games })),
}

export default manifest
