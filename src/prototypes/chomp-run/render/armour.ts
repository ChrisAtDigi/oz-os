import * as THREE from 'three'
import { TAU } from '../config'

/*
 * Spiked Pauldrons: two chunky stone-and-iron shoulder pads, each a layered
 * dome with an iron rim, a round boss and three spikes. They sit on the ball's
 * upper shoulders and ride the orb's pivot, so they stay upright while the
 * ball rolls underneath.
 */
export function createPauldrons(): THREE.Group {
  const stone = new THREE.MeshStandardMaterial({ color: 0x9a9b96, roughness: 0.85, flatShading: true })
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x6f716e, roughness: 0.9, flatShading: true })
  const iron = new THREE.MeshStandardMaterial({ color: 0x4d5154, metalness: 0.5, roughness: 0.45, flatShading: true })
  const bone = new THREE.MeshStandardMaterial({ color: 0xd9d3c3, roughness: 0.6, flatShading: true })

  const dome = new THREE.SphereGeometry(0.3, 9, 6, 0, TAU, 0, Math.PI / 2)
  const plate = new THREE.SphereGeometry(0.24, 8, 5, 0, TAU, 0, Math.PI / 2)
  const rim = new THREE.TorusGeometry(0.3, 0.035, 5, 14)
  const boss = new THREE.TorusGeometry(0.07, 0.025, 5, 10)
  const spike = new THREE.ConeGeometry(0.06, 0.26, 5)

  const pads = new THREE.Group()
  for (const side of [-1, 1]) {
    const pad = new THREE.Group()
    const shell = new THREE.Mesh(dome, stone)
    shell.scale.set(1, 0.75, 1.15)
    const layer = new THREE.Mesh(plate, stoneDark)
    layer.scale.set(1, 0.7, 1.1)
    layer.position.set(side * 0.05, 0.05, 0)
    const band = new THREE.Mesh(rim, iron)
    band.rotation.x = Math.PI / 2
    band.scale.set(1, 1.15, 1)
    const stud = new THREE.Mesh(boss, iron)
    stud.position.set(side * 0.2, 0.12, 0)
    stud.rotation.y = Math.PI / 2
    pad.add(shell, layer, band, stud)
    // three spikes along the top ridge, leaning out
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(spike, bone)
      const z = (i - 1) * 0.16
      s.position.set(side * 0.06, 0.2 - Math.abs(i - 1) * 0.04, z)
      s.rotation.z = -side * (0.55 + (i === 1 ? 0.15 : 0))
      s.rotation.x = z * 1.6
      s.scale.setScalar(i === 1 ? 1.15 : 0.9)
      pad.add(s)
    }
    // on the ball's upper shoulder, tipped outwards
    pad.position.set(side * 0.47, 0.28, 0.02)
    pad.rotation.z = -side * 0.6
    pads.add(pad)
  }
  pads.visible = false
  return pads
}
