import * as THREE from 'three'
import { addOutlines, flatMaterial } from '../../appliance-defiance/render/parts'
import { blinkOn, onTwos } from '../../appliance-defiance/render/timing'
import type { GameState } from '../sim/types'

/**
 * What the snake eats: a small dark dot that pulses, and the bonus critter,
 * a little beetle of our own with pale spots, scuttling on the spot and
 * blinking as its time runs out.
 */

export const FOOD_COLOURS = {
  ink: 0x24301a,
  spot: 0xeef3c4,
}

const FPS = 12
const DOT = { size: 0.44, pulse: 0.12, pulseReduced: 0.05, rate: 1.4 }
/** The critter blinks in its last few ticks: toggles a second, normal and under reduced motion (at most 3 flashes a second). */
const BLINK = { ticks: 8, rate: 8, rateReduced: 3 }

export interface FoodModels {
  group: THREE.Group
  resize(w: number, h: number): void
  update(state: GameState, now: number, reduced: boolean): void
  /** Whether the bonus critter showed in the last update (it blinks off the on-twos beat). */
  critterShown(): boolean
  dispose(): void
}

export function createFood(): FoodModels {
  const group = new THREE.Group()
  const geometries: THREE.BufferGeometry[] = []
  const own = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const inkMaterial = flatMaterial(FOOD_COLOURS.ink)
  const spotMaterial = flatMaterial(FOOD_COLOURS.spot)

  // The dot: a small block, its origin on the board.
  const dot = new THREE.Group()
  const dotBlock = new THREE.Mesh(own(new THREE.BoxGeometry(DOT.size, DOT.size, DOT.size).translate(0, DOT.size / 2, 0)), inkMaterial)
  dot.add(dotBlock)
  addOutlines(dot)
  group.add(dot)

  // The critter, built facing the player (+z) so its face reads.
  const critter = new THREE.Group()
  const bodyGroup = new THREE.Group()
  critter.add(bodyGroup)
  const shell = new THREE.Mesh(own(new THREE.BoxGeometry(0.6, 0.3, 0.58)), inkMaterial)
  shell.position.y = 0.27
  bodyGroup.add(shell)
  const bug = new THREE.Mesh(own(new THREE.BoxGeometry(0.34, 0.22, 0.2)), inkMaterial)
  bug.position.set(0, 0.24, 0.36)
  bodyGroup.add(bug)
  // Pale spots on the back and two eyes on the head.
  const spotGeometry = own(new THREE.BoxGeometry(0.14, 0.03, 0.14))
  for (const [x, z] of [
    [-0.15, -0.1],
    [0.15, -0.1],
    [0, 0.1],
  ]) {
    const spot = new THREE.Mesh(spotGeometry, spotMaterial)
    spot.position.set(x, 0.43, z)
    bodyGroup.add(spot)
  }
  const eyeGeometry = own(new THREE.BoxGeometry(0.08, 0.08, 0.04))
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeometry, spotMaterial)
    eye.position.set(side * 0.08, 0.28, 0.47)
    bodyGroup.add(eye)
  }
  // Two feelers.
  const feelerGeometry = own(new THREE.BoxGeometry(0.04, 0.04, 0.26).translate(0, 0, 0.13))
  const feelers: THREE.Mesh[] = []
  for (const side of [-1, 1]) {
    const feeler = new THREE.Mesh(feelerGeometry, inkMaterial)
    feeler.position.set(side * 0.1, 0.33, 0.42)
    feeler.rotation.set(-0.6, side * 0.45, 0)
    bodyGroup.add(feeler)
    feelers.push(feeler)
  }
  // Six legs, three a side, swinging in two sets as it scuttles.
  const legGeometry = own(new THREE.BoxGeometry(0.24, 0.05, 0.05).translate(0.12, 0, 0))
  const legs: { mesh: THREE.Mesh; set: number; side: number }[] = []
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const mesh = new THREE.Mesh(legGeometry, inkMaterial)
      mesh.position.set(side * 0.28, 0.12, -0.18 + k * 0.18)
      // Pointing out to its side and down to the board (the yaw is applied after the droop).
      mesh.rotation.set(0, side < 0 ? Math.PI : 0, -0.5)
      critter.add(mesh)
      legs.push({ mesh, set: (k + (side < 0 ? 1 : 0)) % 2, side })
    }
  addOutlines(critter)
  group.add(critter)

  let boardW = 0
  let boardH = 0
  const place = (x: number, y: number, target: THREE.Vector3) => target.set(x - (boardW - 1) / 2, 0, y - (boardH - 1) / 2)

  return {
    group,

    critterShown: () => critter.visible,

    resize(w, h) {
      boardW = w
      boardH = h
    },

    update(state, now, reduced) {
      const t = onTwos(now, FPS)

      dot.visible = state.food !== null
      if (state.food) {
        place(state.food.x, state.food.y, dot.position)
        const amount = reduced ? DOT.pulseReduced : DOT.pulse
        const s = 1 + amount * Math.sin(t * DOT.rate * Math.PI * 2)
        dot.scale.setScalar(s)
      }

      const bonus = state.bonus
      critter.visible = bonus !== null
      if (!bonus) return
      place(bonus.cell.x, bonus.cell.y, critter.position)
      if (bonus.left <= BLINK.ticks) critter.visible = blinkOn(now, reduced ? BLINK.rateReduced : BLINK.rate, false)

      // Scuttling on the spot, on twos: legs swing in two sets, feelers twitch.
      const beat = Math.floor(t * 6) % 2
      for (const leg of legs) leg.mesh.rotation.y = (leg.side < 0 ? Math.PI : 0) + (leg.set === beat ? 0.35 : -0.15) * leg.side
      for (let i = 0; i < 2; i++) feelers[i].rotation.x = beat ? -0.75 : -0.5
      bodyGroup.position.y = reduced ? 0 : beat * 0.03
    },

    dispose() {
      for (const g of geometries) g.dispose()
      inkMaterial.dispose()
      spotMaterial.dispose()
    },
  }
}
