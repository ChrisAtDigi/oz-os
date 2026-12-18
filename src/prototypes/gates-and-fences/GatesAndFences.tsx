import type { PrototypeProps } from '../manifest'
import { ComingSoon } from '../games/ComingSoon'

export function GatesAndFences(_: PrototypeProps) {
  return (
    <ComingSoon
      icon="🐑"
      title="Gates and Fences"
      pitch="Take turns walking a little farmer round the paddock, building fences to close off pens. Close a pen and it's yours."
      notes={['Play against the computer or a second player', 'Turn rules are still being planned']}
    />
  )
}
