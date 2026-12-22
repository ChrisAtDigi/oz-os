import type { ComponentType } from 'react'

/** Props every prototype's root component receives. */
export interface PrototypeProps {
  windowId: string
}

/**
 * A prototype describes itself with one of these, default-exported from
 * `src/prototypes/<id>/index.ts`. That file is the only thing needed for it to
 * appear in the launcher.
 */
export interface PrototypeManifest {
  /** Unique, kebab-case. Should match the folder name. */
  id: string
  title: string
  /** An emoji or short glyph. */
  icon: string
  /** Launcher group, for example "Motion", "Data", "Hero effect". */
  category: string
  /** One line shown in the launcher. */
  description: string
  defaultWidth?: number
  defaultHeight?: number
  /** Open filling the workspace. Used by full-page prototypes. */
  startMaximized?: boolean
  /** Part of OZ itself (Settings, launcher) and not an idea being tested. */
  system?: boolean
  /** Always shown in the dock. */
  pinned?: boolean
  /** Position among pinned dock items; lower comes first. */
  dockOrder?: number
  /** A game with its own pause screen: the tablet nav bar shows a Pause button for it. */
  pausable?: boolean
  /** Lazily load the component so its code is fetched only when opened. */
  load: () => Promise<{ default: ComponentType<PrototypeProps> }>
}

export interface Registry {
  /** Sorted by category, then title. */
  list: PrototypeManifest[]
  byId: Record<string, PrototypeManifest>
  /** Non-system prototypes grouped by category, categories in A–Z order. */
  groups: { category: string; items: PrototypeManifest[] }[]
  /** Pinned items in dock order. */
  pinned: PrototypeManifest[]
}

/**
 * Build the registry from discovered modules, keyed by file path.
 * Throws on a missing or duplicated id so the mistake is seen immediately.
 */
export function buildRegistry(modules: Record<string, { default?: PrototypeManifest }>): Registry {
  const byId: Record<string, PrototypeManifest> = {}
  const seenAt: Record<string, string> = {}

  for (const [path, mod] of Object.entries(modules)) {
    const manifest = mod.default
    if (!manifest || typeof manifest.id !== 'string' || manifest.id === '') {
      throw new Error(`Prototype at ${path} must default-export a manifest with an id`)
    }
    if (byId[manifest.id]) {
      throw new Error(
        `Duplicate prototype id "${manifest.id}" in ${path} and ${seenAt[manifest.id]}`
      )
    }
    byId[manifest.id] = manifest
    seenAt[manifest.id] = path
  }

  const list = Object.values(byId).sort(
    (a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title)
  )

  const groups: Registry['groups'] = []
  for (const item of list) {
    if (item.system) continue
    const last = groups[groups.length - 1]
    if (last && last.category === item.category) last.items.push(item)
    else groups.push({ category: item.category, items: [item] })
  }

  const pinned = list
    .filter((m) => m.pinned)
    .sort((a, b) => (a.dockOrder ?? 100) - (b.dockOrder ?? 100) || a.title.localeCompare(b.title))

  return { list, byId, groups, pinned }
}

/** Case-insensitive match against title, category and description. */
export function matchesQuery(manifest: PrototypeManifest, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (q === '') return true
  return [manifest.title, manifest.category, manifest.description]
    .join(' ')
    .toLowerCase()
    .includes(q)
}
