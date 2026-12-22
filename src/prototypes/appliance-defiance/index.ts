import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'appliance-defiance',
  title: 'Appliance Defiance',
  icon: '🍞',
  category: 'Games',
  description: 'Hold the garden path against a march of angry toasters',
  defaultWidth: 460,
  defaultHeight: 760,
  pausable: true,
  load: () => import('./ApplianceDefiance').then((m) => ({ default: m.ApplianceDefiance })),
}

export default manifest
