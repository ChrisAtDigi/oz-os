import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'snakesnake',
  title: 'SnakeSnake',
  icon: '🐍',
  category: 'Games',
  description: 'Classic snake, or Wild: glow your way through dark caves',
  defaultWidth: 520,
  defaultHeight: 560,
  pausable: true,
  load: () => import('./SnakeSnake').then((m) => ({ default: m.SnakeSnake })),
}

export default manifest
