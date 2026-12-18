import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'crypto-monitor',
  title: 'Crypto Monitor',
  icon: '₿',
  category: 'Data',
  description: 'Live crypto prices from Coinlayer and CoinGecko',
  defaultWidth: 680,
  defaultHeight: 520,
  load: () => import('./CryptoMonitorWindow').then((m) => ({ default: m.CryptoMonitorApp })),
}

export default manifest
