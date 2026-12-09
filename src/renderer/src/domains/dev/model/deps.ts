import type { DepsReport, UpdateKind } from '@shared/domain/dev-deps'

export const UPDATE_KIND_LABEL: Record<UpdateKind, string> = {
  major: 'major',
  minor: 'minor',
  patch: 'patch',
  other: 'інше'
}

/** major may break the code — a warning; minor — information; patch and the rest are neutral. */
export const UPDATE_KIND_BADGE: Record<UpdateKind, 'warn' | 'info' | 'soft' | 'outline'> = {
  major: 'warn',
  minor: 'info',
  patch: 'soft',
  other: 'outline'
}

export const UPDATE_KIND_HINT: Record<UpdateKind, string> = {
  major: 'Нова головна версія: можуть бути зміни, що ламають код',
  minor: 'Нові можливості без змін, що ламають код',
  patch: 'Виправлення помилок',
  other: 'Пакет не встановлено або версія не у форматі x.y.z'
}

/** Nothing outdated and no known vulnerabilities: the positive «Усе актуально» instead of three zeros. */
export function depsClean(r: DepsReport): boolean {
  return r.outdated?.length === 0 && r.vulnerabilities?.total === 0
}

/** Under the outdated count: how many are major (they may break the code) — short, the tile is narrow. */
export function outdatedHint(r: DepsReport): string {
  const list = r.outdated ?? []
  if (!list.length) return 'усі пакети актуальні'
  const major = list.filter((p) => p.kind === 'major').length
  return major > 0 ? `з них major — ${major}` : 'лише minor і patch'
}

/** «висока 1 · середня 2» under the vulnerability count: the severities below critical that are there. */
export function severityHint(r: DepsReport): string {
  const v = r.vulnerabilities
  if (!v || v.total === 0) return 'не знайдено'
  const parts = [
    [v.high, 'висока'],
    [v.moderate, 'середня'],
    [v.low, 'низька'],
    [v.info, 'інфо']
  ] as const
  return (
    parts
      .filter(([n]) => n > 0)
      .map(([n, label]) => `${label} ${n}`)
      .join(' · ') || 'лише критичні'
  )
}
