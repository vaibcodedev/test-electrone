/**
 * Checklists from the phone: a run started from a template (as «Запустити» on the computer) and ticks in runs. A tick
 * made on the phone loses to a later change on the computer (the item's `doneAt` or `undoneAt` is after it): the
 * later change wins. An untick from before `undoneAt` was kept leaves no time, so an older phone tick still applies.
 */
import type { ChecklistDetails, ChecklistItem } from '@shared/domain/checklists'
import type { PhoneOpOf } from '@shared/domain/phone/ops'
import { CHECKLIST_ITEMS_MAX } from '@shared/domain/phone/ops-records'
import { log } from '../../../core/logger'
import { UserError } from '../../../core/util'
import type { Applied, ApplyContext } from './types'

export const TEMPLATE_GONE = 'Шаблон чек-листа не знайдено — можливо, його видалено на комп’ютері'
export const RUN_GONE = 'Чек-лист не знайдено — можливо, його видалено на комп’ютері'
export const START_FAILED = 'Цей чек-лист не запустився на комп’ютері — позначку не збережено'
export const ITEM_GONE = 'Такого пункту в чек-листі вже немає'
export const TICKS_LOST =
  'Чек-лист запущено, але не всі позначки з телефона збережено — відмітьте їх ще раз'

/** The run's copy of a template item: the run copies positions (and texts) in order. */
function copyOf(
  template: ChecklistDetails,
  run: ChecklistDetails,
  templateItemId: string
): ChecklistItem | null {
  const source = template.items.find((i) => i.id === templateItemId)
  if (!source) return null
  return (
    run.items.find((i) => i.position === source.position && i.text === source.text) ??
    run.items.find((i) => i.text === source.text && i.section === source.section) ??
    null
  )
}

/** Sets an item as the phone has it, unless the computer changed it later. */
async function tick(
  ctx: ApplyContext,
  item: ChecklistItem,
  done: boolean,
  at: number
): Promise<boolean> {
  if (item.done === done) return false
  // Changed on the computer after the phone's tick: the computer's change is the later one.
  // The phone's clock may run ahead: a tick is never later than now.
  const changedAt = done ? item.undoneAt : item.doneAt
  if (changedAt && changedAt > Math.min(at, ctx.now())) return false
  await ctx.api.checklists.updateItem({ id: item.id, patch: { done } })
  return true
}

async function template(ctx: ApplyContext, id: string): Promise<ChecklistDetails> {
  const t = await ctx.api.checklists.get(id)
  if (!t || t.kind !== 'template') throw new UserError(TEMPLATE_GONE)
  return t
}

export const NO_ITEMS = 'У шаблоні немає жодного пункту'

/** A new template, as an import makes it: one section, the lines are its items. */
export async function createChecklist(
  ctx: ApplyContext,
  op: PhoneOpOf<'checklist.create'>
): Promise<Applied> {
  const items = op.items
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, CHECKLIST_ITEMS_MAX)
  if (!items.length) throw new UserError(NO_ITEMS)
  const created = await ctx.api.checklists.importTemplate({
    title: op.title,
    description: op.description,
    sections: [{ items }]
  })
  return { ref: { type: 'checklist', id: created.id }, message: null }
}

export async function startRun(
  ctx: ApplyContext,
  op: PhoneOpOf<'checklist.start'>
): Promise<Applied> {
  const tpl = await template(ctx, op.templateId)
  // A project deleted since the phone's copy: the run starts without it (as for a project in the trash).
  const projectId = op.projectId && (await ctx.api.projects.get(op.projectId)) ? op.projectId : null
  const created = await ctx.api.checklists.instantiate({
    templateId: tpl.id,
    title: op.title,
    projectId
  })
  const ref = { type: 'checklist' as const, id: created.id }
  // The run exists from here on: a tick that fails must not make the start look refused (and invite a second run).
  try {
    await startTicks(ctx, op, tpl, created.id)
  } catch (e) {
    log.warn('[phone] run ticks', e instanceof Error ? e.name : typeof e)
    return { ref, message: TICKS_LOST }
  }
  return { ref, message: null }
}

/** The ticks made on the phone before Vault started the run: the last one of each item counts. */
async function startTicks(
  ctx: ApplyContext,
  op: PhoneOpOf<'checklist.start'>,
  tpl: ChecklistDetails,
  runId: string
): Promise<void> {
  if (!op.ticks.length) return
  const run = await ctx.api.checklists.get(runId)
  if (!run) return
  const last = new Map([...op.ticks].sort((a, b) => a.at - b.at).map((t) => [t.item, t] as const))
  for (const t of last.values()) {
    const item = copyOf(tpl, run, t.item)
    if (item) await tick(ctx, item, t.done, t.at)
  }
}

export async function tickRun(
  ctx: ApplyContext,
  op: PhoneOpOf<'checklist.tick'>
): Promise<Applied> {
  let runId = op.run ?? null
  if (op.startOp !== undefined) {
    const made = ctx.madeBy(op.startOp)
    if (!made || made.type !== 'checklist') throw new UserError(START_FAILED)
    runId = made.id
  }
  const run = runId ? await ctx.api.checklists.get(runId) : null
  if (!run || run.kind !== 'run') throw new UserError(RUN_GONE)
  let item: ChecklistItem | null
  if (op.startOp !== undefined) {
    const tpl = run.templateId ? await ctx.api.checklists.get(run.templateId) : null
    item = tpl ? copyOf(tpl, run, op.item) : null
  } else item = run.items.find((i) => i.id === op.item) ?? null
  if (!item) throw new UserError(ITEM_GONE)
  const changed = await tick(ctx, item, op.done, op.at)
  return {
    ref: { type: 'checklistItem', id: item.id },
    message:
      changed || item.done === op.done
        ? null
        : 'На комп’ютері пункт змінили пізніше — лишили як там'
  }
}
