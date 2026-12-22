import { create } from 'zustand'
import type { Rect } from '../os/WindowManager/geometry'

export type WindowState = 'normal' | 'minimized' | 'maximized'

export interface WindowInstance {
  id: string
  /** The prototype this window shows. */
  appId: string
  title: string
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  state: WindowState
  /** The state to return to when un-minimised. */
  restoreState: 'normal' | 'maximized'
  focused: boolean
  /** Goes up by one each time the shell asks the prototype to pause (the tablet nav bar's Pause). */
  pauseSignal: number
}

interface OpenOptions {
  appId: string
  title: string
  width?: number
  height?: number
  state?: 'normal' | 'maximized'
}

interface WindowStoreState {
  windows: WindowInstance[]
  nextZIndex: number
  openWindow: (options: OpenOptions) => string
  closeWindow: (id: string) => void
  focusWindow: (id: string) => void
  setWindowRect: (id: string, rect: Rect) => void
  setWindowState: (id: string, state: WindowState) => void
  /** Bring a minimised window back in the state it was minimised from. */
  restoreWindow: (id: string) => void
  /** Tablet Back: close the window on top and bring forward the one used before it. */
  goBack: () => void
  /** Tablet Home: minimise everything and show the desktop. */
  goHome: () => void
  /** Entering tablet mode: every window shows full screen, now or when restored. */
  maximizeAll: () => void
  /** Ask a prototype to pause; it watches `pauseSignal` through its window frame. */
  requestPause: (id: string) => void
}

/** The showing (not minimised) window on top, if any. */
function topShowing(windows: WindowInstance[]): WindowInstance | undefined {
  return windows
    .filter((w) => w.state !== 'minimized')
    .reduce<WindowInstance | undefined>((top, w) => (!top || w.zIndex > top.zIndex ? w : top), undefined)
}

let counter = 0

export const useWindowStore = create<WindowStoreState>((set, get) => ({
  windows: [],
  nextZIndex: 10,

  openWindow: ({ appId, title, width = 700, height = 480, state = 'normal' }) => {
    counter += 1
    const id = `${appId}-${counter}`
    const { nextZIndex, windows } = get()
    // Cascade new windows slightly offset
    const offset = (windows.length % 8) * 24
    set((s) => ({
      windows: [
        ...s.windows.map((w) => ({ ...w, focused: false })),
        {
          id,
          appId,
          title,
          x: 80 + offset,
          y: 40 + offset,
          width,
          height,
          zIndex: nextZIndex,
          state,
          restoreState: state,
          focused: true,
          pauseSignal: 0,
        },
      ],
      nextZIndex: nextZIndex + 1,
    }))
    return id
  },

  closeWindow: (id) => set((s) => ({ windows: s.windows.filter((w) => w.id !== id) })),

  focusWindow: (id) =>
    set((s) => {
      const target = s.windows.find((w) => w.id === id)
      if (!target) return s
      const isTop = s.windows.every((w) => w.id === id || w.zIndex < target.zIndex)
      if (target.focused && isTop) return s
      const nextZ = s.nextZIndex
      return {
        windows: s.windows.map((w) =>
          w.id === id ? { ...w, focused: true, zIndex: nextZ } : { ...w, focused: false }
        ),
        nextZIndex: nextZ + 1,
      }
    }),

  setWindowRect: (id, rect) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, ...rect } : w)),
    })),

  setWindowState: (id, state) =>
    set((s) => ({
      windows: s.windows.map((w) => {
        if (w.id !== id) return w
        if (state === 'minimized') {
          return {
            ...w,
            state,
            focused: false,
            restoreState: w.state === 'minimized' ? w.restoreState : w.state,
          }
        }
        return { ...w, state, restoreState: state }
      }),
    })),

  restoreWindow: (id) =>
    set((s) => ({
      windows: s.windows.map((w) =>
        w.id === id && w.state === 'minimized' ? { ...w, state: w.restoreState } : w
      ),
    })),

  goBack: () =>
    set((s) => {
      const top = topShowing(s.windows)
      if (!top) return s
      const rest = s.windows.filter((w) => w.id !== top.id)
      const next = topShowing(rest)
      return { windows: rest.map((w) => ({ ...w, focused: w.id === next?.id })) }
    }),

  goHome: () =>
    set((s) => ({
      windows: s.windows.map((w) => ({
        ...w,
        state: 'minimized',
        focused: false,
        restoreState: w.state === 'minimized' ? w.restoreState : w.state,
      })),
    })),

  maximizeAll: () =>
    set((s) => ({
      windows: s.windows.map((w) =>
        w.state === 'minimized'
          ? { ...w, restoreState: 'maximized' }
          : { ...w, state: 'maximized', restoreState: 'maximized' }
      ),
    })),

  requestPause: (id) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, pauseSignal: w.pauseSignal + 1 } : w)),
    })),
}))
