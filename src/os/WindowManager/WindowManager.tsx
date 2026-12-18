import { AnimatePresence } from 'framer-motion'
import { useWindowStore } from '../../stores/windowStore'
import { Window } from './Window'
import { PrototypeRenderer } from './PrototypeRenderer'

export function WindowManager() {
  const { windows } = useWindowStore()

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <AnimatePresence>
        {windows.map((win) => (
          <Window key={win.id} window={win}>
            <PrototypeRenderer appId={win.appId} windowId={win.id} />
          </Window>
        ))}
      </AnimatePresence>
    </div>
  )
}
