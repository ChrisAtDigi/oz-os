import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'snakesnake',
  title: 'SnakeSnake',
  icon: '🐍',
  category: 'Games',
  description: 'Coming soon: Classic or Wild. Eat, grow, and find your way through the dark',
  defaultWidth: 420,
  defaultHeight: 520,
  load: () => import('./SnakeGame').then((m) => ({ default: m.SnakeGame })),
}

export default manifest
