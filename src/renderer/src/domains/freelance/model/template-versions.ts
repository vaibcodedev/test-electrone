import { VERSION_NAME_PRESETS, versionLabel, type TemplatePatch } from '@shared/domain/freelance'
import { plural } from '@/lib/format/format'

export interface VersionView {
  name: string
  body: string
}

export const same = (a: string, b: string): boolean =>
  versionLabel(a).toLocaleLowerCase('uk') === versionLabel(b).toLocaleLowerCase('uk')

/** Name of a new version: the first preset not used yet, else «Версія N». */
export function nextVersionName(versions: VersionView[]): string {
  const free = VERSION_NAME_PRESETS.find((p) => !versions.some((v) => same(v.name, p)))
  if (free) return free
  for (let n = versions.length + 1; ; n++) {
    const name = `Версія ${n}`
    if (!versions.some((v) => same(v.name, name))) return name
  }
}

/**
 * The patch that removes version `i` of a template. The first one is the template's `body`: the second takes its
 * place (text and name), so old data keeps its shape.
 */
export function removeVersionPatch(all: VersionView[], i: number): TemplatePatch {
  const rest = all.filter((_, k) => k !== i)
  return { body: rest[0].body, bodyName: rest[0].name, versions: rest.slice(1) }
}

/** The version names of a template in a row («Українська · English»); null while there is only one. */
export function versionNames(all: VersionView[]): string | null {
  return all.length > 1 ? all.map((v) => versionLabel(v.name)).join(' · ') : null
}

/** The same for a list row: names while they are few, then the count, so they don't squeeze out the situation. */
export function versionSummary(all: VersionView[]): string | null {
  return all.length > 3
    ? `${all.length} ${plural(all.length, ['версія', 'версії', 'версій'])}`
    : versionNames(all)
}
