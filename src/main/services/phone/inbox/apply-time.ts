/**
 * Time timed on the phone → a time record of the project or the run, through the timer's own create path (as
 * «Вручну» on the computer: same checks, same rounding). Never twice: the inbox ledger keeps one answer per item, and
 * a stretch that overlaps time already recorded on the same record is refused (a second «Стоп» of the same start, or
 * the computer's timer that ran on it meanwhile). Covered whole — «already recorded»; only in part — the part that
 * is not recorded is the person's to add by hand (which part was really worked only they know).
 */
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { UserError } from '../../../core/util'
import { RUN_GONE } from './apply-checklists'
import type { Applied, ApplyContext } from './types'

export const PROJECT_GONE = 'Проєкт не знайдено — можливо, його видалено на комп’ютері'
export const NOT_A_RUN = 'Час записується лише на запуск чек-листа, не на шаблон'
export const CLOCK_AHEAD =
  'Годинник телефона йде вперед — час не записано. Виправте час на телефоні й запишіть його вручну у Vault'
export const ALREADY_RECORDED =
  'Цей час уже записано у Vault — на цьому записі він перетинається з іншим'
export const PARTLY_RECORDED =
  'Частина цього часу вже записана у Vault на цьому записі, тож Vault нічого не додав. Решту запишіть вручну на комп’ютері'

/** The phone's clock may be a little ahead of the computer's. */
const CLOCK_SKEW_MS = 10 * 60_000
/** How far back a record that overlaps may have started (the phone's stretch is at most a day). */
const LOOK_BACK_MS = 48 * 3600_000

type TimeOp = PhoneOpOf<'project.time'> | PhoneOpOf<'checklist.time'>

/** The stretches together cover the whole of `op` (to the minute: rounding on either side is not a gap). */
function covered(stretches: { from: number; to: number }[], op: TimeOp): boolean {
  let at = op.startedAt
  for (const r of [...stretches].sort((a, b) => a.from - b.from)) {
    if (r.from > at + 60_000) return false
    at = Math.max(at, r.to)
  }
  return at + 60_000 >= op.endedAt
}

export async function addTime(ctx: ApplyContext, op: TimeOp): Promise<Applied> {
  const type = op.type === 'project.time' ? 'project' : 'checklist'
  if (type === 'project') {
    if (!(await ctx.api.projects.get(op.id))) throw new UserError(PROJECT_GONE)
  } else {
    const run = await ctx.api.checklists.get(op.id)
    if (!run) throw new UserError(RUN_GONE)
    if (run.kind !== 'run') throw new UserError(NOT_A_RUN)
  }
  const now = ctx.now()
  if (op.endedAt > now + CLOCK_SKEW_MS) throw new UserError(CLOCK_AHEAD)
  const near = await ctx.api.timer.list({
    type,
    id: op.id,
    from: Math.max(0, op.startedAt - LOOK_BACK_MS),
    to: op.endedAt
  })
  const overlaps = near
    .map((r) => ({ from: r.startedAt, to: r.endedAt ?? now }))
    .filter((r) => r.from < op.endedAt && r.to > op.startedAt)
  if (overlaps.length)
    throw new UserError(covered(overlaps, op) ? ALREADY_RECORDED : PARTLY_RECORDED)
  const record = await ctx.api.timer.create({
    type,
    id: op.id,
    startedAt: op.startedAt,
    endedAt: op.endedAt,
    billable: true
  })
  return { ref: { type: 'timeRecord', id: record.id }, message: null }
}
