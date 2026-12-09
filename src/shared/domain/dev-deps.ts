/**
 * «Перевірити залежності» of a local project: what `npm outdated --json` and `npm audit --json` said, stored with
 * the date. Only these two fixed read-only commands run (main/domains/dev-projects/deps-check.ts).
 */

/** How far the latest version is from the installed one; `other` — not a plain x.y.z (a tag, a git url, missing). */
export const UPDATE_KINDS = ['major', 'minor', 'patch', 'other'] as const
export type UpdateKind = (typeof UPDATE_KINDS)[number]

export interface OutdatedPackage {
  name: string
  /** Installed version; null — in package.json but not installed. */
  current: string | null
  /** The newest version the range in package.json allows. */
  wanted: string | null
  latest: string
  kind: UpdateKind
}

export const SEVERITIES = ['critical', 'high', 'moderate', 'low', 'info'] as const
export type Severity = (typeof SEVERITIES)[number]

export interface VulnerabilityCounts {
  critical: number
  high: number
  moderate: number
  low: number
  info: number
  total: number
}

export interface DepsReport {
  checkedAt: number
  /** null — `npm outdated` did not answer (see outdatedError). */
  outdated: OutdatedPackage[] | null
  outdatedError: string | null
  /** null — `npm audit` did not answer (see auditError). */
  vulnerabilities: VulnerabilityCounts | null
  auditError: string | null
}
