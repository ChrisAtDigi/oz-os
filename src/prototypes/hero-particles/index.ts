import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'hero-particles',
  title: 'Particle portrait',
  icon: '✨',
  category: 'Hero effect',
  description: 'A portrait made of thousands of 3D points that part around the cursor',
  startMaximized: true,
  load: () => import('./ParticlePortrait').then((m) => ({ default: m.ParticlePortrait })),
}

export default manifest
