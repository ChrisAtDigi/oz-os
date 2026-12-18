import { SegmentedControl } from '../pill-glide/SegmentedControl'
import type { CardManifest, DemoProps } from '../types'

const OPTIONS = ['List', 'Board', 'Calendar']

function EaseInOut({ crafted }: DemoProps) {
  return <SegmentedControl options={OPTIONS} motionStyle={crafted ? 'glide' : 'linear'} label="View" />
}

const card: CardManifest = {
  id: 'ease-in-out',
  entries: [{ number: '3.9', section: 'timing' }],
  title: 'Ease-in-out for on-screen moves',
  principle: 'Something moving between two on-screen places speeds up, then slows down. Linear looks mechanical.',
  before: 'Linear',
  after: 'Ease-in-out',
  // Follows the global --dur-base and --ease-in-out tokens.
  Demo: EaseInOut,
}

export default card
