import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-dither',
  title: 'Dither explosion',
  icon: '💥',
  category: 'Hero effect',
  description: 'A dithered sphere bursts outward into streaks of noise as you scroll',
  startMaximized: true,
  load: () => import('./DitherHero').then((m) => ({ default: m.DitherHero })),
}

export default manifest
