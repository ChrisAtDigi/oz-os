import type { Answer, Cell, Puzzle, Size } from './types'
import { SIZES } from './types'

/**
 * Hand-made puzzles: the fallback when the maker fails, and a fixed set to play.
 * Each is written as literal rows ('#' clue square, '%' picture square, A–Z a letter)
 * plus its answers with their clues and arrow sources; `build` only lays the cells out
 * and lists each clue square's answers. Every puzzle here must pass `checkPuzzle`.
 */
interface Spec {
  size: Size
  seed: number
  rows: string[]
  pictures: { id: string; top: number; left: number }[]
  answers: Omit<Answer, 'length'>[]
}

function build(spec: Spec): Puzzle {
  const answers: Answer[] = spec.answers.map((a) => ({ ...a, length: a.word.length }))
  const cells: Cell[][] = spec.rows.map((line, r) =>
    [...line].map((ch, c): Cell => {
      if (ch === '#') {
        const answerIds = answers.filter((a) => a.from.kind === 'clue' && a.from.row === r && a.from.col === c).map((a) => a.id)
        return { kind: 'clue', answerIds }
      }
      if (ch === '%') {
        const p = spec.pictures.find((x) => r >= x.top && r < x.top + 3 && c >= x.left && c < x.left + 3)!
        return { kind: 'picture', pictureId: p.id, top: p.top, left: p.left }
      }
      return { kind: 'letter', solution: ch }
    }),
  )
  const { cols, rows } = SIZES[spec.size]
  return { size: spec.size, sa: false, seed: spec.seed, rows, cols, cells, answers, fixed: true }
}

const SMALL: Spec[] = [
  {
    size: 'small',
    seed: 22,
    rows: [
      '%%%#H#O#E',
      '%%%HOTDOG',
      '%%%#LID#G',
      '#K#BED#M#',
      '#E###YEAR',
      'OTTER#VIA',
      '#TEN#BELT',
      '#LADDER#E',
      '#E###E#V#',
      'V#HOT#TOO',
      'A#EVE#RIP',
      'N#RAN#ICE',
      '#BOLT#PEN',
    ],
    pictures: [{ id: 'hot-dog', top: 0, left: 0 }],
    answers: [
      { id: 1, row: 0, col: 4, dir: 'down', word: 'HOLE', clue: 'Gap in the ground', lengths: [4], from: { kind: 'clue', row: 0, col: 3, arrow: 'right-then-down' } },
      { id: 2, row: 0, col: 6, dir: 'down', word: 'ODD', clue: 'Not even', lengths: [3], from: { kind: 'clue', row: 0, col: 5, arrow: 'right-then-down' } },
      { id: 3, row: 0, col: 8, dir: 'down', word: 'EGG', clue: 'Breakfast item', lengths: [3], from: { kind: 'clue', row: 0, col: 7, arrow: 'right-then-down' } },
      { id: 4, row: 1, col: 3, dir: 'across', word: 'HOTDOG', clue: '(3,3)', lengths: [3, 3], from: { kind: 'picture', pictureId: 'hot-dog' } },
      { id: 5, row: 1, col: 5, dir: 'down', word: 'TIDY', clue: 'Neat', lengths: [4], from: { kind: 'clue', row: 0, col: 5, arrow: 'down' } },
      { id: 6, row: 2, col: 4, dir: 'across', word: 'LID', clue: 'Pot topper', lengths: [3], from: { kind: 'clue', row: 2, col: 3, arrow: 'right' } },
      { id: 7, row: 3, col: 1, dir: 'down', word: 'KETTLE', clue: 'Tea boiler', lengths: [6], from: { kind: 'clue', row: 3, col: 0, arrow: 'right-then-down' } },
      { id: 8, row: 3, col: 3, dir: 'across', word: 'BED', clue: 'Place to sleep', lengths: [3], from: { kind: 'clue', row: 3, col: 2, arrow: 'right' } },
      { id: 9, row: 3, col: 7, dir: 'down', word: 'MAIL', clue: 'Post', lengths: [4], from: { kind: 'clue', row: 2, col: 7, arrow: 'down' } },
      { id: 10, row: 4, col: 5, dir: 'across', word: 'YEAR', clue: 'Twelve months', lengths: [4], from: { kind: 'clue', row: 4, col: 4, arrow: 'right' } },
      { id: 11, row: 4, col: 6, dir: 'down', word: 'EVER', clue: 'At any time', lengths: [4], from: { kind: 'clue', row: 3, col: 6, arrow: 'down' } },
      { id: 12, row: 4, col: 8, dir: 'down', word: 'RATE', clue: 'Speed or price', lengths: [4], from: { kind: 'clue', row: 3, col: 8, arrow: 'down' } },
      { id: 13, row: 5, col: 0, dir: 'across', word: 'OTTER', clue: 'Playful river swimmer', lengths: [5], from: { kind: 'clue', row: 4, col: 0, arrow: 'down-then-across' } },
      { id: 14, row: 5, col: 2, dir: 'down', word: 'TEA', clue: 'Hot brew', lengths: [3], from: { kind: 'clue', row: 4, col: 2, arrow: 'down' } },
      { id: 15, row: 5, col: 3, dir: 'down', word: 'END', clue: 'Finish', lengths: [3], from: { kind: 'clue', row: 4, col: 3, arrow: 'down' } },
      { id: 16, row: 5, col: 6, dir: 'across', word: 'VIA', clue: 'By way of', lengths: [3], from: { kind: 'clue', row: 5, col: 5, arrow: 'right' } },
      { id: 17, row: 6, col: 1, dir: 'across', word: 'TEN', clue: 'Two fives', lengths: [3], from: { kind: 'clue', row: 6, col: 0, arrow: 'right' } },
      { id: 18, row: 6, col: 5, dir: 'across', word: 'BELT', clue: 'Trouser holder', lengths: [4], from: { kind: 'clue', row: 6, col: 4, arrow: 'right' } },
      { id: 19, row: 6, col: 5, dir: 'down', word: 'BEE', clue: 'Honey maker', lengths: [3], from: { kind: 'clue', row: 5, col: 5, arrow: 'down' } },
      { id: 20, row: 7, col: 1, dir: 'across', word: 'LADDER', clue: 'Rungs to climb', lengths: [6], from: { kind: 'clue', row: 7, col: 0, arrow: 'right' } },
      { id: 21, row: 8, col: 7, dir: 'down', word: 'VOICE', clue: 'Singing sound', lengths: [5], from: { kind: 'clue', row: 7, col: 7, arrow: 'down' } },
      { id: 22, row: 9, col: 0, dir: 'down', word: 'VAN', clue: 'Delivery vehicle', lengths: [3], from: { kind: 'clue', row: 8, col: 0, arrow: 'down' } },
      { id: 23, row: 9, col: 2, dir: 'across', word: 'HOT', clue: 'Very warm', lengths: [3], from: { kind: 'clue', row: 9, col: 1, arrow: 'right' } },
      { id: 24, row: 9, col: 2, dir: 'down', word: 'HERO', clue: 'Brave rescuer', lengths: [4], from: { kind: 'clue', row: 8, col: 2, arrow: 'down' } },
      { id: 25, row: 9, col: 3, dir: 'down', word: 'OVAL', clue: 'Egg shape', lengths: [4], from: { kind: 'clue', row: 8, col: 3, arrow: 'down' } },
      { id: 26, row: 9, col: 4, dir: 'down', word: 'TENT', clue: 'Camper\'s shelter', lengths: [4], from: { kind: 'clue', row: 8, col: 4, arrow: 'down' } },
      { id: 27, row: 9, col: 6, dir: 'across', word: 'TOO', clue: 'Also', lengths: [3], from: { kind: 'clue', row: 9, col: 5, arrow: 'right' } },
      { id: 28, row: 9, col: 6, dir: 'down', word: 'TRIP', clue: 'Journey', lengths: [4], from: { kind: 'clue', row: 8, col: 6, arrow: 'down' } },
      { id: 29, row: 9, col: 8, dir: 'down', word: 'OPEN', clue: 'Not shut', lengths: [4], from: { kind: 'clue', row: 8, col: 8, arrow: 'down' } },
      { id: 30, row: 10, col: 2, dir: 'across', word: 'EVE', clue: 'Night before', lengths: [3], from: { kind: 'clue', row: 10, col: 1, arrow: 'right' } },
      { id: 31, row: 10, col: 6, dir: 'across', word: 'RIP', clue: 'Tear', lengths: [3], from: { kind: 'clue', row: 10, col: 5, arrow: 'right' } },
      { id: 32, row: 11, col: 2, dir: 'across', word: 'RAN', clue: 'Sprinted', lengths: [3], from: { kind: 'clue', row: 11, col: 1, arrow: 'right' } },
      { id: 33, row: 11, col: 6, dir: 'across', word: 'ICE', clue: 'Frozen water', lengths: [3], from: { kind: 'clue', row: 11, col: 5, arrow: 'right' } },
      { id: 34, row: 12, col: 1, dir: 'across', word: 'BOLT', clue: 'Door fastener', lengths: [4], from: { kind: 'clue', row: 12, col: 0, arrow: 'right' } },
      { id: 35, row: 12, col: 6, dir: 'across', word: 'PEN', clue: 'Writing tool', lengths: [3], from: { kind: 'clue', row: 12, col: 5, arrow: 'right' } },
    ],
  },
]

const MEDIUM: Spec[] = [
  {
    size: 'medium',
    seed: 100010,
    rows: [
      '%%%#B#G#P##',
      '%%%KITE#ARC',
      '%%%#T#C#SEA',
      '#L#SEEK#TAB',
      '#LOT#ROYAL#',
      '#AROMA#O##F',
      '#MAP##NURSE',
      'RAN#ZOO#OUR',
      '##G#E#DRAIN',
      'CLEAR##ART#',
      '#A#POWER##F',
      'TYPE#H#ELSE',
      '%%%#OAT#EAR',
      '%%%OWL#HAIR',
      '%%%#EEL#FLY',
    ],
    pictures: [{ id: 'kite', top: 0, left: 0 }, { id: 'owl', top: 12, left: 0 }],
    answers: [
      { id: 1, row: 0, col: 4, dir: 'down', word: 'BITE', clue: 'Chomp', lengths: [4], from: { kind: 'clue', row: 0, col: 3, arrow: 'right-then-down' } },
      { id: 2, row: 0, col: 6, dir: 'down', word: 'GECKO', clue: 'Wall-climbing lizard', lengths: [5], from: { kind: 'clue', row: 0, col: 5, arrow: 'right-then-down' } },
      { id: 3, row: 0, col: 8, dir: 'down', word: 'PASTA', clue: 'Spaghetti or penne', lengths: [5], from: { kind: 'clue', row: 0, col: 7, arrow: 'right-then-down' } },
      { id: 4, row: 1, col: 3, dir: 'across', word: 'KITE', clue: '(4)', lengths: [4], from: { kind: 'picture', pictureId: 'kite' } },
      { id: 5, row: 1, col: 8, dir: 'across', word: 'ARC', clue: 'Curved line', lengths: [3], from: { kind: 'clue', row: 1, col: 7, arrow: 'right' } },
      { id: 6, row: 1, col: 9, dir: 'down', word: 'REAL', clue: 'Genuine', lengths: [4], from: { kind: 'clue', row: 0, col: 9, arrow: 'down' } },
      { id: 7, row: 1, col: 10, dir: 'down', word: 'CAB', clue: 'Taxi', lengths: [3], from: { kind: 'clue', row: 0, col: 10, arrow: 'down' } },
      { id: 8, row: 2, col: 8, dir: 'across', word: 'SEA', clue: 'Salt water', lengths: [3], from: { kind: 'clue', row: 2, col: 7, arrow: 'right' } },
      { id: 9, row: 3, col: 1, dir: 'down', word: 'LLAMA', clue: 'Spitting pack animal', lengths: [5], from: { kind: 'clue', row: 3, col: 0, arrow: 'right-then-down' } },
      { id: 10, row: 3, col: 3, dir: 'across', word: 'SEEK', clue: 'Look for', lengths: [4], from: { kind: 'clue', row: 2, col: 3, arrow: 'down-then-across' } },
      { id: 11, row: 3, col: 3, dir: 'down', word: 'STOP', clue: 'Halt', lengths: [4], from: { kind: 'clue', row: 3, col: 2, arrow: 'right-then-down' } },
      { id: 12, row: 3, col: 5, dir: 'down', word: 'ERA', clue: 'Period of history', lengths: [3], from: { kind: 'clue', row: 2, col: 5, arrow: 'down' } },
      { id: 13, row: 3, col: 8, dir: 'across', word: 'TAB', clue: 'Drink bill', lengths: [3], from: { kind: 'clue', row: 3, col: 7, arrow: 'right' } },
      { id: 14, row: 4, col: 1, dir: 'across', word: 'LOT', clue: 'Plenty', lengths: [3], from: { kind: 'clue', row: 4, col: 0, arrow: 'right' } },
      { id: 15, row: 4, col: 2, dir: 'down', word: 'ORANGE', clue: 'Citrus fruit', lengths: [6], from: { kind: 'clue', row: 3, col: 2, arrow: 'down' } },
      { id: 16, row: 4, col: 5, dir: 'across', word: 'ROYAL', clue: 'Of a king', lengths: [5], from: { kind: 'clue', row: 4, col: 4, arrow: 'right' } },
      { id: 17, row: 4, col: 7, dir: 'down', word: 'YOU', clue: 'The person addressed', lengths: [3], from: { kind: 'clue', row: 3, col: 7, arrow: 'down' } },
      { id: 18, row: 5, col: 1, dir: 'across', word: 'AROMA', clue: 'Pleasant smell', lengths: [5], from: { kind: 'clue', row: 5, col: 0, arrow: 'right' } },
      { id: 19, row: 5, col: 10, dir: 'down', word: 'FERN', clue: 'Leafy green plant', lengths: [4], from: { kind: 'clue', row: 4, col: 10, arrow: 'down' } },
      { id: 20, row: 6, col: 1, dir: 'across', word: 'MAP', clue: 'Guide to places', lengths: [3], from: { kind: 'clue', row: 6, col: 0, arrow: 'right' } },
      { id: 21, row: 6, col: 6, dir: 'across', word: 'NURSE', clue: 'Hospital carer', lengths: [5], from: { kind: 'clue', row: 6, col: 5, arrow: 'right' } },
      { id: 22, row: 6, col: 6, dir: 'down', word: 'NOD', clue: 'Head bob for yes', lengths: [3], from: { kind: 'clue', row: 5, col: 6, arrow: 'down' } },
      { id: 23, row: 6, col: 8, dir: 'down', word: 'ROAR', clue: 'Lion\'s call', lengths: [4], from: { kind: 'clue', row: 5, col: 8, arrow: 'down' } },
      { id: 24, row: 6, col: 9, dir: 'down', word: 'SUIT', clue: 'Jacket and trousers', lengths: [4], from: { kind: 'clue', row: 5, col: 9, arrow: 'down' } },
      { id: 25, row: 7, col: 0, dir: 'across', word: 'RAN', clue: 'Sprinted', lengths: [3], from: { kind: 'clue', row: 6, col: 0, arrow: 'down-then-across' } },
      { id: 26, row: 7, col: 4, dir: 'across', word: 'ZOO', clue: 'Animal park', lengths: [3], from: { kind: 'clue', row: 7, col: 3, arrow: 'right' } },
      { id: 27, row: 7, col: 4, dir: 'down', word: 'ZERO', clue: 'Nothing', lengths: [4], from: { kind: 'clue', row: 6, col: 4, arrow: 'down' } },
      { id: 28, row: 7, col: 8, dir: 'across', word: 'OUR', clue: 'Belonging to us', lengths: [3], from: { kind: 'clue', row: 7, col: 7, arrow: 'right' } },
      { id: 29, row: 8, col: 6, dir: 'across', word: 'DRAIN', clue: 'Sink outlet', lengths: [5], from: { kind: 'clue', row: 8, col: 5, arrow: 'right' } },
      { id: 30, row: 8, col: 7, dir: 'down', word: 'RARE', clue: 'Seldom seen', lengths: [4], from: { kind: 'clue', row: 7, col: 7, arrow: 'down' } },
      { id: 31, row: 9, col: 0, dir: 'across', word: 'CLEAR', clue: 'Transparent', lengths: [5], from: { kind: 'clue', row: 8, col: 0, arrow: 'down-then-across' } },
      { id: 32, row: 9, col: 1, dir: 'down', word: 'LAY', clue: 'Put down', lengths: [3], from: { kind: 'clue', row: 8, col: 1, arrow: 'down' } },
      { id: 33, row: 9, col: 3, dir: 'down', word: 'APE', clue: 'Large primate', lengths: [3], from: { kind: 'clue', row: 8, col: 3, arrow: 'down' } },
      { id: 34, row: 9, col: 7, dir: 'across', word: 'ART', clue: 'Painting or drawing', lengths: [3], from: { kind: 'clue', row: 9, col: 6, arrow: 'right' } },
      { id: 35, row: 10, col: 3, dir: 'across', word: 'POWER', clue: 'Plug supply', lengths: [5], from: { kind: 'clue', row: 10, col: 2, arrow: 'right' } },
      { id: 36, row: 10, col: 5, dir: 'down', word: 'WHALE', clue: 'Giant sea mammal', lengths: [5], from: { kind: 'clue', row: 9, col: 5, arrow: 'down' } },
      { id: 37, row: 10, col: 10, dir: 'down', word: 'FERRY', clue: 'Boat across a river', lengths: [5], from: { kind: 'clue', row: 9, col: 10, arrow: 'down' } },
      { id: 38, row: 11, col: 0, dir: 'across', word: 'TYPE', clue: 'Tap keys', lengths: [4], from: { kind: 'clue', row: 10, col: 0, arrow: 'down-then-across' } },
      { id: 39, row: 11, col: 7, dir: 'across', word: 'ELSE', clue: 'Otherwise', lengths: [4], from: { kind: 'clue', row: 11, col: 6, arrow: 'right' } },
      { id: 40, row: 11, col: 8, dir: 'down', word: 'LEAF', clue: 'Tree\'s green blade', lengths: [4], from: { kind: 'clue', row: 10, col: 8, arrow: 'down' } },
      { id: 41, row: 11, col: 9, dir: 'down', word: 'SAIL', clue: 'Boat canvas', lengths: [4], from: { kind: 'clue', row: 10, col: 9, arrow: 'down' } },
      { id: 42, row: 12, col: 4, dir: 'across', word: 'OAT', clue: 'Porridge grain', lengths: [3], from: { kind: 'clue', row: 12, col: 3, arrow: 'right' } },
      { id: 43, row: 12, col: 4, dir: 'down', word: 'OWE', clue: 'Be in debt', lengths: [3], from: { kind: 'clue', row: 11, col: 4, arrow: 'down' } },
      { id: 44, row: 12, col: 8, dir: 'across', word: 'EAR', clue: 'Side-of-head organ', lengths: [3], from: { kind: 'clue', row: 12, col: 7, arrow: 'right' } },
      { id: 45, row: 13, col: 3, dir: 'across', word: 'OWL', clue: '(3)', lengths: [3], from: { kind: 'picture', pictureId: 'owl' } },
      { id: 46, row: 13, col: 7, dir: 'across', word: 'HAIR', clue: 'Locks', lengths: [4], from: { kind: 'clue', row: 13, col: 6, arrow: 'right' } },
      { id: 47, row: 14, col: 4, dir: 'across', word: 'EEL', clue: 'Slippery fish', lengths: [3], from: { kind: 'clue', row: 14, col: 3, arrow: 'right' } },
      { id: 48, row: 14, col: 8, dir: 'across', word: 'FLY', clue: 'Buzzing pest', lengths: [3], from: { kind: 'clue', row: 14, col: 7, arrow: 'right' } },
    ],
  },
]

export const FIXED: Record<Size, Puzzle[]> = {
  small: SMALL.map(build),
  medium: MEDIUM.map(build),
}
