import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Animal } from './Animal'
import { Farmer } from './Farmer'

describe('Animal and Farmer', () => {
  it.each(['sheep', 'cow', 'goose'] as const)('draws a %s', (kind) => {
    const html = renderToStaticMarkup(<svg><Animal kind={kind} x={0} y={0} size={40} hop={false} idle reduced={false} /></svg>)
    expect(html).toContain(`data-animal="${kind}"`)
  })

  it('draws a farmer in its colour', () => {
    const html = renderToStaticMarkup(<svg><Farmer colour="teal" at={{ x: 5, y: 6 }} from={{ x: 5, y: 6 }} cell={56} walkMs={300} hammer={0} walks={0} wave={0} reduced={false} /></svg>)
    expect(html).toContain('data-farmer="teal"')
    expect(html).toContain('#14917F')
  })

  it('first draws a farmer where they stand, not where their last walk started', () => {
    const html = renderToStaticMarkup(
      <svg><Farmer colour="teal" at={{ x: 30, y: 40 }} from={{ x: 5, y: 6 }} cell={64} walkMs={300} hammer={0} walks={0} wave={0} reduced={false} /></svg>,
    )
    expect(html).toMatch(/translateX\(30px\) translateY\(40px\)/)
  })
})
