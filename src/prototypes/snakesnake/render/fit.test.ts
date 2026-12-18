import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { cameraFit, type FitInput } from './fit'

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
