import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'gates-and-fences',
  title: 'Gates and Fences',
  icon: '🐑',
  category: 'Games',
  description: 'Fence off pens and win the most animals.',
  defaultWidth: 420,
  defaultHeight: 640,
  pausable: true,
  load: () => import('./GatesAndFences').then((m) => ({ default: m.GatesAndFences })),
}

export default manifest
