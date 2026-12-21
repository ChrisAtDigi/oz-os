export type Size = 'small' | 'medium'
export const SIZES: Record<Size, { cols: number; rows: number; pictures: number }> = {
  small: { cols: 9, rows: 13, pictures: 1 },
  medium: { cols: 11, rows: 15, pictures: 2 },
}
export type Dir = 'across' | 'down'
/** How the arrow is drawn: straight right/down, or bent. */
export type Arrow = 'right' | 'down' | 'down-then-across' | 'right-then-down'
export type Cell =
  | { kind: 'letter'; solution: string }
  | { kind: 'clue'; answerIds: number[] } // 1 or 2
  | { kind: 'picture'; pictureId: string; top: number; left: number } // every cell of the 3×3 block
export interface Answer {
  id: number
  row: number
  col: number
  dir: Dir
  length: number
  word: string
  clue: string
  /** [n] or e.g. [3,3] */
  lengths: number[]
  from: { kind: 'clue'; row: number; col: number; arrow: Arrow } | { kind: 'picture'; pictureId: string }
}
export interface Puzzle {
  size: Size
  sa: boolean
  seed: number
  rows: number
  cols: number
  cells: Cell[][]
  answers: Answer[]
  fixed: boolean
}
