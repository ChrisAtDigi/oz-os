import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'launcher',
  title: 'Prototypes',
  icon: '🧪',
  category: 'System',
  description: 'Browse and open every prototype',
  defaultWidth: 820,
  defaultHeight: 560,
  system: true,
  pinned: true,
  dockOrder: 10,
  load: () => import('./Launcher').then((m) => ({ default: m.Launcher })),
}

export default manifest
