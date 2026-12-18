import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'motion-lab',
  title: 'Motion Lab',
  icon: '🎬',
  category: 'Motion',
  description: 'Before/after demo cards for micro-interactions, timing and UX laws',
  defaultWidth: 1040,
  defaultHeight: 680,
  pinned: true,
  dockOrder: 20,
  load: () => import('./MotionLab').then((m) => ({ default: m.MotionLab })),
}

export default manifest
