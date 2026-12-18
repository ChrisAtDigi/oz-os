import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'settings',
  title: 'Settings',
  icon: '⚙️',
  category: 'System',
  description: 'Themes, vibes and system options',
  defaultWidth: 640,
  defaultHeight: 480,
  system: true,
  pinned: true,
  dockOrder: 90,
  load: () => import('./SettingsApp').then((m) => ({ default: m.SettingsApp })),
}

export default manifest
