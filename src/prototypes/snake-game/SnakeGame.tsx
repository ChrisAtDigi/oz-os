import type { PrototypeProps } from '../manifest'
import { ComingSoon } from '../games/ComingSoon'

export function SnakeGame(_: PrototypeProps) {
  return (
    <ComingSoon
      icon="🐍"
      title="Untitled snake game"
      pitch="Start as a short snake and wind your way round the area, eating dots to grow longer, in the same chunky hand-drawn style as our other games."
      notes={['Name, look and rules are still being planned']}
    />
  )
}
