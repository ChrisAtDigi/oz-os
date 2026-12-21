import type { Size } from './types'

/** Friendly words that start a puzzle code. None ends in "SA", so a code typed without dashes is never ambiguous. */
export const CODE_WORDS: string[] = [
  'ZEBRA', 'PANDA', 'KOALA', 'OTTER', 'LEMUR', 'TIGER', 'EAGLE', 'HERON', 'ROBIN', 'FINCH',
  'WHALE', 'SHARK', 'TURTLE', 'BADGER', 'BEAVER', 'RABBIT', 'HORSE', 'SHEEP', 'LLAMA', 'ALPACA',
  'CAMEL', 'MOOSE', 'BISON', 'MOUSE', 'GIRAFFE', 'DOLPHIN', 'HAMSTER', 'PUFFIN', 'GECKO', 'FALCON',
  'APPLE', 'MANGO', 'PEACH', 'GRAPE', 'LEMON', 'MELON', 'BERRY', 'CHERRY', 'BANANA', 'ORANGE',
  'PAPAYA', 'GUAVA', 'KIWI', 'LIME', 'PEAR', 'APRICOT', 'PLUM', 'COCONUT', 'RAISIN', 'QUINCE',
  'RAIN', 'SNOW', 'CLOUD', 'STORM', 'BREEZE', 'WINDY', 'SUNNY', 'FROST', 'MISTY', 'RAINBOW',
  'THUNDER', 'SHOWER', 'FOGGY', 'DRIZZLE', 'SUNSET', 'SUNRISE', 'RIVER', 'OCEAN', 'FOREST', 'MEADOW',
  'VALLEY', 'CANYON', 'ISLAND', 'BEACH', 'LAKE', 'POND', 'CREEK', 'DESERT', 'GARDEN', 'DAISY',
  'TULIP', 'MAPLE', 'BIRCH', 'WILLOW', 'CEDAR', 'PEBBLE', 'CORAL', 'REEF', 'MOSS', 'FERN',
  'CLOVER', 'ACORN', 'BREEZY', 'COMET', 'MEADOWS', 'SPRING', 'SUMMER', 'AUTUMN', 'WINTER', 'POPPY',
]

export interface CodeParts {
  size: Size
  sa: boolean
  /** 0 … 999_999: `wordIndex * 10_000 + digits`. */
  seed: number
}

export type ParseResult = { ok: true; parts: CodeParts } | { ok: false; reason: string }

const SIZE_LETTER: Record<Size, string> = { small: 'S', medium: 'M' }
const NOT_A_CODE = "That doesn't look like a puzzle code"

/** The code for these parts, e.g. `S-ZEBRA-4821` or `M-ZEBRA-4821-SA`. */
export function toCode(p: CodeParts): string {
  const seed = ((Math.floor(p.seed) % 1_000_000) + 1_000_000) % 1_000_000
  const word = CODE_WORDS[Math.floor(seed / 10_000)]
  const digits = String(seed % 10_000).padStart(4, '0')
  return `${SIZE_LETTER[p.size]}-${word}-${digits}${p.sa ? '-SA' : ''}`
}

/** Read a typed code. Forgiving about case, spaces, dashes and missing separators. */
export function parseCode(text: string): ParseResult {
  if (!/^[\x20-\x7E\t\r\n]*$/.test(text)) return { ok: false, reason: NOT_A_CODE }
  const compact = text.toUpperCase().replace(/[-\s]/g, '')
  if (compact === '' || !/^[A-Z0-9]+$/.test(compact)) return { ok: false, reason: NOT_A_CODE }

  const size: Size | null = compact[0] === 'S' ? 'small' : compact[0] === 'M' ? 'medium' : null
  if (size === null) return { ok: false, reason: 'Start with S or M' }

  let rest = compact.slice(1)
  const sa = rest.endsWith('SA')
  if (sa) rest = rest.slice(0, -2)

  const m = /^([A-Z]*)([0-9]*)$/.exec(rest)
  if (!m) return { ok: false, reason: NOT_A_CODE }
  const [, word, digits] = m
  if (digits.length !== 4) return { ok: false, reason: 'End with four digits' }
  const index = CODE_WORDS.indexOf(word)
  if (index < 0) return { ok: false, reason: "That word isn't one of ours" }
  return { ok: true, parts: { size, sa, seed: index * 10_000 + Number(digits) } }
}
