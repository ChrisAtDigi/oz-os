import type { CardManifest, DemoProps } from '../types'
import { SegmentedControl } from './SegmentedControl'

const OPTIONS = ['Day', 'Week', 'Month', 'Year']

function PillGlide({ crafted }: DemoProps) {
  return <SegmentedControl options={OPTIONS} motionStyle={crafted ? 'glide' : 'jump'} label="Range" />
}

const card: CardManifest = {
  id: 'pill-glide',
  entries: [{ number: '2.4', section: 'micro' }],
  title: 'Tap pill glide',
  principle: 'One shared highlight slides between options instead of jumping.',
  before: 'Highlight jumps',
  after: 'Highlight glides',
  // No values of its own: it uses the global base duration and ease-in-out.
  Demo: PillGlide,
}

export default card
