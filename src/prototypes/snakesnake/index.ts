import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'snakesnake',
  title: 'SnakeSnake',
  icon: '🐍',
  category: 'Games',
  description: 'Classic snake: eat, grow, and mind the walls. Wild comes next',
  defaultWidth: 520,
  defaultHeight: 560,
  load: () => import('./SnakeSnake').then((m) => ({ default: m.SnakeSnake })),
}

export default manifest
