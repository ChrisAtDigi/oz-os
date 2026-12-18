import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'snake-game',
  title: 'Untitled snake game',
  icon: '🐍',
  category: 'Games',
  description: 'Coming soon: eat dots, grow longer, don’t bite your tail',
  defaultWidth: 420,
  defaultHeight: 520,
  load: () => import('./SnakeGame').then((m) => ({ default: m.SnakeGame })),
}

export default manifest
