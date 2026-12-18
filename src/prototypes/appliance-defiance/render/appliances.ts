import * as THREE from 'three'
import { applyFlash, applySquash, place, type Character } from './characters'
import { addOutlines, block, boxGeometry, flatMaterial, limb, prismGeometry, shadedMaterials } from './parts'

/**
 * The appliances beyond the toaster (which stays in `characters.ts`). Same
 * rules as the rest of the cast: standing on y = 0, facing +z (the camera),
 * low-poly blocks, cel shading, ink outlines, and a cross face.
 */

const KETTLE = {
  body: 0x2fa7a0,
  bodyDark: 0x23807a,
  trim: 0xf3ead2,
  dark: 0x25272e,
  knob: 0x25272e,
  cheeks: 0xff6f61,
}

/**
 * The kettle: a squat faceted enamel pot on stubby legs, spout to one side and
 * handle to the other. Once hit it is angry: it runs, its lid rattles and its
 * face goes red, and steam comes from the spout (drawn by the scene at `vent`).
 */
export function buildKettle(): Character {
  const root = new THREE.Group()
  const body = place(root, new THREE.Group(), 0, 0, 0)

  const legs = [-1, 1].map((side) => {
    const leg = place(body, limb(0.18, 0.22, 0.2, KETTLE.dark), side * 0.24, 0.26, 0)
    place(leg, block(0.24, 0.1, 0.3, KETTLE.dark), 0, -0.22, 0.04)
    return leg
  })

  const pot = place(body, new THREE.Group(), 0, 0.24, 0)
  const enamel = flatMaterial(KETTLE.body)
  place(pot, new THREE.Mesh(prismGeometry(0.4, 0.54, 0.72, 8), enamel), 0, 0.4, 0)
  place(pot, new THREE.Mesh(prismGeometry(0.56, 0.56, 0.1, 8), flatMaterial(KETTLE.bodyDark)), 0, 0.05, 0)
  // Lid and knob, which rattle when it is angry.
  const lid = place(pot, new THREE.Group(), 0, 0.78, 0)
  place(lid, new THREE.Mesh(prismGeometry(0.32, 0.36, 0.08, 8), flatMaterial(KETTLE.trim)), 0, 0, 0)
  place(lid, block(0.14, 0.12, 0.14, KETTLE.knob), 0, 0.1, 0)

  // Spout, out to the right and angled up.
  const spout = place(pot, new THREE.Group(), 0.42, 0.34, 0)
  spout.rotation.z = 0.75
  place(spout, new THREE.Mesh(prismGeometry(0.07, 0.12, 0.5, 6), flatMaterial(KETTLE.body)), 0, 0.25, 0)
  const vent = place(spout, new THREE.Group(), 0, 0.55, 0)

  // Handle: an arch on the left.
  place(pot, block(0.26, 0.08, 0.12, KETTLE.trim), -0.5, 0.62, 0)
  place(pot, block(0.26, 0.08, 0.12, KETTLE.trim), -0.52, 0.18, 0)
  place(pot, block(0.08, 0.5, 0.12, KETTLE.trim), -0.64, 0.4, 0)

  // Face on the front facet: dot eyes, brows that slant harder when angry, a wobbly frown.
  const brows = [-1, 1].map((side) => {
    place(pot, block(0.09, 0.12, 0.04, KETTLE.dark), side * 0.15, 0.46, 0.47)
    const brow = place(pot, block(0.22, 0.06, 0.05, KETTLE.dark), side * 0.15, 0.58, 0.46)
    brow.rotation.z = side * 0.3
    return brow
  })
  place(pot, block(0.24, 0.05, 0.04, KETTLE.dark), 0, 0.28, 0.5)
  const cheeks = [-1, 1].map((side) => place(pot, block(0.1, 0.06, 0.03, KETTLE.cheeks), side * 0.28, 0.36, 0.47))

  root.scale.setScalar(1.3)
  addOutlines(root)
  const materials = shadedMaterials(root)

  return {
    root,
    vent,
    animate(t, flash, squash, _kick = 0, mood = 0) {
      // Angry kettles scurry: a quicker, shorter stride.
      const stride = Math.sin(t * (9 + mood * 7))
      legs[0].rotation.x = stride * (0.7 - mood * 0.2)
      legs[1].rotation.x = -stride * (0.7 - mood * 0.2)
      pot.rotation.z = stride * 0.1
      pot.rotation.x = mood * 0.18
      pot.position.y = 0.24 + Math.abs(stride) * 0.04
      // The lid jumps on alternate drawings once angry.
      const rattle = mood * (Math.round(t * 12) % 2)
      lid.position.y = 0.78 + rattle * 0.07
      lid.rotation.z = rattle * 0.18 * Math.sign(stride || 1)
      for (const [i, brow] of brows.entries()) brow.rotation.z = (i === 0 ? -1 : 1) * (0.3 + mood * 0.3)
      for (const cheek of cheeks) cheek.visible = mood > 0
      applySquash(body, squash)
      applyFlash(materials, flash)
      // Flushed red when angry, unless the white hit flash is showing.
      if (flash <= 0 && mood > 0) enamel.emissive.setRGB(0.28 * mood, 0.02, 0)
    },
  }
}

const VACUUM = {
  body: 0x3b3f4a,
  lid: 0xb07cff,
  bumper: 0xffc83d,
  dark: 0x1f1a24,
  eye: 0xfff4dc,
  brush: 0x8d97a6,
}

/**
 * The vacuum: a low robot disc with a bumper, a sensor bar for a face with
 * tiny angry eyes, and two side brushes that spin. It glides rather than walks;
 * the scene leans it into a lane change.
 */
export function buildVacuum(): Character {
  const root = new THREE.Group()
  const body = place(root, new THREE.Group(), 0, 0, 0)

  const disc = place(body, new THREE.Group(), 0, 0.12, 0)
  place(disc, new THREE.Mesh(prismGeometry(0.6, 0.66, 0.26, 10), flatMaterial(VACUUM.body)), 0, 0.13, 0)
  place(disc, new THREE.Mesh(prismGeometry(0.48, 0.56, 0.08, 10), flatMaterial(VACUUM.lid)), 0, 0.3, -0.04)
  // The bumper wraps the front in three angled pieces.
  place(disc, block(0.62, 0.14, 0.12, VACUUM.bumper), 0, 0.1, 0.6)
  for (const side of [-1, 1]) {
    const wing = place(disc, block(0.4, 0.14, 0.12, VACUUM.bumper), side * 0.46, 0.1, 0.44)
    wing.rotation.y = side * 0.7
  }
  // Sensor bar with the face on it: tiny eyes under heavy brows.
  place(disc, block(0.56, 0.16, 0.2, VACUUM.dark), 0, 0.38, 0.28)
  for (const side of [-1, 1]) {
    place(disc, block(0.08, 0.06, 0.04, VACUUM.eye), side * 0.12, 0.38, 0.39)
    const brow = place(disc, block(0.16, 0.05, 0.05, VACUUM.lid), side * 0.12, 0.47, 0.38)
    brow.rotation.z = side * 0.45
  }
  // Side brushes under the front corners.
  const brushes = [-1, 1].map((side) => {
    const brush = place(body, new THREE.Group(), side * 0.5, 0.05, 0.42)
    for (let i = 0; i < 3; i++) {
      const bristle = place(brush, block(0.42, 0.03, 0.06, VACUUM.brush), 0, 0, 0)
      bristle.rotation.y = (i / 3) * Math.PI
    }
    return brush
  })

  root.scale.setScalar(1.2)
  addOutlines(root, 0.03)
  const materials = shadedMaterials(root)

  return {
    root,
    animate(t, flash, squash) {
      // A hum rather than a stride: a tiny bob, and brushes turning (on twos, like everything else).
      disc.position.y = 0.12 + Math.abs(Math.sin(t * 22)) * 0.025
      brushes[0].rotation.y = t * 14
      brushes[1].rotation.y = -t * 14
      applySquash(body, squash)
      applyFlash(materials, flash)
    },
  }
}

const MICROWAVE = {
  body: 0xf0e6d2,
  trim: 0xc9bca3,
  window: 0x2a2f3a,
  keypad: 0x3b3f4a,
  key: 0x9fd3f0,
  start: 0x6fbd5a,
  dark: 0x1f1a24,
  feet: 0x3b3f4a,
}

/**
 * The microwave: a cream box on stubby feet, a dark window door with a light
 * inside, a keypad down the right, and a cross face on the strip above the door.
 * Its tell (`mood` above 0) lights the window up and sets it humming.
 */
export function buildMicrowave(): Character {
  const root = new THREE.Group()
  const body = place(root, new THREE.Group(), 0, 0, 0)

  const legs = [-1, 1].map((side) => {
    const leg = place(body, limb(0.16, 0.2, 0.18, MICROWAVE.feet), side * 0.38, 0.22, 0)
    place(leg, block(0.22, 0.08, 0.28, MICROWAVE.feet), 0, -0.2, 0.04)
    return leg
  })

  const box = place(body, new THREE.Group(), 0, 0.22, 0)
  place(box, block(1.12, 0.74, 0.7, MICROWAVE.body), 0, 0.37, 0)
  place(box, block(1.16, 0.08, 0.74, MICROWAVE.trim), 0, 0.04, 0)
  // The door: a frame round a dark window, with the light behind the glass.
  place(box, block(0.72, 0.5, 0.04, MICROWAVE.trim), -0.16, 0.32, 0.36)
  const glass = flatMaterial(MICROWAVE.window)
  place(box, new THREE.Mesh(boxGeometry(0.6, 0.38, 0.04), glass), -0.16, 0.32, 0.38)
  place(box, block(0.05, 0.36, 0.06, MICROWAVE.dark), 0.17, 0.32, 0.4)
  // The keypad: a dark panel of little keys and a green start button.
  place(box, block(0.26, 0.56, 0.04, MICROWAVE.keypad), 0.39, 0.35, 0.36)
  for (let row = 0; row < 3; row++) {
    for (const col of [-1, 1]) place(box, block(0.07, 0.06, 0.03, MICROWAVE.key), 0.39 + col * 0.06, 0.5 - row * 0.1, 0.39)
  }
  place(box, block(0.16, 0.08, 0.03, MICROWAVE.start), 0.39, 0.16, 0.39)
  // The face, on the strip above the door: dot eyes under heavy slanted brows, and a scowl.
  for (const side of [-1, 1]) {
    place(box, block(0.08, 0.08, 0.04, MICROWAVE.dark), -0.16 + side * 0.15, 0.62, 0.36)
    const brow = place(box, block(0.2, 0.05, 0.05, MICROWAVE.dark), -0.16 + side * 0.15, 0.69, 0.36)
    brow.rotation.z = side * 0.4
  }

  root.scale.setScalar(1.25)
  addOutlines(root)
  const materials = shadedMaterials(root)

  return {
    root,
    animate(t, flash, squash, _kick = 0, mood = 0) {
      const stride = Math.sin(t * 8)
      // Walking it waddles; standing to fire it hums in place instead.
      const walking = mood > 0 ? 0 : 1
      legs[0].rotation.x = stride * 0.6 * walking
      legs[1].rotation.x = -stride * 0.6 * walking
      box.rotation.z = stride * 0.08 * walking + mood * (Math.round(t * 12) % 2 ? 0.03 : -0.03)
      box.position.y = 0.22 + Math.abs(stride) * 0.035 * walking
      applySquash(body, squash)
      applyFlash(materials, flash)
      // The light inside comes on for the tell, unless the white hit flash is showing.
      if (flash <= 0) glass.emissive.setRGB(1, 0.72, 0.28).multiplyScalar(mood * 0.95)
    },
  }
}

const FRIDGE = {
  body: 0xdfe8ee,
  trim: 0xb7c3cc,
  handle: 0x8d97a6,
  dark: 0x1f1a24,
  inside: 0xbfeaff,
  feet: 0x3b3f4a,
  magnets: [0xff5d73, 0xffc83d],
}

/**
 * The fridge: a tall pale box on little feet, a small freezer door on top and a
 * big door below with the face on it. Its eyebrows are two fridge magnets. Its
 * tell (`mood` above 0) swings the freezer door open on a cold blue light.
 */
export function buildFridge(): Character {
  const root = new THREE.Group()
  const body = place(root, new THREE.Group(), 0, 0, 0)

  const legs = [-1, 1].map((side) => {
    const leg = place(body, limb(0.18, 0.18, 0.2, FRIDGE.feet), side * 0.34, 0.2, 0)
    place(leg, block(0.24, 0.08, 0.3, FRIDGE.feet), 0, -0.18, 0.04)
    return leg
  })

  const cabinet = place(body, new THREE.Group(), 0, 0.2, 0)
  place(cabinet, block(0.96, 1.9, 0.78, FRIDGE.body), 0, 0.95, 0)
  // The seam between the doors.
  place(cabinet, block(0.98, 0.05, 0.04, FRIDGE.trim), 0, 1.36, 0.4)
  // The big lower door's handle, down the right.
  place(cabinet, block(0.07, 0.5, 0.08, FRIDGE.handle), 0.38, 0.95, 0.44)
  // The freezer: a cold inside behind a door hinged on the left, which swings open for the tell.
  const inside = flatMaterial(FRIDGE.inside)
  place(cabinet, new THREE.Mesh(boxGeometry(0.8, 0.44, 0.04), inside), 0, 1.64, 0.38)
  const hinge = place(cabinet, new THREE.Group(), -0.47, 1.64, 0.41)
  place(hinge, block(0.94, 0.48, 0.06, FRIDGE.body), 0.47, 0, 0)
  place(hinge, block(0.36, 0.07, 0.08, FRIDGE.handle), 0.62, -0.17, 0.06)
  // The face on the lower door: dot eyes, magnet eyebrows slanting cross, and a flat grumpy mouth.
  for (const side of [-1, 1]) {
    place(cabinet, block(0.1, 0.12, 0.04, FRIDGE.dark), side * 0.17, 1.05, 0.4)
    const magnet = place(cabinet, block(0.22, 0.1, 0.06, FRIDGE.magnets[side < 0 ? 0 : 1]), side * 0.17, 1.2, 0.41)
    magnet.rotation.z = side * 0.35
  }
  place(cabinet, block(0.3, 0.05, 0.04, FRIDGE.dark), 0, 0.82, 0.4)

  root.scale.setScalar(1.2)
  addOutlines(root)
  const materials = shadedMaterials(root)

  return {
    root,
    animate(t, flash, squash, _kick = 0, mood = 0) {
      // A heavy, slow shuffle; it plants its feet to fire.
      const stride = Math.sin(t * 6)
      const walking = mood > 0 ? 0 : 1
      legs[0].rotation.x = stride * 0.45 * walking
      legs[1].rotation.x = -stride * 0.45 * walking
      cabinet.rotation.z = stride * 0.05 * walking
      cabinet.position.y = 0.2 + Math.abs(stride) * 0.03 * walking
      // The freezer door swings open in three drawings as the tell begins.
      hinge.rotation.y = -Math.min(1, mood) * 1.9
      applySquash(body, squash)
      applyFlash(materials, flash)
      if (flash <= 0) inside.emissive.setRGB(0.45, 0.75, 1).multiplyScalar(mood * 0.8)
    },
  }
}

const BLENDER = {
  base: 0xff6f61,
  baseDark: 0xd9534a,
  jug: 0xf3ead2,
  smoothie: 0xff8fc0,
  lid: 0x3b3f4a,
  blade: 0xd8dde4,
  dark: 0x1f1a24,
  button: [0xfff4dc, 0x6fbd5a, 0xffd23f],
}

/**
 * The blender: a jug of pink smoothie on a squat motor base with the face and
 * three buttons on its front. Its tell (`mood` above 0) spins the blades up,
 * rattles the lid and shakes the whole jug.
 */
export function buildBlender(): Character {
  const root = new THREE.Group()
  const body = place(root, new THREE.Group(), 0, 0, 0)

  const legs = [-1, 1].map((side) => {
    const leg = place(body, limb(0.16, 0.2, 0.18, BLENDER.dark), side * 0.26, 0.22, 0)
    place(leg, block(0.22, 0.08, 0.28, BLENDER.dark), 0, -0.2, 0.04)
    return leg
  })

  const base = place(body, new THREE.Group(), 0, 0.22, 0)
  place(base, new THREE.Mesh(prismGeometry(0.42, 0.5, 0.56, 6), flatMaterial(BLENDER.base)), 0, 0.28, 0)
  place(base, new THREE.Mesh(prismGeometry(0.5, 0.5, 0.06, 6), flatMaterial(BLENDER.baseDark)), 0, 0.03, 0)
  BLENDER.button.forEach((colour, i) => place(base, block(0.1, 0.07, 0.05, colour), (i - 1) * 0.15, 0.1, 0.44))
  // The face on the base: dot eyes, slanted brows, a gritted mouth.
  for (const side of [-1, 1]) {
    place(base, block(0.08, 0.1, 0.04, BLENDER.dark), side * 0.13, 0.36, 0.42)
    const brow = place(base, block(0.18, 0.05, 0.05, BLENDER.dark), side * 0.13, 0.46, 0.41)
    brow.rotation.z = side * 0.4
  }
  place(base, block(0.22, 0.06, 0.04, BLENDER.dark), 0, 0.22, 0.44)

  // The jug: a tapering square jar half full of smoothie, with a handle and a lid.
  const jug = place(base, new THREE.Group(), 0, 0.56, 0)
  place(jug, new THREE.Mesh(prismGeometry(0.4, 0.3, 0.76, 4), flatMaterial(BLENDER.jug)), 0, 0.38, 0).rotation.y = Math.PI / 4
  place(jug, new THREE.Mesh(prismGeometry(0.33, 0.27, 0.36, 4), flatMaterial(BLENDER.smoothie)), 0, 0.2, 0.03).rotation.y =
    Math.PI / 4
  place(jug, block(0.08, 0.46, 0.1, BLENDER.lid), 0.38, 0.4, 0)
  // The blades show at the bottom of the jug, under the smoothie.
  const blades = place(jug, new THREE.Group(), 0, 0.05, 0.05)
  for (let i = 0; i < 2; i++) place(blades, block(0.42, 0.03, 0.07, BLENDER.blade), 0, 0, 0).rotation.y = (i * Math.PI) / 2
  const lid = place(jug, new THREE.Group(), 0, 0.8, 0)
  place(lid, new THREE.Mesh(prismGeometry(0.32, 0.32, 0.08, 4), flatMaterial(BLENDER.lid)), 0, 0, 0).rotation.y = Math.PI / 4
  place(lid, block(0.12, 0.1, 0.12, BLENDER.lid), 0, 0.09, 0)

  root.scale.setScalar(1.25)
  addOutlines(root)
  const materials = shadedMaterials(root)

  return {
    root,
    animate(t, flash, squash, _kick = 0, mood = 0) {
      const stride = Math.sin(t * 9)
      const walking = mood > 0 ? 0 : 1
      legs[0].rotation.x = stride * 0.6 * walking
      legs[1].rotation.x = -stride * 0.6 * walking
      base.position.y = 0.22 + Math.abs(stride) * 0.035 * walking
      // Spinning up: the blades whirl, the jug shakes and the lid jumps on alternate drawings.
      const beat = Math.round(t * 12) % 2
      blades.rotation.y = t * (2 + mood * 40)
      jug.rotation.z = mood * (beat ? 0.06 : -0.06) + stride * 0.04 * walking
      lid.position.y = 0.8 + mood * beat * 0.1
      lid.rotation.z = mood * beat * 0.2
      applySquash(body, squash)
      applyFlash(materials, flash)
    },
  }
}
