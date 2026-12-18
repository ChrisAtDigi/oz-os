import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-magnetic-type',
  title: 'Magnetic type',
  icon: '🧲',
  category: 'Hero effect',
  description: 'Letters of the headline push away from the cursor, then spring back into place',
  startMaximized: true,
  load: () => import('./MagneticTypeHero').then((m) => ({ default: m.MagneticTypeHero })),
}

export default manifest
