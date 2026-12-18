import { buildCardList, type CardManifest } from './types'

/**
 * Every folder in this directory with an index.tsx is a card.
 * To add a card, add a folder. Nothing here needs editing.
 */
const modules = import.meta.glob<{ default: CardManifest }>('./*/index.tsx', { eager: true })

export const cards = buildCardList(modules)
