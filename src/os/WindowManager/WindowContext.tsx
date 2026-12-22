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
  /**
   * Goes up by one each time the shell asks the prototype to pause (the
   * tablet nav bar's Pause). Games pause when it changes; it starts at 0.
   */
  pauseSignal: number
}

const fallback: WindowFrame = { windowId: '', width: 0, height: 0, visible: true, focused: true, pauseSignal: 0 }

export const WindowFrameContext = createContext<WindowFrame>(fallback)

/**
 * The window a prototype is running in. Prototypes should size themselves
 * against this (or CSS container queries on the `oz-window` container), never
 * against the browser viewport.
 */
export function useWindowFrame(): WindowFrame {
  return useContext(WindowFrameContext)
}
