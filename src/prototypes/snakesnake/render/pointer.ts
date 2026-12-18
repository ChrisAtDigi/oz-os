/**
 * Two small pure helpers for the way down: where the arrow pointing to an
 * open crack off screen sits, and how far each segment has been pulled into
 * the crack during the squeeze.
 */

/** Room kept clear round the picture (the HUD above, the pad below), in CSS pixels. */
export interface Room {
  top: number
  bottom: number
  side: number
}

/**
 * Where the edge arrow sits and which way it points (radians, 0 = right,
 * y grows downwards), or null while `point` (the crack, in CSS pixels on the
 * view, `behind` when it lies behind the camera) is inside the room. The arrow
 * sits `radius` inside the room's edge, on the line from the room's middle
 * towards the crack.
 */
export function edgePointer(
  point: { x: number; y: number; behind: boolean },
  view: { width: number; height: number },
  room: Room,
  radius: number
): { x: number; y: number; angle: number } | null {
  const left = room.side
  const right = view.width - room.side
  const top = room.top
  const bottom = view.height - room.bottom
  if (!point.behind && point.x >= left && point.x <= right && point.y >= top && point.y <= bottom) return null
  const cx = (left + right) / 2
  const cy = (top + bottom) / 2
  const halfW = Math.max(0, (right - left) / 2 - radius)
  const halfH = Math.max(0, (bottom - top) / 2 - radius)
  let dx = point.x - cx
  let dy = point.y - cy
  // Behind the camera the projection is mirrored: point the other way.
  if (point.behind) {
    dx = -dx
    dy = -dy
  }
  if (dx === 0 && dy === 0) dy = -1
  const t = Math.min(dx !== 0 ? halfW / Math.abs(dx) : Infinity, dy !== 0 ? halfH / Math.abs(dy) : Infinity)
  return { x: cx + dx * t, y: cy + dy * t, angle: Math.atan2(dy, dx) }
}

/** How much later the tail goes into the crack than the head, as a share of the squeeze. */
const LAG = 0.6

/** How far segment `i` of `n` is pulled into the crack, 0 to 1, `k` of the way through the squeeze: head first, tail last. */
export function squeezePull(i: number, n: number, k: number): number {
  const t = k * (1 + LAG) - (LAG * i) / Math.max(1, n - 1)
  return Math.min(1, Math.max(0, t))
}
