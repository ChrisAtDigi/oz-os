import type { PrototypeProps } from '../manifest'
import { ComingSoon } from '../games/ComingSoon'

export function SnakeGame(_: PrototypeProps) {
  return (
    <ComingSoon
      icon="🐍"
      title="SnakeSnake"
      pitch="Pick Classic for the old phone game, or Wild to slither through a dark cave with only a little light, finding food as you grow."
      notes={["Wild mode is being planned"]}
    />
  )
}
