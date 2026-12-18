/**
 * Where the camera goes to show the whole board, tilted a little, as large
 * as the window allows while keeping clear of the HUD and the arrow pad.
 * Pure: no three.js, so it is tested on its own.
 */

export interface FitInput {
  /** The board's size across (x) and from far to near edge (z), walls included, centred on the origin. */
  width: number
  depth: number
  /** Lowest and highest points to keep in view (y). */
  bottom: number
  top: number
  /** The view, in CSS pixels. */
  viewW: number
  viewH: number
  /** Room to keep clear at the window's edges, in CSS pixels. */
  margins: { top: number; bottom: number; side: number }
  /** Degrees the camera leans from straight overhead, towards the player (+z). */
  tilt: number
  /** Vertical field of view, in degrees. */
  fov: number
}

export interface Fit {
  /** How far the camera stands from what it looks at. */
  distance: number
  position: [number, number, number]
  target: [number, number, number]
}

/** The least share of the view the board is given when the margins would leave less. */
const MIN_ROOM = 0.25

export function cameraFit(input: FitInput): Fit {
  const { width, depth, bottom, top, viewW, viewH, margins } = input
  const tilt = (input.tilt * Math.PI) / 180
  const tanV = Math.tan((input.fov * Math.PI) / 360)
  const tanH = tanV * (viewW / viewH)

  // From what the camera looks at towards the camera, and the camera's up, both in the y–z plane.
  const oy = Math.cos(tilt)
  const oz = Math.sin(tilt)
  const uy = Math.sin(tilt)
  const uz = -Math.cos(tilt)

  // The room left, in normalised device units (-1 to 1, y up), never squeezed to nothing.
  const roomW = Math.max(MIN_ROOM * 2, 2 - (4 * margins.side) / viewW)
  const roomH = Math.max(MIN_ROOM * 2, 2 - (2 * (margins.top + margins.bottom)) / viewH)
  const lowest = -1 + (2 * margins.bottom) / viewH
  const roomMid = Math.min(1 - roomH / 2, Math.max(-1 + roomH / 2, lowest + roomH / 2))

  const corners: [number, number, number][] = []
  for (const x of [-width / 2, width / 2])
    for (const y of [bottom, top]) for (const z of [-depth / 2, depth / 2]) corners.push([x, y, z])

  /** The projected extent of the board with the camera `d` away and panned `pan` along its up. */
  function extent(d: number, pan: number) {
    const cy = oy * d + uy * pan
    const cz = oz * d + uz * pan
    let xMax = 0
    let yLo = Infinity
    let yHi = -Infinity
    for (const [x, y, z] of corners) {
      const ry = y - cy
      const rz = z - cz
      const ahead = -(ry * oy + rz * oz)
      if (ahead <= 1e-6) return null
      xMax = Math.max(xMax, Math.abs(x) / (ahead * tanH))
      const sy = (ry * uy + rz * uz) / (ahead * tanV)
      yLo = Math.min(yLo, sy)
      yHi = Math.max(yHi, sy)
    }
    return { xMax, yLo, yHi }
  }

  /** The pan that centres the board in the room, at distance `d`. */
  function centred(d: number): number {
    let pan = 0
    for (let i = 0; i < 6; i++) {
      const e = extent(d, pan)
      if (!e) return pan
      pan += ((e.yLo + e.yHi) / 2 - roomMid) * d * tanV
    }
    return pan
  }

  const fits = (d: number) => {
    const e = extent(d, centred(d))
    return e !== null && e.xMax * 2 <= roomW && e.yHi - e.yLo <= roomH
  }

  let far = 1
  while (!fits(far) && far < 1e6) far *= 2
  let near = far / 2
  for (let i = 0; i < 40; i++) {
    const mid = (near + far) / 2
    if (fits(mid)) far = mid
    else near = mid
  }

  const distance = far
  const pan = centred(distance)
  const target: [number, number, number] = [0, uy * pan, uz * pan]
  return {
    distance,
    position: [0, target[1] + oy * distance, target[2] + oz * distance],
    target,
  }
}

export interface FollowInput {
  /** The point to follow (the head as drawn), in world units. */
  head: [number, number, number]
  /** The view, in CSS pixels. */
  viewW: number
  viewH: number
  /** Room to keep clear at the window's edges, in CSS pixels; the head sits in the middle of what is left. */
  margins: { top: number; bottom: number; side: number }
  /** Cells to show across the shorter side of that room. */
  cells: number
  /** Degrees the camera leans from straight overhead, towards the player (+z). */
  tilt: number
  /** Vertical field of view, in degrees. */
  fov: number
}

/**
 * Wild's following camera: tilted a little, far enough back that about
 * `cells` cells span the shorter side of the room between the HUD and the
 * pad, with the head in the middle of that room.
 */
export function followFit(input: FollowInput): Fit {
  const { head, viewW, viewH, margins, cells } = input
  const tilt = (input.tilt * Math.PI) / 180
  const tanV = Math.tan((input.fov * Math.PI) / 360)
  const oy = Math.cos(tilt)
  const oz = Math.sin(tilt)
  const uy = Math.sin(tilt)
  const uz = -Math.cos(tilt)

  const roomW = Math.max(viewW * MIN_ROOM, viewW - 2 * margins.side)
  const roomH = Math.max(viewH * MIN_ROOM, viewH - margins.top - margins.bottom)
  const distance = (cells * viewH) / (2 * tanV * Math.min(roomW, roomH))

  // The room's middle in normalised device units (y up): the head is panned there.
  const roomMid = Math.min(0.75, Math.max(-0.75, (margins.bottom - margins.top) / viewH))
  const pan = -roomMid * distance * tanV
  const target: [number, number, number] = [head[0], head[1] + uy * pan, head[2] + uz * pan]
  return {
    distance,
    position: [target[0], target[1] + oy * distance, target[2] + oz * distance],
    target,
  }
}
