import * as THREE from 'three'
import { addOutlines, block, flatMaterial, limb, prismGeometry, shadedMaterials } from './parts'

/**
 * The cast. Each builder returns a character standing on y = 0 and facing +z
 * (towards the camera). Style: about two heads tall, big blocky head, stubby
 * limbs, flat facets, a face made of a few dark blocks and one bold feature.
 */
export interface Character {
  root: THREE.Group
  /**
   * Pose the character for this instant.
   * @param t      seconds, drives the walk cycle
   * @param flash  0 to 1, how white it is (just been hit)
   * @param squash 0 to 1, flattened and widened (just been hurt)
   * @param kick   0 to 1, recoil from firing (Sarge only)
   * @param mood   0 to 1, how worked up it is (an angry kettle)
   */
  animate(t: number, flash: number, squash: number, kick?: number, mood?: number): void
  /** Where steam or smoke comes out, for characters that have such a place. */
  vent?: THREE.Object3D
}

/** Sarge's walk cycle is sin(t * this): his feet come down PI / this seconds apart. */
export const SARGE_STRIDE_RATE = 13

/** Add `part` to `parent` at a position and hand it back. */
export function place<T extends THREE.Object3D>(parent: THREE.Object3D, part: T, x: number, y: number, z: number): T {
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

export function applyFlash(materials: THREE.MeshToonMaterial[], flash: number): void {
  for (const material of materials) material.emissive.setScalar(flash * 0.85)
}

export function applySquash(body: THREE.Object3D, squash: number): void {
  body.scale.set(1 + squash * 0.25, 1 - squash * 0.3, 1 + squash * 0.25)
}

const SARGE = {
  skin: 0xf2b98a,
  skinShade: 0xdd9f70,
  uniform: 0x6a9b3f,
  uniformDark: 0x4a7330,
  helmet: 0x3f6b2a,
  boots: 0x3a2c22,
  moustache: 0xf6c63c,
  eyes: 0x1d1d22,
  blaster: 0xff7a1a,
  blasterTrim: 0x2d6cdf,
  pack: 0x8a6a3c,
}

/**
 * Sarge: a small soldier with a helmet too big for him and a very large moustache.
 * Without the moustache he is the Buddy, a recruit who has not earned one yet.
 */
export function buildSarge(options: { moustache?: boolean } = {}): Character {
  const moustache = options.moustache ?? true
  const root = new THREE.Group()
  /** Everything that bobs and squashes together. */
  const body = place(root, new THREE.Group(), 0, 0, 0)

  // Legs, pivoting at the hip, each with a boot.
  const legs = [-1, 1].map((side) => {
    const leg = place(body, limb(0.24, 0.3, 0.26, SARGE.uniformDark), side * 0.16, 0.36, 0)
    place(leg, block(0.26, 0.14, 0.36, SARGE.boots), 0, -0.3, 0.05)
    return leg
  })

  // Torso and belt.
  const torso = place(body, new THREE.Group(), 0, 0.36, 0)
  place(torso, block(0.66, 0.42, 0.42, SARGE.uniform), 0, 0.21, 0)
  place(torso, block(0.68, 0.08, 0.44, SARGE.boots), 0, 0.04, 0)
  // Backpack and bedroll: the camera sees his back, so this is most of what reads.
  place(torso, block(0.44, 0.34, 0.2, SARGE.pack), 0, 0.24, -0.3)
  const bedroll = place(torso, new THREE.Mesh(prismGeometry(0.1, 0.1, 0.56, 6), flatMaterial(SARGE.uniformDark)), 0, 0.46, -0.3)
  bedroll.rotation.z = Math.PI / 2

  // Left arm swings; right arm holds the blaster out in front.
  const leftArm = place(torso, limb(0.2, 0.34, 0.22, SARGE.uniform), -0.44, 0.4, 0)
  place(leftArm, block(0.2, 0.12, 0.22, SARGE.skin), 0, -0.38, 0)
  const rightArm = place(torso, limb(0.2, 0.34, 0.22, SARGE.uniform), 0.44, 0.4, 0)
  place(rightArm, block(0.2, 0.12, 0.22, SARGE.skin), 0, -0.38, 0)
  const blaster = place(rightArm, new THREE.Group(), 0, -0.42, 0)
  place(blaster, block(0.18, 0.5, 0.2, SARGE.blaster), 0, -0.1, 0)
  place(blaster, block(0.2, 0.1, 0.22, SARGE.blasterTrim), 0, -0.36, 0)
  place(blaster, block(0.12, 0.12, 0.26, SARGE.blasterTrim), 0, 0.02, -0.16)

  // Head: a big block, with the face on +z.
  const head = place(body, new THREE.Group(), 0, 0.8, 0)
  place(head, block(0.7, 0.56, 0.64, SARGE.skin), 0, 0.28, 0)
  for (const side of [-1, 1]) {
    place(head, block(0.1, 0.12, 0.05, SARGE.eyes), side * 0.17, 0.33, 0.33)
    // Ears.
    place(head, block(0.08, 0.16, 0.14, SARGE.skinShade), side * 0.38, 0.26, 0)
    // The moustache: two long angled blocks that stick out well past the face.
    if (moustache) {
      const half = place(head, block(0.62, 0.16, 0.16, SARGE.moustache), side * 0.33, 0.12, 0.34)
      half.rotation.z = side * -0.32
    }
  }
  place(head, block(0.12, 0.14, 0.12, SARGE.skinShade), 0, 0.23, 0.36)
  // Helmet: wider than the head and low over the eyes, with a brim.
  place(head, block(0.84, 0.24, 0.78, SARGE.helmet), 0, 0.56, 0)
  place(head, block(0.66, 0.14, 0.6, SARGE.helmet), 0, 0.74, 0)
  place(head, block(0.9, 0.06, 0.86, SARGE.uniformDark), 0, 0.44, 0.02)

  addOutlines(root)
  const materials = shadedMaterials(root)

  return {
    root,
    animate(t, flash, squash, kick = 0) {
      const stride = Math.sin(t * SARGE_STRIDE_RATE)
      legs[0].rotation.x = stride * 0.95
      legs[1].rotation.x = -stride * 0.95
      leftArm.rotation.x = -stride * 0.8
      // Arm up and forward to aim, pulled back a little by the kick.
      rightArm.rotation.x = -1.45 + kick * 0.35 + stride * 0.04
      body.position.y = Math.abs(stride) * 0.07
      body.rotation.x = 0.12
      head.rotation.z = stride * 0.05
      torso.rotation.y = stride * 0.12
      applySquash(body, squash)
      applyFlash(materials, flash)
    },
  }
}

const TOASTER = {
  body: 0xd3dae3,
  trim: 0x8d97a6,
  dark: 0x25272e,
  toast: 0xe6ae63,
  crust: 0xa9692a,
  knob: 0xe23d3d,
}

/** The toaster: a cross little chrome box on legs, with two slices that jump when it is hit. */
export function buildToaster(): Character {
  const root = new THREE.Group()
  const body = place(root, new THREE.Group(), 0, 0, 0)

  const legs = [-1, 1].map((side) => {
    const leg = place(body, limb(0.18, 0.26, 0.2, TOASTER.dark), side * 0.26, 0.32, 0)
    place(leg, block(0.24, 0.1, 0.32, TOASTER.dark), 0, -0.26, 0.05)
    return leg
  })

  /** The box itself, so it can rock on its legs. */
  const shell = place(body, new THREE.Group(), 0, 0.3, 0)
  place(shell, block(1.0, 0.66, 0.6, TOASTER.body), 0, 0.35, 0)
  place(shell, block(1.04, 0.1, 0.64, TOASTER.trim), 0, 0.05, 0)
  // Slots.
  for (const z of [-0.13, 0.13]) place(shell, block(0.7, 0.03, 0.12, TOASTER.dark), 0, 0.685, z)

  // Toast, sitting in the slots.
  const slices = [-0.13, 0.13].map((z) => {
    const slice = place(shell, new THREE.Group(), 0, 0.72, z)
    place(slice, block(0.56, 0.4, 0.08, TOASTER.toast), 0, 0, 0)
    place(slice, block(0.6, 0.06, 0.1, TOASTER.crust), 0, 0.2, 0)
    return slice
  })

  // Face: dot eyes, angry eyebrows, a flat frown.
  for (const side of [-1, 1]) {
    place(shell, block(0.1, 0.12, 0.04, TOASTER.dark), side * 0.2, 0.42, 0.31)
    const brow = place(shell, block(0.26, 0.06, 0.05, TOASTER.dark), side * 0.2, 0.55, 0.31)
    brow.rotation.z = side * 0.42
  }
  place(shell, block(0.3, 0.05, 0.04, TOASTER.dark), 0, 0.22, 0.31)
  // The lever, down one side.
  place(shell, block(0.04, 0.3, 0.06, TOASTER.dark), 0.51, 0.36, 0.12)
  place(shell, block(0.12, 0.1, 0.14, TOASTER.knob), 0.56, 0.44, 0.12)

  const arms = [-1, 1].map((side) => {
    const arm = place(shell, limb(0.14, 0.3, 0.16, TOASTER.trim), side * 0.57, 0.42, 0)
    arm.rotation.z = side * 0.5
    return arm
  })

  root.scale.setScalar(1.3)
  addOutlines(root)
  const materials = shadedMaterials(root)

  return {
    root,
    animate(t, flash, squash) {
      const stride = Math.sin(t * 9)
      legs[0].rotation.x = stride * 0.7
      legs[1].rotation.x = -stride * 0.7
      // A waddle: the box rocks from side to side over whichever foot is down.
      shell.rotation.z = stride * 0.13
      shell.position.y = 0.3 + Math.abs(stride) * 0.04
      arms[0].rotation.x = -stride * 0.6
      arms[1].rotation.x = stride * 0.6
      // The slices jump when it is hit, one a touch behind the other.
      slices[0].position.y = 0.72 + flash * 0.34
      slices[1].position.y = 0.72 + flash * flash * 0.3
      applySquash(body, squash)
      applyFlash(materials, flash)
    },
  }
}
