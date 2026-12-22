export type Size = 'small' | 'medium' | 'large'
/** Pens per side. */
export const PENS: Record<Size, number> = { small: 3, medium: 4, large: 5 }

export type AnimalKind = 'sheep' | 'cow' | 'goose'
export const ANIMAL_POINTS: Record<AnimalKind, number> = { sheep: 1, cow: 2, goose: 3 }
/** Inclusive [min, max] number of each rarer animal on a board. */
export const ANIMAL_MIX: Record<Size, { goose: [number, number]; cow: [number, number] }> = {
  small: { goose: [1, 1], cow: [3, 3] },
  medium: { goose: [1, 2], cow: [5, 5] },
  large: { goose: [2, 3], cow: [7, 8] },
}

export const MIN_CELL_PX = 56
/** A tap builds a fence only within max(TAP_BAND_MIN_PX, cell * TAP_BAND_CELL) px of its line, so tapping an animal in a pen's middle builds nothing. */
export const TAP_BAND_MIN_PX = 22
export const TAP_BAND_CELL = 0.3
export const COMPUTER_DELAY_MS = 700
export const INPUT_LOCK_MAX_MS = 600
export const WALK_MS = { min: 300, perStep: 30, max: 450 }
export const LAMB_TAKE_CHANCE = 0.5

// Drawing colours (not theme tokens). Farmer values contrast-checked at 3:1+ against --color-surface in all seven themes.
export const FARMER_COLOURS = { tomato: '#E5533D', teal: '#14917F', sunflower: '#A87D00', violet: '#8E6BE0' }
export type FarmerColour = keyof typeof FARMER_COLOURS

export const ANIMAL_COLOURS = {
  wool: '#FFF6E5',
  cowBody: '#FFFFFF',
  cowPatch: '#5B4636',
  gooseGold: '#F5C542',
  outline: '#4A3B32',
}

// Motion constants for the view (durations stretch with slow motion; curves come from OZ tokens).
export const BOB_MS = 1800
export const HAMMER_SWING = { angles: [0, -50, 12, 0], times: [0, 0.35, 0.65, 1] }
/** One wave of the farmer's arm (stretches with slow motion). */
export const WAVE_MS = 800
export const WAVE_SWING = { angles: [0, -35, -10, -35, 0], times: [0, 0.25, 0.5, 0.75, 1] }
/** A new fence pops from this scale to 1. */
export const FENCE_POP_FROM = 0.6

/** Score digits roll like an odometer over this long (stretches with slow motion). */
export const SCORE_ROLL_MS = 400
/** The score digit travels this fraction of its height when rolling. */
export const SCORE_ROLL_TRAVEL = 0.9
/** The turn banner slides in from this many pixels above its resting place. */
export const BANNER_SLIDE_PX = 24

/** The end screen counts each score up one point per this many milliseconds. */
export const END_COUNT_STEP_MS = 140

/** The fence's pop (or, with reduced motion, its fade) after the farmer arrives. */
export const POP_MS = 150
/** The two-player turn banner shows for this long. */
export const BANNER_MS = 1000
/** px kept clear round the paddock inside its area (the idle farmers stand in it). */
export const BOARD_PAD_PX = 36
/** px the scoreboard, action bar and gaps take from the window's height (for the title's Large check). */
export const CHROME_PX = 150
/** A farmer is this many cells tall. */
export const FARMER_CELLS_TALL = 0.75
/** The idle farmer stands this many cells out from its corner post. */
export const FARMER_IDLE_OFFSET = 0.3
