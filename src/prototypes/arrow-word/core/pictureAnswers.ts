/** Things that can be drawn as a simple cartoon. The answer is what the player types. */
export interface PictureAnswer {
  id: string
  answer: string
  /** Word lengths, e.g. HOTDOG -> [3, 3]. Sums to answer.length. */
  lengths: number[]
}

export const PICTURES: PictureAnswer[] = [
  { id: 'giraffe', answer: 'GIRAFFE', lengths: [7] },
  { id: 'hot-dog', answer: 'HOTDOG', lengths: [3, 3] },
  { id: 'teapot', answer: 'TEAPOT', lengths: [6] },
  { id: 'cactus', answer: 'CACTUS', lengths: [6] },
  { id: 'kite', answer: 'KITE', lengths: [4] },
  { id: 'apple', answer: 'APPLE', lengths: [5] },
  { id: 'banana', answer: 'BANANA', lengths: [6] },
  { id: 'fish', answer: 'FISH', lengths: [4] },
  { id: 'house', answer: 'HOUSE', lengths: [5] },
  { id: 'moon', answer: 'MOON', lengths: [4] },
  { id: 'snail', answer: 'SNAIL', lengths: [5] },
  { id: 'owl', answer: 'OWL', lengths: [3] },
  { id: 'pizza', answer: 'PIZZA', lengths: [5] },
  { id: 'cake', answer: 'CAKE', lengths: [4] },
  { id: 'boot', answer: 'BOOT', lengths: [4] },
  { id: 'duck', answer: 'DUCK', lengths: [4] },
  { id: 'rocket', answer: 'ROCKET', lengths: [6] },
  { id: 'carrot', answer: 'CARROT', lengths: [6] },
  { id: 'penguin', answer: 'PENGUIN', lengths: [7] },
  { id: 'guitar', answer: 'GUITAR', lengths: [6] },
  { id: 'clock', answer: 'CLOCK', lengths: [5] },
  { id: 'crown', answer: 'CROWN', lengths: [5] },
  { id: 'sock', answer: 'SOCK', lengths: [4] },
  { id: 'bicycle', answer: 'BICYCLE', lengths: [7] },
]
