import { describe, expect, it } from 'vitest'
import { PICTURES } from '../core/pictureAnswers'
import { PICTURE_ART, pictureLabel } from './index'

describe('PICTURE_ART', () => {
  it('has a drawing for every picture id, and nothing else', () => {
    const ids = PICTURES.map((p) => p.id).sort()
    expect(Object.keys(PICTURE_ART).sort()).toEqual(ids)
  })
})

describe('pictureLabel', () => {
  it('gives the letter count as the clue bar shows it, never the answer', () => {
    expect(pictureLabel([3, 3])).toBe('Picture clue, 3,3 letters')
    expect(pictureLabel([7])).toBe('Picture clue, 7 letters')
    for (const p of PICTURES) expect(pictureLabel(p.lengths).toUpperCase()).not.toContain(p.answer)
  })
})
