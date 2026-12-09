import type { DepsReport, UpdateKind } from '@shared/domain/dev-deps'
import { plural } from '@/lib/format/format'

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

/** «3 пакети застаріли», or what is known when npm outdated failed. */
function outdatedPart(r: DepsReport): string | null {
  if (!r.outdated) return null
  const n = r.outdated.length
  if (n === 0) return 'Усі пакети актуальні'
  return `${n} ${plural(n, ['пакет застарів', 'пакети застаріли', 'пакетів застаріли'])}`
}

/** «3 відомі вразливості (1 критична)». */
function auditPart(r: DepsReport): string | null {
  const v = r.vulnerabilities
  if (!v) return null
  if (v.total === 0) return 'відомих вразливостей немає'
  const total = `${v.total} ${plural(v.total, ['відома вразливість', 'відомі вразливості', 'відомих вразливостей'])}`
  return v.critical > 0
    ? `${total} (${v.critical} ${plural(v.critical, ['критична', 'критичні', 'критичних'])})`
    : total
}

/** The headline of a check: «N пакетів застаріли · M відомих вразливостей (K критичних)». */
export function depsSummary(r: DepsReport): string {
  const text = [outdatedPart(r), auditPart(r)].filter(Boolean).join(' · ')
  return text ? text[0].toLocaleUpperCase('uk') + text.slice(1) : 'Перевірка не вдалася'
}
