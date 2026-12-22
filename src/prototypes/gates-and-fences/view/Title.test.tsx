import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { End, countedScores, winnerShown } from './End'
import { Title } from './Title'

const rec = { lamb: { won: 0, lost: 0, tied: 0 }, sheepdog: { won: 1, lost: 0, tied: 0 }, fox: { won: 3, lost: 0, tied: 0 } }
const title = (over: Partial<Parameters<typeof Title>[0]> = {}) =>
  renderToStaticMarkup(
    <Title resumable={false} largeFits record={rec} onStart={() => {}} onResume={() => {}} {...over} />,
  )

describe('Title', () => {
  it('offers both modes', () => {
    const html = title()
    expect(html).toContain('Play the computer')
    expect(html).toContain('Two players')
    expect(html).not.toContain('Carry on')
  })

  it('offers Carry on when a game is saved', () => {
    expect(title({ resumable: true })).toContain('Carry on')
  })
})

describe('Title size step', () => {
  it('greys out Large when it does not fit', () => {
    const html = title({ largeFits: false, startAt: 'size' })
    expect(html).toContain('Needs a bigger screen')
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Large/)
    expect(html).toContain('Save your gate for the end!')
  })
  it('allows Large when it fits', () => {
    const html = title({ startAt: 'size' })
    expect(html).not.toContain('Needs a bigger screen')
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>Large/)
  })
})

describe('Title level and colour steps', () => {
  it('shows level lines and records only for wins', () => {
    const html = title({ startAt: 'level' })
    expect(html).toContain('Easy and gentle')
    expect(html).toContain('Careful, but fair')
    expect(html).toContain('Tricky! Plans ahead')
    expect(html).toContain('Beaten once')
    expect(html).toContain('Beaten 3 times')
    expect(html.match(/Beaten/g)).toHaveLength(2)
  })
  it('labels colour steps', () => {
    const html = title({ startAt: 'colours' })
    expect(html).toContain('Pick Pip&#x27;s colour')
    for (const c of ['Tomato', 'Teal', 'Sunflower', 'Violet']) expect(html).toContain(c)
  })
})

describe('End', () => {
  const end = (result: 0 | 1 | 'tie') =>
    renderToStaticMarkup(
      <End names={['Pip', 'Moss']} colours={['tomato', 'teal']} scores={[7, 4]} result={result} reduced onAgain={() => {}} onMenu={() => {}} />,
    )
  it('names the winner and offers both buttons', () => {
    const html = end(0)
    expect(html).toContain('Pip wins!')
    expect(html).toContain('Play again')
    expect(html).toContain('Menu')
  })
  it('says tie', () => {
    expect(end('tie')).toContain('It&#x27;s a tie! Both farms win.')
  })
})

describe('countedScores', () => {
  it('counts the first farmer, then the second', () => {
    expect(countedScores([3, 2], 0)).toEqual([0, 0])
    expect(countedScores([3, 2], 2)).toEqual([2, 0])
    expect(countedScores([3, 2], 3)).toEqual([3, 0])
    expect(countedScores([3, 2], 4)).toEqual([3, 1])
    expect(countedScores([3, 2], 9)).toEqual([3, 2])
  })
})

describe('winnerShown', () => {
  it('shows when reduced motion is on, even mid-count', () => {
    expect(winnerShown(true, 2, 11)).toBe(true)
  })
  it('shows when the count has finished, and not before', () => {
    expect(winnerShown(false, 11, 11)).toBe(true)
    expect(winnerShown(false, 10, 11)).toBe(false)
  })
})
