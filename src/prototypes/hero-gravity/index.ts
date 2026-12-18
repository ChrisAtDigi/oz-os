import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-gravity',
  title: 'Gravity headline',
  icon: '🪨',
  category: 'Hero effect',
  description: 'Heavy letters fall, tumble and pile up; push, grab and throw them with the cursor',
  startMaximized: true,
  load: () => import('./GravityHero').then((m) => ({ default: m.GravityHero })),
}

export default manifest
