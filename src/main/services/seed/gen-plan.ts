/**
 * Generated sections for «Усі стани» and «Багато»: the calendar and checklists.
 * Events: past / today / later, all-day, several days long, each repeat, colours; no reminders (the system
 * notifications stay quiet). Checklists: templates with sections, runs at 0 / part / 100 %.
 */
import { RECURRENCES } from '@shared/domain/calendar'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, fillOf, phrase, textOf, titleOf } from './vary'

async function events(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  // `many`: 60 in this month (days with «ще N»); `states`: one per kind of event.
  const n = ctx.scale.kind === 'many' ? 60 : 14
  for (let i = 0; i < n; i++) {
    const day = ctx.scale.kind === 'many' ? (i % 31) - 15 : cycle([-10, -1, 0, 0, 1, 2, 5, 12], i)
    const allDay = i % 5 === 3
    const hour = allDay ? 0 : 8 + (i % 11)
    const startAt = ctx.at(day, hour, i % 2 ? 30 : 0)
    const event = await add(
      api.events.create({
        title: titleOf(
          ctx,
          i,
          `Подія: ${cycle(['дзвінок', 'зустріч', 'дедлайн', 'вебінар', 'ретро'], i)}`
        ),
        description: textOf(ctx, i, ctx.max.note),
        startAt,
        endAt:
          i % 7 === 4
            ? ctx.at(day + 2, hour + 1)
            : allDay
              ? null
              : startAt + (30 + (i % 4) * 30) * 60_000,
        allDay,
        // No reminders from test data: a new event gets 15 minutes by default.
        remindMinutes: null,
        recurrence: i < RECURRENCES.length * 2 && i % 2 ? cycle(RECURRENCES, i >> 1) : 'none',
        ...(fillOf(ctx, i) === 'full' ? { color: cycle(ctx.palette, i) } : {})
      })
    )
    ctx.put('event', event)
  }
}

async function checklists(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const nTemplates = countOf(ctx, 'side', 4)
  const nItems = countOf(ctx, 'nested', 6)
  const sections = ['Підготовка', 'Код', 'Реліз']
  const templates: string[] = []
  for (let i = 0; i < nTemplates; i++) {
    const tpl = await add(
      api.checklists.create({
        kind: 'template',
        title: titleOf(ctx, i, `Шаблон чек-листа: ${phrase(i)}`),
        description: textOf(ctx, i, ctx.max.note)
      })
    )
    templates.push(tpl.id)
    ctx.put('checklist', tpl)
    // Bare templates stay without items («Пунктів ще немає»); the first one gets the long list.
    if (fillOf(ctx, i) === 'bare') continue
    const items = i === 0 ? nItems : 3 + (i % 4)
    for (let j = 0; j < items; j++)
      await api.checklists.addItem({
        checklistId: tpl.id,
        text: `Перевірити ${phrase(j)}`,
        hint: j % 3 === 0 ? 'Підказка до пункту' : '',
        section: cycle(sections, Math.floor(j / 3))
      })
  }
  // Runs: 0 %, part, 100 %, attached to a project or not.
  const project = ctx.ids('project')[0]
  const nRuns = countOf(ctx, 'side', 4)
  for (let i = 0; i < nRuns; i++) {
    const run = await add(
      api.checklists.instantiate({
        templateId: cycle(templates, i),
        title: titleOf(ctx, i, `Запуск: ${phrase(i + 3)}`),
        ...(project && i % 2 ? { projectId: project } : {})
      })
    )
    const items = (await api.checklists.get(run.id))?.items ?? []
    const done = i % 3 === 0 ? 0 : i % 3 === 1 ? Math.ceil(items.length / 2) : items.length
    for (const item of items.slice(0, done)) {
      await api.checklists.updateItem({ id: item.id, patch: { done: true } })
      ctx.backdate?.('checkDone', item.id, ctx.at(-((i * 3 + done) % 13), 15))
    }
  }
}

export const PLAN_STEPS: readonly SeedStep[] = [
  { label: 'Календар', run: events },
  { label: 'Чек-листи', run: checklists }
]
