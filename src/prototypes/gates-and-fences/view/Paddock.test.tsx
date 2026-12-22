import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Paddock } from './Paddock'
import { allGaps, build, emptyGame, gapKey, type Game } from '../core/board'
import type { AnimalKind } from '../config'

const layout = { cell: 56, x0: 10, y0: 10 }

function render(game: Game, reduced = false, animate = true, lastClosed: number[] = []) {
  return renderToStaticMarkup(
    <Paddock
      game={game}
      layout={layout}
      colours={['tomato', 'teal']}
      ghost={null}
      ghostBy={0}
      focus={null}
      lastClosed={lastClosed}
      reduced={reduced}
      animate={animate}
    />,
  )
}

const animals = Array<AnimalKind>(9).fill('sheep')

function twoOwned(): Game {
  const g = emptyGame(3, animals, 0)
  g.owners[0] = 0
  g.owners[8] = 1
  return g
}

describe('Paddock', () => {
  it('fills one pen per owner with its pattern', () => {
    const html = render(twoOwned())
    expect(html.match(/url\(#gf-dots\)/g)).toHaveLength(1)
    expect(html.match(/url\(#gf-stripes\)/g)).toHaveLength(1)
  })

  it('draws a gate with data-gate', () => {
    const g = emptyGame(3, animals, 0)
    const { game } = build(g, { dir: 'h', r: 0, c: 0 }, true)
    expect(render(game)).toContain('data-gate="true"')
    expect(render(emptyGame(3, animals, 0))).not.toContain('data-gate="true"')
  })

  it('has no bob class when reduced or not animating', () => {
    const g = emptyGame(3, animals, 0)
    expect(render(g, false, true)).toMatch(/class="[^"]*bob/)
    expect(render(g, true, true)).not.toMatch(/class="[^"]*bob/)
    expect(render(g, false, false)).not.toMatch(/class="[^"]*bob/)
  })

  it('draws a hit rect for every gap, without a button role (keyboard play uses the focus model)', () => {
    const g = emptyGame(3, animals, 0)
    const html = render(g)
    for (const gap of allGaps(3)) expect(html).toContain(`data-gap="${gapKey(gap)}"`)
    expect(html).not.toContain('aria-label="Fence between posts')
    expect(html).not.toMatch(/data-gap="[^"]*"[^>]*role="button"/)
  })

  it('floats +points for closed pens only when not reduced', () => {
    const g = emptyGame(3, animals, 0)
    expect(render(g, false, true, [4])).toContain('+1')
    expect(render(g, true, true, [4])).not.toContain('+1')
  })

  it('draws plain fences in the theme text colour and gates in the builder colour', () => {
    const g = emptyGame(3, animals, 0)
    const plain = build(g, { dir: 'h', r: 0, c: 0 }, false).game
    expect(render(plain)).toContain('stroke="var(--color-text)"')
    const gate = build(g, { dir: 'h', r: 0, c: 0 }, true).game
    const html = render(gate)
    expect(html).not.toContain('stroke="var(--color-text)"')
    expect(html).toContain('#E5533D')
  })

  it('keeps the +N position at the pen centre (rise is a relative offset)', () => {
    const g = emptyGame(3, animals, 0)
    const html = render(g, false, true, [4])
    // pen 4: row 1, col 1 -> cy = 10 + 1.5*56 = 94; text y = cy - 0.2*56 = 82.8
    expect(html).toMatch(/<text[^>]*\sy="82\.8/)
  })

  it('passes the bob duration as a CSS variable, not a literal', () => {
    expect(render(emptyGame(3, animals, 0))).toContain('--gf-bob-ms:1800ms')
  })
})
