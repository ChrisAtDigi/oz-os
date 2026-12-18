import { Component, Suspense, lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import { registry, type PrototypeProps } from '../../prototypes/registry'

type LazyPrototype = LazyExoticComponent<ComponentType<PrototypeProps>>

const cache = new Map<string, LazyPrototype>()

function getComponent(id: string): LazyPrototype | null {
  const manifest = registry.byId[id]
  if (!manifest) return null
  let component = cache.get(id)
  if (!component) {
    component = lazy(manifest.load)
    cache.set(id, component)
  }
  return component
}

interface Props {
  appId: string
  windowId: string
}

export function PrototypeRenderer({ appId, windowId }: Props) {
  const Prototype = getComponent(appId)
  if (!Prototype) {
    return <Message>Prototype "{appId}" is not registered.</Message>
  }
  return (
    <CrashBoundary>
      <Suspense fallback={<Message>Loading…</Message>}>
        <Prototype windowId={windowId} />
      </Suspense>
    </CrashBoundary>
  )
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: 24,
        textAlign: 'center',
        color: 'var(--color-muted)',
        fontSize: 13,
      }}
    >
      {children}
    </div>
  )
}

/** A broken prototype should take down its own window, not the desktop. */
class CrashBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return <Message>This prototype crashed: {this.state.error.message}</Message>
    }
    return this.props.children
  }
}
