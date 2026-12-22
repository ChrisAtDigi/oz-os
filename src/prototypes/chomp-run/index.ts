import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'chomp-run',
  title: 'Chomp Run',
  icon: '🪙',
  category: 'Games',
  description: 'Roll through a maze for coins and find the portal door before it caves in',
  defaultWidth: 420,
  defaultHeight: 760,
  pausable: true,
  load: () => import('./ChompRun').then((m) => ({ default: m.ChompRun })),
}

export default manifest
