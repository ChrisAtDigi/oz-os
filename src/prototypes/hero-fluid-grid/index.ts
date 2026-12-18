import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-fluid-grid',
  title: 'Fluid grid',
  icon: '🌀',
  category: 'Hero effect',
  description: 'A smoke-like fluid, drawn as a grid of glowing squares, that the cursor stirs',
  startMaximized: true,
  load: () => import('./FluidGridHero').then((m) => ({ default: m.FluidGridHero })),
}

export default manifest
