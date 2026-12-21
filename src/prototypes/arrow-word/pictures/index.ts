import type { ComponentType } from 'react'
import { Duck, Fish, Giraffe, Owl, Penguin, Snail } from './animals'
import { Apple, Banana, Cake, Carrot, HotDog, Pizza } from './food'
import { Bicycle, Clock, Crown, Guitar, Rocket, Sock } from './more'
import { Boot, Cactus, House, Kite, Moon, Teapot } from './things'

/** The drawn picture clue for every id in `PICTURES`: inline SVG, viewBox 0 0 120 120. */
export const PICTURE_ART: Record<string, ComponentType<{ size: number }>> = {
  giraffe: Giraffe,
  'hot-dog': HotDog,
  teapot: Teapot,
  cactus: Cactus,
  kite: Kite,
  apple: Apple,
  banana: Banana,
  fish: Fish,
  house: House,
  moon: Moon,
  snail: Snail,
  owl: Owl,
  pizza: Pizza,
  cake: Cake,
  boot: Boot,
  duck: Duck,
  rocket: Rocket,
  carrot: Carrot,
  penguin: Penguin,
  guitar: Guitar,
  clock: Clock,
  crown: Crown,
  sock: Sock,
  bicycle: Bicycle,
}

/** The picture square's accessible name: the letter count as the clue bar shows it, never the answer. */
export function pictureLabel(lengths: number[]): string {
  return `Picture clue, ${lengths.join(',')} letters`
}
