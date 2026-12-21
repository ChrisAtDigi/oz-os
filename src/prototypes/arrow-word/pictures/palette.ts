/**
 * The pictures' own fixed palette (the one exception to tokens-only colour in Arrow Word):
 * every picture is drawn in the same colours whatever the OZ theme.
 * A tone is three bands of one hue: light, mid, shadow.
 */
export type Tone = readonly [light: string, mid: string, shadow: string]

/** Outline ink. */
export const INK = '#2b2233'

export const TONE = {
  yellow: ['#fff08a', '#ffd43b', '#e0a91f'],
  sun: ['#ffd970', '#f4b93e', '#d08a26'],
  gold: ['#fff09a', '#ffd23f', '#d9a020'],
  cream: ['#fff6e2', '#f6dfb2', '#d8b77e'],
  bun: ['#f8cd88', '#e0a258', '#b57834'],
  wood: ['#ffcf8a', '#f0a54a', '#c47a2a'],
  brown: ['#d39a62', '#b07440', '#82522a'],
  darkWood: ['#a2703f', '#7f5430', '#5c3a1f'],
  orange: ['#ffb066', '#ff8a2a', '#d1631a'],
  terracotta: ['#f4a46e', '#d97a45', '#a95730'],
  red: ['#ff8a7a', '#e8483e', '#b02f2a'],
  sausage: ['#ef8b70', '#cc5c44', '#9c3d2e'],
  pink: ['#ffd3e3', '#ff9ec4', '#e0709c'],
  green: ['#a6e07e', '#66b84a', '#3f8a30'],
  sage: ['#d5ecb0', '#a9d47a', '#7fa955'],
  teal: ['#8fe0d8', '#3fb8ae', '#2a8a82'],
  blue: ['#9fd8ff', '#4aa8ec', '#2f78b8'],
  water: ['#c4ecff', '#86ccf2', '#529fd0'],
  navy: ['#56607a', '#343c50', '#1f2534'],
  white: ['#ffffff', '#eef2f7', '#c9d3e0'],
  grey: ['#e6e9ef', '#b9c0cc', '#8a93a3'],
  owl: ['#d0a273', '#a8774c', '#7a5233'],
  moon: ['#fff6c4', '#ffe375', '#e0b43a'],
} as const satisfies Record<string, Tone>
