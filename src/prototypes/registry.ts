import { buildRegistry, type PrototypeManifest } from './manifest'

/**
 * Every folder in src/prototypes with an index.ts is discovered here.
 * To add a prototype, add a folder. Nothing in this file needs editing.
 */
const modules = import.meta.glob<{ default: PrototypeManifest }>('./*/index.ts', { eager: true })

export const registry = buildRegistry(modules)

export type { PrototypeManifest, PrototypeProps } from './manifest'
