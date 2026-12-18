import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-liquid',
  title: 'Liquid distortion',
  icon: '🌊',
  category: 'Hero effect',
  description: 'A headline that ripples like the surface of water while you scroll, and settles when you stop',
  startMaximized: true,
  load: () => import('./LiquidHero').then((m) => ({ default: m.LiquidHero })),
}

export default manifest
