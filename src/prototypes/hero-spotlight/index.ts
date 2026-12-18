import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-spotlight',
  title: 'Spotlight reveal',
  icon: '🔦',
  category: 'Hero effect',
  description: 'The cursor is a torch that reveals the blueprint hidden under a product; click to lock the beam in place',
  startMaximized: true,
  load: () => import('./SpotlightHero').then((m) => ({ default: m.SpotlightHero })),
}

export default manifest
