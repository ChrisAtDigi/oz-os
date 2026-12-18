import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { cameraFit, followFit, type FitInput, type FollowInput } from './fit'

/** Every corner of the board's box, projected through a real three.js camera placed as `cameraFit` says. */
function projected(input: FitInput) {
  const fit = cameraFit(input)
  const camera = new THREE.PerspectiveCamera(input.fov, input.viewW / input.viewH, 0.1, 1000)
  camera.position.set(...fit.position)
  camera.lookAt(new THREE.Vector3(...fit.target))
  camera.updateMatrixWorld()
  const points: { x: number; y: number }[] = []
  const hx = input.width / 2
  const hz = input.depth / 2
  for (const x of [-hx, hx])
    for (const z of [-hz, hz])
      for (const y of [input.bottom, input.top]) {
        const p = new THREE.Vector3(x, y, z).project(camera)
        // NDC to CSS pixels, y downwards.
        points.push({ x: ((p.x + 1) / 2) * input.viewW, y: ((1 - p.y) / 2) * input.viewH })
      }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { fit, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

const base = { tilt: 20, fov: 40, bottom: -0.3, top: 0.6, margins: { top: 58, bottom: 140, side: 12 } }
const portrait: FitInput = { ...base, width: 14, depth: 21, viewW: 420, viewH: 760 }
const landscape: FitInput = { ...base, width: 21, depth: 14, viewW: 1400, viewH: 820 }

describe('cameraFit', () => {
  for (const [name, input] of [
    ['portrait', portrait],
    ['landscape', landscape],
  ] as const) {
    it(`shows the whole board inside the margins (${name})`, () => {
      const r = projected(input)
      const slack = 1.5
      expect(r.left).toBeGreaterThanOrEqual(input.margins.side - slack)
      expect(r.right).toBeLessThanOrEqual(input.viewW - input.margins.side + slack)
      expect(r.top).toBeGreaterThanOrEqual(input.margins.top - slack)
      expect(r.bottom).toBeLessThanOrEqual(input.viewH - input.margins.bottom + slack)
    })

    it(`fills the room it has, touching it on at least one axis (${name})`, () => {
      const r = projected(input)
      const usedW = (r.right - r.left) / (input.viewW - 2 * input.margins.side)
      const usedH = (r.bottom - r.top) / (input.viewH - input.margins.top - input.margins.bottom)
      expect(Math.max(usedW, usedH)).toBeGreaterThan(0.97)
    })

    it(`centres the board in the room left between the margins (${name})`, () => {
      const r = projected(input)
      const roomMid = (input.margins.top + input.viewH - input.margins.bottom) / 2
      expect(Math.abs((r.top + r.bottom) / 2 - roomMid)).toBeLessThan(2)
      expect(Math.abs((r.left + r.right) / 2 - input.viewW / 2)).toBeLessThan(1)
    })
  }

  it('leans the camera back by the tilt, looking at the board', () => {
    const { position, target } = cameraFit(portrait)
    const dy = position[1] - target[1]
    const dz = position[2] - target[2]
    expect(THREE.MathUtils.radToDeg(Math.atan2(dz, dy))).toBeCloseTo(20, 5)
    expect(position[0]).toBe(0)
  })

  it('backs off further in a narrow window than a wide one, for the same board', () => {
    const narrow = cameraFit({ ...landscape, viewW: 500, viewH: 820 })
    const wide = cameraFit(landscape)
    expect(narrow.distance).toBeGreaterThan(wide.distance)
  })

  it('copes with margins that leave no room, keeping a finite camera', () => {
    const r = cameraFit({ ...portrait, viewH: 150 })
    expect(Number.isFinite(r.distance)).toBe(true)
    expect(r.distance).toBeGreaterThan(0)
  })
})

/** Where world points land on screen, in CSS pixels (y down), with the camera `followFit` places. */
function followed(input: FollowInput, points: [number, number, number][]) {
  const fit = followFit(input)
  const camera = new THREE.PerspectiveCamera(input.fov, input.viewW / input.viewH, 0.1, 1000)
  camera.position.set(...fit.position)
  camera.lookAt(new THREE.Vector3(...fit.target))
  camera.updateMatrixWorld()
  return points.map(([x, y, z]) => {
    const p = new THREE.Vector3(x, y, z).project(camera)
    return { x: ((p.x + 1) / 2) * input.viewW, y: ((1 - p.y) / 2) * input.viewH }
  })
}

describe('followFit', () => {
  const margins = { top: 58, bottom: 142, side: 12 }
  const tall: FollowInput = { head: [3, 0, -2], viewW: 420, viewH: 760, margins, cells: 13, tilt: 25, fov: 35 }
  const wide: FollowInput = { ...tall, viewW: 1400, viewH: 820, margins: { ...margins, bottom: 14 } }

  for (const [name, input] of [
    ['portrait', tall],
    ['landscape', wide],
  ] as const) {
    it(`puts the head in the middle of the room left between the HUD and the pad (${name})`, () => {
      const [h] = followed(input, [input.head])
      const roomMid = (input.margins.top + input.viewH - input.margins.bottom) / 2
      expect(Math.abs(h.x - input.viewW / 2)).toBeLessThan(1)
      expect(Math.abs(h.y - roomMid)).toBeLessThan(1)
    })

    it(`leans back by the tilt (${name})`, () => {
      const { position, target } = followFit(input)
      expect(THREE.MathUtils.radToDeg(Math.atan2(position[2] - target[2], position[1] - target[1]))).toBeCloseTo(25, 5)
    })
  }

  it('shows about 13 cells across the room in portrait', () => {
    const [x, y, z] = tall.head
    const [l, r] = followed(tall, [
      [x - 6.5, y, z],
      [x + 6.5, y, z],
    ])
    const room = tall.viewW - 2 * margins.side
    expect((r.x - l.x) / room).toBeGreaterThan(0.95)
    expect((r.x - l.x) / room).toBeLessThan(1.05)
  })

  it('shows about 13 cells up the room in landscape, the shorter side', () => {
    const [x, y, z] = wide.head
    const [far, near] = followed(wide, [
      [x, y, z - 6.5],
      [x, y, z + 6.5],
    ])
    const room = wide.viewH - wide.margins.top - wide.margins.bottom
    expect((near.y - far.y) / room).toBeGreaterThan(0.85)
    expect((near.y - far.y) / room).toBeLessThan(1.15)
  })

  it('moves with the head and nothing else', () => {
    const a = followFit(tall)
    const b = followFit({ ...tall, head: [tall.head[0] + 5, 0, tall.head[2] - 2] })
    expect(b.position[0] - a.position[0]).toBeCloseTo(5, 6)
    expect(b.position[2] - a.position[2]).toBeCloseTo(-2, 6)
    expect(b.position[1]).toBeCloseTo(a.position[1], 6)
  })
})
