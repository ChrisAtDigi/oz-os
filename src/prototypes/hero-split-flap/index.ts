import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-split-flap',
  title: 'Split-flap headline',
  icon: '🛫',
  category: 'Hero effect',
  description: 'An airport departure board flips its way to "We make WEBSITES", then on to other words',
  startMaximized: true,
  load: () => import('./SplitFlapHero').then((m) => ({ default: m.SplitFlapHero })),
}

export default manifest
