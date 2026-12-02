import type { DomainManifest, DomainRoute, Provides, SettingsCard, ShellOverlay } from './types'

/**
 * Every domain's manifest (`domains/<d>/index.ts`, export `manifest`). The glob is the one sanctioned way the core
 * reads domains: it has no static specifier, so the layer rules (eslint/layout.mjs) don't see it as an import.
 */
const MANIFESTS = import.meta.glob<DomainManifest>('../domains/*/index.ts', {
  eager: true,
  import: 'manifest'
})

/** `../domains/ideas/index.ts` → `ideas`. */
const folderOf = (path: string): string => path.split('/').at(-2) ?? ''

let cache: readonly DomainManifest[] | undefined

/**
 * All domains, sorted by id. Read on first call, not at import: a manifest that reached the registry at module
 * scope would otherwise hit a half-initialised module.
 */
export function domains(): readonly DomainManifest[] {
  if (cache) return cache
  const list = Object.entries(MANIFESTS).map(([path, manifest]) => {
    const folder = folderOf(path)
    if (manifest?.id !== folder) {
      throw new Error(
        `Domain manifest ${path}: id "${manifest?.id}" must equal the folder "${folder}"`
      )
    }
    return manifest
  })
  cache = list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return cache
}

/** The one domain that provides `key` (throws if none or several do). */
export function provided<K extends keyof Provides>(key: K): Provides[K] {
  const found: Provides[K][] = []
  for (const d of domains()) {
    const value = d.provides?.[key]
    if (value !== undefined) found.push(value)
  }
  if (found.length !== 1) {
    throw new Error(`"${key}" must have exactly one provider, found ${found.length}`)
  }
  return found[0]
}

/** Routes of every domain (under the shell, without the leading slash), in domain order. */
export function allRoutes(): readonly DomainRoute[] {
  return domains().flatMap((d) => d.routes ?? [])
}

/** «Налаштування» cards of every domain, by `order`. */
export function settingsCards(): readonly SettingsCard[] {
  return domains()
    .flatMap((d) => d.settingsCards ?? [])
    .sort((a, b) => a.order - b.order)
}

/** Host components the shell keeps next to the page. */
export function overlays(): readonly ShellOverlay[] {
  return domains().flatMap((d) => d.overlays ?? [])
}
