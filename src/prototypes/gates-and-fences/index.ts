import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'gates-and-fences',
  title: 'Gates and Fences',
  icon: '🐑',
  category: 'Games',
  description: 'Coming soon: walk the paddock and fence off the most pens',
  defaultWidth: 420,
  defaultHeight: 520,
  load: () => import('./GatesAndFences').then((m) => ({ default: m.GatesAndFences })),
}

export default manifest
