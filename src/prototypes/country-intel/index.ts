import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'country-intel',
  title: 'Country Intel',
  icon: '🌍',
  category: 'Data',
  description: 'Browse and search countries from REST Countries',
  defaultWidth: 720,
  defaultHeight: 520,
  load: () => import('./CountryIntelWindow').then((m) => ({ default: m.CountryIntelApp })),
}

export default manifest
