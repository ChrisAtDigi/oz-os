import type { ComponentType } from 'react'

export type SectionId = 'colour' | 'micro' | 'timing' | 'laws' | 'hero' | 'extras'

export interface Section {
  id: SectionId
  number: string
  label: string
  blurb: string
}

/** The six sections of UI-motion-prototypes-spec.md, in order. */
export const sections: Section[] = [
  { id: 'colour', number: '1', label: 'Colour', blurb: 'One colour in, a balanced palette out.' },
  { id: 'micro', number: '2', label: 'Micro-interactions', blurb: 'Small components, crafted.' },
  { id: 'timing', number: '3', label: 'Timing principles', blurb: 'How long, how fast, and in what order.' },
  { id: 'laws', number: '4', label: 'UX laws', blurb: 'Rules of thumb that make interfaces faster to use.' },
  { id: 'hero', number: '5', label: 'Hero effects', blurb: 'Page-sized effects for a studio site.' },
  { id: 'extras', number: '6', label: 'Extra prototypes', blurb: 'Ideas added after the review. Every value here is a suggestion to test.' },
]

/** A number one card owns and can be tuned in its focus view. */
export interface ParamDef {
  key: string
  label: string
  default: number
  min: number
  max: number
  step: number
  unit?: string
}

export interface DemoProps {
  /** false = the naive "Before" version, true = the crafted "After" version. */
  crafted: boolean
  /** Live values of this card's declared parameters. */
  params: Record<string, number>
}

export interface CardManifest {
  /** Unique, kebab-case. Should match the folder name. */
  id: string
  /** Where the card appears. A card may be listed in more than one section. */
  entries: { number: string; section: SectionId }[]
  title: string
  /** One line naming what the crafted version does. Shown on the label strip. */
  principle: string
  /** Short caption for the Before pane, for example "Rigid knob". */
  before: string
  /** Short caption for the After pane, for example "Stretches in motion". */
  after: string
  /** Numbers that belong to this card only. Never write them in the component. */
  params?: ParamDef[]
  /** Plays by itself when scrolled into view (and on replay). */
  autoplay?: boolean
  /** 'compare' shows Before and After; 'single' shows one full-width demo. */
  layout?: 'compare' | 'single'
  /** For cards that open a full prototype (hero effects, colour tool). */
  opens?: string
  Demo: ComponentType<DemoProps>
}

export function defaultParams(card: CardManifest): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of card.params ?? []) out[p.key] = p.default
  return out
}

/** Merge saved overrides over defaults, ignoring stale keys and clamping. */
export function resolveParams(
  card: CardManifest,
  overrides: Record<string, number> | undefined
): Record<string, number> {
  const out = defaultParams(card)
  if (!overrides) return out
  for (const p of card.params ?? []) {
    const v = overrides[p.key]
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[p.key] = Math.min(p.max, Math.max(p.min, v))
    }
  }
  return out
}

/** Sort key for spec numbers like "2.10" so that 2.2 comes before 2.10. */
export function numberSortKey(number: string): number {
  const [major, minor = '0'] = number.split('.')
  return Number(major) * 1000 + Number(minor)
}

export interface SectionCard {
  number: string
  card: CardManifest
}

/** Cards for one section, ordered by their spec number. */
export function cardsForSection(cards: CardManifest[], section: SectionId): SectionCard[] {
  const out: SectionCard[] = []
  for (const card of cards) {
    for (const entry of card.entries) {
      if (entry.section === section) out.push({ number: entry.number, card })
    }
  }
  return out.sort((a, b) => numberSortKey(a.number) - numberSortKey(b.number))
}

/** Throws on a missing or duplicate card id. */
export function buildCardList(modules: Record<string, { default?: CardManifest }>): CardManifest[] {
  const seen = new Map<string, string>()
  const cards: CardManifest[] = []
  for (const [path, mod] of Object.entries(modules)) {
    const card = mod.default
    if (!card || !card.id) throw new Error(`Card at ${path} must default-export a manifest with an id`)
    const earlier = seen.get(card.id)
    if (earlier) throw new Error(`Duplicate card id "${card.id}" in ${path} and ${earlier}`)
    seen.set(card.id, path)
    cards.push(card)
  }
  return cards
}
