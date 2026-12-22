import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'arrow-word',
  title: 'Arrow Word',
  icon: '🔤',
  category: 'Games',
  description: 'Arrow-word puzzles with picture clues: race a friend by sharing a code',
  defaultWidth: 420,
  defaultHeight: 820,
  pausable: true,
  load: () => import('./ArrowWord').then((m) => ({ default: m.ArrowWord })),
}

export default manifest
