/**
 * The six parts of the phone, front to back. Kept free of three.js so the
 * Motion Lab card can list them without loading the 3D code.
 */
export interface LayerInfo {
  id: string
  name: string
  detail: string
  /** A flat colour standing in for the part in 2D previews. */
  swatch: string
}

export const LAYERS: readonly LayerInfo[] = [
  { id: 'glass', name: 'Sapphire glass', detail: 'Scratch-resistant cover', swatch: '#a9d4ff' },
  { id: 'display', name: 'OLED display', detail: '6.3-inch panel', swatch: '#ff4f7b' },
  { id: 'frame', name: 'Titanium frame', detail: 'One machined band', swatch: '#b5b0a6' },
  { id: 'battery', name: 'Battery', detail: '4 820 mAh cell', swatch: '#2b2f37' },
  { id: 'board', name: 'Logic board', detail: 'Processor and radios', swatch: '#17694c' },
  { id: 'back', name: 'Ceramic back', detail: 'Matte, charges wirelessly', swatch: '#ece7df' },
]
