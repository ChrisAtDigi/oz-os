import * as THREE from 'three'
import { TAU } from '../config'

/*
 * Spiked Pauldrons: blackened steel shoulder plates with studded rims, an
 * ember-hot rivet and five bone spikes each, led by a big horn.
 *
 * Every plate is a slice of a sphere centred on the ball itself (the orb's
 * pivot is the ball's centre), sitting just outside its surface, so the armour
 * can never clip into the ball however it is tipped. They ride the pivot, so
 * they stay upright while the ball rolls underneath.
 */

/** Outer plate radius: clear of the ball's 0.55. */
const R = 0.66
/** Half-angle of the main plate, in radians from the shoulder's axis. */
const CAP = 0.5
/** How far each shoulder's axis leans out from straight up. */
const SHOULDER = 1.08

const UP = new THREE.Vector3(0, 1, 0)
const dirAt = (theta: number, phi: number) =>
  new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi))

export function createPauldrons(): THREE.Group {
  const steel = new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.35, roughness: 0.7, flatShading: true, side: THREE.DoubleSide })
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x151619, metalness: 0.3, roughness: 0.75, flatShading: true, side: THREE.DoubleSide })
  const edge = new THREE.MeshStandardMaterial({ color: 0x6d6a66, metalness: 0.5, roughness: 0.45, flatShading: true })
  const bone = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.55, flatShading: true })
  const ember = new THREE.MeshStandardMaterial({ color: 0xff3b24, emissive: 0xff2a10, emissiveIntensity: 1.6 })

  // plates: the main cap and a layered band below it, both concentric with the ball
  const capG = new THREE.SphereGeometry(R, 12, 4, 0, TAU, 0, CAP)
  const bandG = new THREE.SphereGeometry(R - 0.02, 12, 2, 0, TAU, CAP - 0.04, 0.26)
  const rimG = new THREE.TorusGeometry(R * Math.sin(CAP), 0.03, 5, 24)
  const bandRimG = new THREE.TorusGeometry((R - 0.02) * Math.sin(CAP + 0.22), 0.025, 5, 24)
  const studG = new THREE.IcosahedronGeometry(0.028, 0)
  const spikeG = new THREE.ConeGeometry(1, 1, 6)
  const collarG = new THREE.CylinderGeometry(1, 1.15, 1, 6)
  const gemG = new THREE.OctahedronGeometry(0.05, 0)

  const pads = new THREE.Group()
  for (const side of [-1, 1]) {
    // built around +y (the shoulder's axis), then tipped out to the side
    const pad = new THREE.Group()
    pad.add(new THREE.Mesh(capG, steel), new THREE.Mesh(bandG, steelDark))

    const rim = new THREE.Mesh(rimG, edge)
    rim.rotation.x = Math.PI / 2
    rim.position.y = R * Math.cos(CAP)
    const bandRim = new THREE.Mesh(bandRimG, edge)
    bandRim.rotation.x = Math.PI / 2
    bandRim.position.y = (R - 0.02) * Math.cos(CAP + 0.22)
    pad.add(rim, bandRim)

    // studs round the rim
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Mesh(studG, edge)
      s.position.copy(dirAt(CAP - 0.06, (i / 10) * TAU).multiplyScalar(R + 0.01))
      pad.add(s)
    }

    // five spikes: a big horn on top and four round it, leaning outwards
    const spikes: [theta: number, phi: number, len: number, width: number][] = [
      [0.05, 0, 0.6, 0.1],
      [0.3, 0.4, 0.4, 0.075],
      [0.3, Math.PI * 0.75, 0.34, 0.07],
      [0.3, Math.PI * 1.25, 0.34, 0.07],
      [0.3, Math.PI * 1.75 + 0.2, 0.4, 0.075],
    ]
    // straight up in the world, seen from inside this tipped pad
    const skyward = new THREE.Vector3(-side * Math.sin(SHOULDER), Math.cos(SHOULDER), 0)
    for (const [theta, phi, len, width] of spikes) {
      const d = dirAt(theta, phi)
      // swept up from the surface like horns, so they stand clear of the ball from behind
      const lean = d.clone().addScaledVector(skyward, 0.8).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(UP, lean)
      const spike = new THREE.Mesh(spikeG, bone)
      spike.scale.set(width, len, width)
      spike.quaternion.copy(q)
      spike.position.copy(d).multiplyScalar(R).addScaledVector(lean, len / 2 + 0.03)
      const collar = new THREE.Mesh(collarG, steelDark)
      collar.scale.set(width * 1.25, 0.06, width * 1.25)
      collar.quaternion.copy(q)
      collar.position.copy(d).multiplyScalar(R).addScaledVector(lean, 0.02)
      pad.add(spike, collar)
    }

    // an ember-hot rivet on the band, facing forward
    const gem = new THREE.Mesh(gemG, ember)
    gem.position.copy(dirAt(CAP + 0.1, -Math.PI / 2)).multiplyScalar(R + 0.01)
    pad.add(gem)

    pad.rotation.z = -side * SHOULDER
    pads.add(pad)
  }
  pads.visible = false
  return pads
}
