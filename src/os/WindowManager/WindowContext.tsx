import { createContext, useContext } from 'react'

export interface WindowFrame {
  windowId: string
  /** Width of the window's content area in CSS pixels. */
  width: number
  /** Height of the window's content area in CSS pixels. */
  height: number
  /** False while minimised. Animation loops must pause when this is false. */
  visible: boolean
  focused: boolean
}

const fallback: WindowFrame = { windowId: '', width: 0, height: 0, visible: true, focused: true }

export const WindowFrameContext = createContext<WindowFrame>(fallback)

/**
 * The window a prototype is running in. Prototypes should size themselves
 * against this (or CSS container queries on the `oz-window` container), never
 * against the browser viewport.
 */
export function useWindowFrame(): WindowFrame {
  return useContext(WindowFrameContext)
}
