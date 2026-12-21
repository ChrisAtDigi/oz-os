import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ClueBar } from './ClueBar'
import { legalFixture } from './core/testPuzzles'

describe('ClueBar', () => {
  const answer = legalFixture().answers[0]

  it('shows the clue', () => {
    const html = renderToStaticMarkup(<ClueBar answer={answer} notQuite={false} />)
    expect(html).toContain(answer.clue)
    expect(html).not.toContain('Not quite')
  })

  it('keeps the clue readable while "Not quite" shows', () => {
    const html = renderToStaticMarkup(<ClueBar answer={answer} notQuite />)
    expect(html).toContain(answer.clue)
    expect(html).toContain('Not quite')
    expect(html).toMatch(/role="status"[^>]*>[^<]*Not quite/)
  })

  it('still says "Not quite" with no answer selected', () => {
    const html = renderToStaticMarkup(<ClueBar answer={null} notQuite />)
    expect(html).toContain('Not quite')
  })
})
