import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-exploded',
  title: 'Exploded view',
  icon: '📱',
  category: 'Hero effect',
  description: 'Scroll to pull a phone apart into six labelled layers',
  startMaximized: true,
  load: () => import('./ExplodedView').then((m) => ({ default: m.ExplodedView })),
}

export default manifest
