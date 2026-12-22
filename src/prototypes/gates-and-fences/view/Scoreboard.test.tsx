import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ActionBar } from './ActionBar'
import { Scoreboard } from './Scoreboard'

const board = (over: Partial<Parameters<typeof Scoreboard>[0]> = {}) =>
  renderToStaticMarkup(
    <Scoreboard names={['Pip', 'Moss']} colours={['tomato', 'teal']} scores={[3, 5]} turn={1} banner={false} reduced={false} {...over} />,
  )

const bar = (over: Partial<Parameters<typeof ActionBar>[0]> = {}) =>
  renderToStaticMarkup(
    <ActionBar gateLeft gateArmed={false} canUndo showUndo onGate={() => {}} onUndo={() => {}} {...over} />,
  )

describe('Scoreboard', () => {
  it("announces whose turn it is", () => {
    const html = board({ turn: 1 })
    expect(html).toContain('role="status"')
    expect(html).toContain("Moss&#x27;s turn")
  })

  it('shows both scores and names', () => {
    const html = board()
    expect(html).toContain('Pip')
    expect(html).toContain('Moss')
    expect(html).toContain('data-score="3"')
    expect(html).toContain('data-score="5"')
  })

  it('shows the banner only when asked', () => {
    expect(board({ banner: false })).not.toContain('data-banner')
    expect(board({ banner: true })).toContain('data-banner')
  })

  it('marks the active side', () => {
    expect(board({ turn: 0 })).toContain('data-active="0"')
  })

  it('renders when reduced', () => {
    expect(board({ reduced: true, banner: true })).toContain('data-banner')
  })
})

describe('ActionBar', () => {
  it('disables Gate when none is left', () => {
    expect(bar({ gateLeft: false })).toMatch(/<button[^>]*disabled[^>]*>[^<]*Gate/)
    expect(bar({ gateLeft: true })).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*Gate/)
  })

  it('reflects the armed gate with aria-pressed', () => {
    expect(bar({ gateArmed: true })).toContain('aria-pressed="true"')
    expect(bar({ gateArmed: false })).toContain('aria-pressed="false"')
  })

  it('hides Undo when showUndo is false', () => {
    expect(bar({ showUndo: false })).not.toContain('Undo')
    expect(bar({ showUndo: true })).toContain('Undo')
  })

  it('disables Undo when nothing to undo', () => {
    expect(bar({ canUndo: false })).toMatch(/<button[^>]*disabled[^>]*>[^<]*Undo/)
  })
})
