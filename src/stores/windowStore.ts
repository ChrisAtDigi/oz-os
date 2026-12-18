import { create } from 'zustand'

export type WindowState = 'normal' | 'minimized' | 'maximized'

export interface WindowInstance {
  id: string
  appId: string
  title: string
  x: number
  y: number
  width: number
  height: number
  zIndex: number
  state: WindowState
  focused: boolean
}

interface WindowStoreState {
  windows: WindowInstance[]
  nextZIndex: number
  openWindow: (app: { appId: string; title: string; width?: number; height?: number }) => string
  closeWindow: (id: string) => void
  focusWindow: (id: string) => void
  moveWindow: (id: string, x: number, y: number) => void
  resizeWindow: (id: string, width: number, height: number) => void
  setWindowState: (id: string, state: WindowState) => void
}

export const useWindowStore = create<WindowStoreState>((set, get) => ({
  windows: [],
  nextZIndex: 10,

  openWindow: ({ appId, title, width = 700, height = 480 }) => {
    const id = `${appId}-${Date.now()}`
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
          y: 60 + offset,
          width,
          height,
          zIndex: nextZIndex,
          state: 'normal',
          focused: true,
        },
      ],
      nextZIndex: nextZIndex + 1,
    }))
    return id
  },

  closeWindow: (id) =>
    set((s) => ({ windows: s.windows.filter((w) => w.id !== id) })),

  focusWindow: (id) =>
    set((s) => {
      const nextZ = s.nextZIndex
      return {
        windows: s.windows.map((w) =>
          w.id === id
            ? { ...w, focused: true, zIndex: nextZ }
            : { ...w, focused: false }
        ),
        nextZIndex: nextZ + 1,
      }
    }),

  moveWindow: (id, x, y) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, x, y } : w)),
    })),

  resizeWindow: (id, width, height) =>
    set((s) => ({
      windows: s.windows.map((w) =>
        w.id === id ? { ...w, width, height } : w
      ),
    })),

  setWindowState: (id, state) =>
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, state } : w)),
    })),
}))
