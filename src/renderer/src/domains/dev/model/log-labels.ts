import type { RunningScript } from '@shared/domain/dev'
import { fmtNumber, plural } from '@/lib/format/format'

/** «Працює», «Зупинено», «Помилка · код 2»: the state of the run as the person reads it. */
export function runStateLabel(run: RunningScript): string {
  if (run.status === 'running') return 'Працює'
  if (run.stopped) return 'Зупинено'
  const code = run.exitCode !== null ? ` · код ${run.exitCode}` : ''
  return `${run.status === 'failed' ? 'Помилка' : 'Завершено'}${code}`
}

/** «1 248 рядків» or, once the start was cut off, «останні 3 000 рядків». */
export function linesLabel(count: number, capped: boolean): string {
  const text = `${fmtNumber(count)} ${plural(count, ['рядок', 'рядки', 'рядків'])}`
  return capped ? `останні ${text}` : text
}

/** «3 з 12», «Немає збігів»; nothing while the field is empty. `capped`: the search stopped at its limit. */
export function searchCounter(
  query: string,
  count: number,
  active: number,
  capped: boolean
): string {
  if (query === '') return ''
  if (count === 0) return 'Немає збігів'
  return `${fmtNumber(active + 1)} з ${fmtNumber(count)}${capped ? '+' : ''}`
}
