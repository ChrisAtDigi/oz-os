import { ANIMAL_MIX, PENS, type AnimalKind, type Size } from '../config'
import type { Rng } from './rng'

const MAX_ATTEMPTS = 50

function randInt(rng: Rng, [min, max]: [number, number]): number {
  return min + Math.floor(rng() * (max - min + 1))
}

/** Geese may not share a pen or touch side by side; on Large no 2x2 block holds two. */
function tooClose(size: Size, a: number, b: number): boolean {
  const n = PENS[size]
  const dr = Math.abs(Math.floor(a / n) - Math.floor(b / n))
  const dc = Math.abs((a % n) - (b % n))
  if (size === 'large') return Math.max(dr, dc) <= 1
  return dr + dc <= 1
}

function placeGeese(size: Size, count: number, rng: Rng): number[] | null {
  const total = PENS[size] ** 2
  const geese: number[] = []
  for (let g = 0; g < count; g++) {
    const options: number[] = []
    for (let p = 0; p < total; p++) {
      if (geese.every((q) => !tooClose(size, p, q))) options.push(p)
    }
    if (options.length === 0) return null
    geese.push(options[Math.floor(rng() * options.length)])
  }
  return geese
}

/** Animals for every pen (index r * n + c), the same for the same seed. */
export function placeAnimals(size: Size, rng: Rng): AnimalKind[] {
  const total = PENS[size] ** 2
  const mix = ANIMAL_MIX[size]
  const gooseCount = randInt(rng, mix.goose)
  const cowCount = randInt(rng, mix.cow)

  let geese: number[] | null = null
  for (let attempt = 0; attempt < MAX_ATTEMPTS && !geese; attempt++) {
    geese = placeGeese(size, gooseCount, rng)
  }
  if (!geese) throw new Error('Could not place geese')

  const pens: AnimalKind[] = new Array<AnimalKind>(total).fill('sheep')
  for (const g of geese) pens[g] = 'goose'

  // Shuffle cows and sheep into the remaining pens (Fisher-Yates).
  const rest: AnimalKind[] = [
    ...new Array<AnimalKind>(cowCount).fill('cow'),
    ...new Array<AnimalKind>(total - gooseCount - cowCount).fill('sheep'),
  ]
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[rest[i], rest[j]] = [rest[j], rest[i]]
  }
  let k = 0
  for (let p = 0; p < total; p++) if (pens[p] !== 'goose') pens[p] = rest[k++]
  return pens
}
