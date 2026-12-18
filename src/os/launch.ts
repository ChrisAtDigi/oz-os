import { registry } from '../prototypes/registry'
import { useWindowStore } from '../stores/windowStore'
import { fitSize } from './WindowManager/geometry'

function workspaceSize() {
  const el = document.querySelector<HTMLElement>('[data-oz-workspace]')
  return {
    width: el?.clientWidth ?? window.innerWidth,
    // Leave room for the dock, which floats over the bottom of the workspace.
    height: (el?.clientHeight ?? window.innerHeight) - 80,
  }
}

/**
 * Open a prototype by id. If it is already open, bring that window forward
 * (restoring it if minimised) rather than opening a second copy.
 */
export function launchPrototype(id: string): void {
  const manifest = registry.byId[id]
  if (!manifest) {
    console.warn(`[oz] No prototype registered with id "${id}"`)
    return
  }

  const store = useWindowStore.getState()
  const existing = store.windows.find((w) => w.appId === id)
  if (existing) {
    store.restoreWindow(existing.id)
    store.focusWindow(existing.id)
    return
  }

  const size = fitSize(
    { width: manifest.defaultWidth ?? 700, height: manifest.defaultHeight ?? 480 },
    workspaceSize()
  )
  store.openWindow({
    appId: manifest.id,
    title: manifest.title,
    width: size.width,
    height: size.height,
    state: manifest.startMaximized ? 'maximized' : 'normal',
  })
}
