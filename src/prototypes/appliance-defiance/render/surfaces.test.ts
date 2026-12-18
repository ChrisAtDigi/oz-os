import { describe, expect, it } from 'vitest'
import { SURFACE_IDS, surface, type Pen, type SurfaceId } from './surfaces'

/** A pen that writes down every call and every style it is given, instead of drawing. */
function recorder(): { pen: Pen; log: string[] } {
  const log: string[] = []
  const styles: Record<string, unknown> = {}
  const pen = new Proxy(styles, {
    get(_, key: string) {
      if (key in styles) return styles[key]
      return (...args: unknown[]) => {
        log.push(`${key}(${args.map((a) => (typeof a === 'number' ? a.toFixed(3) : String(a))).join(',')})`)
      }
    },
    set(_, key: string, value: unknown) {
      styles[key] = value
      log.push(`${key}=${String(value)}`)
      return true
    },
  }) as unknown as Pen
  return { pen, log }
}

function drawn(id: SurfaceId, seed: number): string[] {
  const { pen, log } = recorder()
  surface(id, seed).draw(pen)
  return log
}

const isPowerOfTwo = (n: number) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0

describe('hand-drawn surfaces', () => {
  it.each(SURFACE_IDS)('%s is a power-of-two square no bigger than 512', (id) => {
    const { size } = surface(id, 1)
    expect(isPowerOfTwo(size)).toBe(true)
    expect(size).toBeGreaterThanOrEqual(64)
    expect(size).toBeLessThanOrEqual(512)
  })

  it.each(SURFACE_IDS)('%s draws the same for the same seed', (id) => {
    const log = drawn(id, 7)
    expect(log.length).toBeGreaterThan(20)
    expect(drawn(id, 7)).toEqual(log)
  })

  it.each(SURFACE_IDS)('%s draws differently for another seed', (id) => {
    expect(drawn(id, 7)).not.toEqual(drawn(id, 8))
  })

  it.each(SURFACE_IDS)('%s draws in greys only, so the theme colour tints it', (id) => {
    const colours = drawn(id, 3)
      .filter((line) => line.startsWith('fillStyle=') || line.startsWith('strokeStyle='))
      .map((line) => line.split('=')[1])
    expect(colours.length).toBeGreaterThan(0)
    for (const colour of colours) {
      const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(colour)
      expect(match, colour).not.toBeNull()
      expect(match![1]).toBe(match![2])
      expect(match![2]).toBe(match![3])
    }
  })

  it.each(SURFACE_IDS.filter((id) => id !== 'verge'))('%s covers the whole canvas first, so the road has no gaps', (id) => {
    const size = surface(id, 1).size
    const log = drawn(id, 1)
    const firstFill = log.find((line) => line.startsWith('fillRect('))
    expect(firstFill).toBe(`fillRect(0.000,0.000,${size.toFixed(3)},${size.toFixed(3)})`)
    expect(log.indexOf(firstFill!)).toBeLessThan(3)
  })

  it('leaves the verge clear beyond its torn edge, for alphaTest to cut away', () => {
    const size = surface('verge', 1).size
    expect(drawn('verge', 1)).not.toContain(`fillRect(0.000,0.000,${size.toFixed(3)},${size.toFixed(3)})`)
  })
})
