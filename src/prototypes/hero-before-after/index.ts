import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-before-after',
  title: 'Before/after hero',
  icon: '🌗',
  category: 'Hero effect',
  description: 'Drag a divider to wipe between a light serif hero and a dark gradient-orb hero',
  startMaximized: true,
  load: () => import('./BeforeAfterHero').then((m) => ({ default: m.BeforeAfterHero })),
}

export default manifest
