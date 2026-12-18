export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

export type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

export const RESIZE_DIRS: ResizeDir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']

export const MIN_WINDOW: Size = { width: 320, height: 220 }

/** How much of a window must stay reachable when dragged towards an edge. */
const KEEP_VISIBLE = 80

/**
 * Resize `start` by dragging the given edge or corner by (dx, dy).
 * The opposite edge stays put, the size never goes below `min`, and the top
 * edge never goes above the workspace (y = 0), where the title bar would be
 * hidden under the system bar.
 */
export function resizeRect(start: Rect, dir: ResizeDir, dx: number, dy: number, min: Size = MIN_WINDOW): Rect {
  let { x, y, width, height } = start

  if (dir.includes('e')) {
    width = Math.max(min.width, start.width + dx)
  }
  if (dir.includes('w')) {
    width = Math.max(min.width, start.width - dx)
    x = start.x + start.width - width
  }
  if (dir.includes('s')) {
    height = Math.max(min.height, start.height + dy)
  }
  if (dir.includes('n')) {
    const bottom = start.y + start.height
    height = Math.max(min.height, start.height - dy)
    y = bottom - height
    if (y < 0) {
      y = 0
      height = bottom
    }
  }

  return { x, y, width, height }
}

/**
 * Move `start` by (dx, dy), keeping the title bar inside the workspace:
 * never above the top, and never so far off a side or the bottom that it
 * cannot be grabbed again.
 */
export function moveRect(start: Rect, dx: number, dy: number, workspace?: Size): Rect {
  let x = start.x + dx
  let y = Math.max(0, start.y + dy)
  if (workspace) {
    x = Math.min(workspace.width - KEEP_VISIBLE, Math.max(KEEP_VISIBLE - start.width, x))
    y = Math.min(Math.max(0, workspace.height - KEEP_VISIBLE), y)
  }
  return { ...start, x, y }
}

/** Shrink a requested size so a new window fits inside the workspace. */
export function fitSize(wanted: Size, workspace: Size, margin = 24): Size {
  return {
    width: Math.max(MIN_WINDOW.width, Math.min(wanted.width, workspace.width - margin * 2)),
    height: Math.max(MIN_WINDOW.height, Math.min(wanted.height, workspace.height - margin * 2)),
  }
}
