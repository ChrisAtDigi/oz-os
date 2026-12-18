/** Font used for the letters, in both the measuring canvas and the SVG glyphs. */
export const LETTER_FAMILY = "'Arial Black', 'Segoe UI Black', 'Helvetica Neue', Impact, Arial, sans-serif"
export const LETTER_WEIGHT = 900

export interface LetterBox {
  char: string
  /** Size of the glyph's ink box in CSS pixels; also the physics body size. */
  w: number
  h: number
  /** Where the SVG text origin sits inside the ink box. */
  originX: number
  originY: number
  /** Centre of the letter when the word sits in a tidy row on the floor. */
  restX: number
  restY: number
}

export interface WordLayout {
  fontSize: number
  letters: LetterBox[]
}

interface Ink {
  left: number
  right: number
  ascent: number
  descent: number
}

/** Ink bounds of each character at a 100px font size. */
function measureInk(word: string): Ink[] {
  const ctx = document.createElement('canvas').getContext('2d')
  return [...word].map((char) => {
    if (ctx) {
      ctx.font = `${LETTER_WEIGHT} 100px ${LETTER_FAMILY}`
      const m = ctx.measureText(char)
      const ink = {
        left: m.actualBoundingBoxLeft,
        right: m.actualBoundingBoxRight,
        ascent: m.actualBoundingBoxAscent,
        descent: m.actualBoundingBoxDescent,
      }
      if (ink.left + ink.right > 1 && ink.ascent + ink.descent > 1) return ink
    }
    // No canvas, or a font that reports nothing: a plausible capital letter.
    return { left: 0, right: 70, ascent: 72, descent: 0 }
  })
}

/**
 * Work out how big the letters can be for a hero of this size, and where each
 * sits when the word is lined up on the floor.
 *
 * @param fill      fraction of the hero width the tidy row may take
 * @param maxHeight tallest a letter may be, as a fraction of the hero height
 * @param gapEm     gap between letters in the row, in ems
 */
export function layoutWord(
  word: string,
  width: number,
  height: number,
  fill: number,
  maxHeight: number,
  gapEm: number
): WordLayout {
  const inks = measureInk(word)
  const rowAt100 = inks.reduce((sum, k) => sum + k.left + k.right, 0) + gapEm * 100 * (inks.length - 1)
  const tallestAt100 = Math.max(...inks.map((k) => k.ascent + k.descent))
  const fontSize = Math.max(
    28,
    Math.min((width * fill * 100) / rowAt100, (height * maxHeight * 100) / tallestAt100)
  )
  const k = fontSize / 100

  const rowWidth = rowAt100 * k
  let x = (width - rowWidth) / 2
  const letters = inks.map((ink, i): LetterBox => {
    const w = (ink.left + ink.right) * k
    const h = (ink.ascent + ink.descent) * k
    const box: LetterBox = {
      char: word[i],
      w,
      h,
      originX: ink.left * k,
      originY: ink.ascent * k,
      restX: x + w / 2,
      restY: height - h / 2,
    }
    x += w + gapEm * fontSize
    return box
  })

  return { fontSize, letters }
}
