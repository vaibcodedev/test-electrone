import { RELEASE_NOTES, type ReleaseNotes } from './notes'
import { isNewer } from './version'

export * from './notes'
export * from './types'
export { compareVersions, isNewer } from './version'

/** The notes to show: newer than `from` (every release since the version seen last); null — the latest one only. */
export function notesSince(
  from: string | null,
  notes: readonly ReleaseNotes[] = RELEASE_NOTES
): ReleaseNotes[] {
  if (from === null) return notes.slice(0, 1)
  return notes.filter((n) => isNewer(n.version, from))
}
