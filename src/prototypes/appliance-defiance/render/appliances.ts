import * as THREE from 'three'
import { applyFlash, applySquash, place, type Character } from './characters'
import { addOutlines, block, flatMaterial, limb, prismGeometry, shadedMaterials } from './parts'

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
