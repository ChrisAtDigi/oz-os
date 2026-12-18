import type { PrototypeManifest } from '../manifest'

const manifest: PrototypeManifest = {
  id: 'colour-tool',
  title: 'Colour Tool',
  icon: '🎨',
  category: 'Design tools',
  description: 'Pick one colour; get Accent, Light and Dark by the golden ratio',
  defaultWidth: 980,
  defaultHeight: 660,
  load: () => import('./ColourTool').then((m) => ({ default: m.ColourTool })),
}

export default manifest
