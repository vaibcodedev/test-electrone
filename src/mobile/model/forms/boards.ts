/**
 * Forms of «Дошки»: a new card in a column, «Редагувати» a card (its tags and repeat rule too), moving it («Виконано» —
 * into «Готово») and a new sub-task.
 */
import { PRIORITY_LABEL } from '@/domains/boards/model/labels'
import { isoWeekday, REPEAT_LABEL } from '@/domains/boards/model/repeat'
import type { CardRepeat } from '@shared/domain/boards'
import { repeatRule } from '../boards'
import { EDIT_GONE, byVersion, editOf, inList } from './edit'
import { optionsOf } from './options'
import type { Draft, FieldSpec, FormContext, FormSpec, Option } from './types'

type Boards = NonNullable<FormContext['snapshot']['sections']['boards']>
type Card = Boards['cards'][number]

const boardsOf = (ctx: FormContext): Boards | undefined => ctx.snapshot.sections.boards

const columnsOf = (ctx: FormContext, boardId: unknown): Boards['columns'] =>
  boardsOf(ctx)?.columns.filter((c) => c.boardId === boardId) ?? []

/** Where a new card goes by default: the board's first column that isn't «Готово». */
const firstOpen = (ctx: FormContext, boardId: unknown): string | null =>
  (columnsOf(ctx, boardId).find((c) => !c.isDone) ?? columnsOf(ctx, boardId)[0])?.id ?? null

const columnOptions = (ctx: FormContext, draft: Draft): Option[] =>
  columnsOf(ctx, draft.boardId).map((c) => ({ value: c.id, label: c.title }))

const cardFields: FieldSpec[] = [
  { name: 'title', label: 'Назва', kind: 'text' },
  { name: 'description', label: 'Опис', kind: 'area', folded: true },
  {
    name: 'priority',
    label: 'Пріоритет',
    kind: 'choice',
    options: optionsOf(PRIORITY_LABEL),
    folded: true
  },
  { name: 'dueAt', label: 'Дедлайн', kind: 'date', nullable: true, folded: true }
]

export const card: FormSpec = {
  op: 'card.create',
  title: 'Нова картка',
  submit: 'Додати картку',
  initial: (ctx) => {
    const boardId = boardsOf(ctx)?.boards[0]?.id ?? null
    return {
      boardId,
      columnId: firstOpen(ctx, boardId),
      title: '',
      description: '',
      priority: 'none',
      dueAt: null
    }
  },
  // Another board — its first open column.
  derive: (changed, draft, ctx) =>
    changed === 'boardId' ? { ...draft, columnId: firstOpen(ctx, draft.boardId) } : draft,
  unavailable: (ctx) =>
    boardsOf(ctx)?.boards.length
      ? null
      : 'Дошок поки немає — створіть дошку у Vault на комп’ютері.',
  fields: (ctx) => [
    {
      name: 'boardId',
      label: 'Дошка',
      kind: 'choice',
      options: (boardsOf(ctx)?.boards ?? []).map((b) => ({ value: b.id, label: b.title }))
    },
    { name: 'columnId', label: 'Колонка', kind: 'choice', options: columnOptions, segment: true },
    ...cardFields
  ]
}

const cardOf = inList((ctx: FormContext) => boardsOf(ctx)?.cards)

/** «Повторення»: «Ні» first, as the desktop's choice. */
const FREQ_OPTIONS: Option[] = [
  { value: 'none', label: 'Ні' },
  { value: 'daily', label: REPEAT_LABEL.daily },
  { value: 'weekly', label: REPEAT_LABEL.weekly },
  { value: 'monthly', label: REPEAT_LABEL.monthly }
]

/** Tags and the repeat rule: only with a copy that has the rule (older Vaults send «repeats» alone). */
const cardExtraFields = (c: Card | undefined): FieldSpec[] =>
  c?.repeat === undefined
    ? []
    : [
        {
          name: 'tags',
          label: 'Мітки',
          kind: 'text',
          placeholder: 'робота, терміново',
          hint: 'Через кому. Нова назва — нова мітка у Vault.',
          folded: true
        },
        {
          name: 'repeatFreq',
          label: 'Повторення',
          kind: 'choice',
          options: FREQ_OPTIONS,
          segment: true,
          folded: true,
          hint: (d) =>
            d.repeatFreq === 'monthly'
              ? 'Того самого числа, що й дедлайн; у коротший місяць — в останній день.'
              : d.repeatFreq && d.repeatFreq !== 'none'
                ? 'Коли картка потрапить у «Готово», з’явиться наступна з новим дедлайном.'
                : undefined
        },
        {
          name: 'repeatDays',
          label: 'Дні тижня',
          kind: 'weekdays',
          show: (d) => d.repeatFreq === 'weekly',
          folded: true
        }
      ]

/** Names from «робота, терміново»: trimmed, no empty ones. */
export const tagList = (text: unknown): string[] =>
  String(text ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)

/** The rule the form says: weekly on its days (the deadline's weekday when none is left), monthly by the deadline. */
function ruleOf(draft: Draft, now: number): CardRepeat | null {
  switch (draft.repeatFreq) {
    case 'daily':
      return { freq: 'daily' }
    case 'monthly':
      return { freq: 'monthly' }
    case 'weekly': {
      const days = [
        ...new Set(
          String(draft.repeatDays ?? '')
            .split(',')
            .map(Number)
        )
      ]
        .filter((d) => d >= 1 && d <= 7)
        .sort((a, b) => a - b)
      const due = typeof draft.dueAt === 'number' ? draft.dueAt : now
      return { freq: 'weekly', days: days.length ? days : [isoWeekday(due)] }
    }
    default:
      return null
  }
}

export const cardEdit: FormSpec = (() => {
  const spec = editOf<Card>({
    op: 'card.update',
    title: 'Редагувати картку',
    from: card,
    find: cardOf,
    seen: byVersion,
    fields: (ctx) => [...cardFields, ...cardExtraFields(cardOf(ctx))],
    values: (c, ctx): Draft => {
      if (c.repeat === undefined) return {}
      const rule = repeatRule(c)
      const weekday = isoWeekday(c.dueAt ?? ctx.now)
      return {
        tags: c.tags.join(', '),
        repeatFreq: rule?.freq ?? 'none',
        repeatDays: (rule?.freq === 'weekly' ? rule.days : [weekday]).join(',')
      }
    },
    subtitle: (ctx) =>
      cardOf(ctx)?.repeat === undefined
        ? 'Підзадачі, мітки й повторення змінюються на комп’ютері.'
        : null
  })
  return {
    ...spec,
    // Tags as a list of names; the rule from both of its fields (a change of the days alone is a change of it).
    toOp: (out, draft) => {
      const { tags, repeatFreq, repeatDays, ...rest } = out
      return {
        ...rest,
        ...(tags !== undefined ? { tags: tagList(tags) } : {}),
        ...(repeatFreq !== undefined || repeatDays !== undefined
          ? { repeat: ruleOf(draft, Date.now()) }
          : {})
      }
    }
  }
})()

/** A new sub-task of the card `target`, at the end of its list. */
export const cardSubtask: FormSpec = {
  op: 'card.subtask',
  title: 'Нова підзадача',
  submit: 'Додати підзадачу',
  initial: () => ({ text: '' }),
  fields: () => [{ name: 'text', label: 'Підзадача', kind: 'text', max: 1000 }],
  fixed: (ctx) => ({ id: ctx.target }),
  subtitle: (ctx) => cardOf(ctx)?.title ?? null,
  unavailable: (ctx) => (cardOf(ctx) ? null : EDIT_GONE)
}

/** `target`: the card's id; `<id>@done` — «Виконано», its board's «Готово» column chosen. */
const DONE = '@done'
const cardIdOf = (ctx: FormContext): string => (ctx.target ?? '').replace(DONE, '')
const movedCard = (ctx: FormContext): Card | undefined =>
  boardsOf(ctx)?.cards.find((c) => c.id === cardIdOf(ctx))

export const cardMove: FormSpec = {
  op: 'card.move',
  title: 'Перенести картку',
  submit: 'Перенести',
  initial: (ctx) => {
    const c = movedCard(ctx)
    const others = columnsOf(ctx, c?.boardId).filter((col) => col.id !== c?.columnId)
    const done = ctx.target?.endsWith(DONE) ? others.find((col) => col.isDone) : undefined
    return { columnId: (done ?? others[0])?.id ?? null }
  },
  fields: (ctx) => [
    {
      name: 'columnId',
      label: 'Куди',
      kind: 'choice',
      segment: true,
      options: () => {
        const c = movedCard(ctx)
        return columnsOf(ctx, c?.boardId)
          .filter((col) => col.id !== c?.columnId)
          .map((col) => ({ value: col.id, label: col.title }))
      },
      hint: 'У кінець колонки. У «Готово» картка стає виконаною.'
    }
  ],
  fixed: (ctx) => {
    const c = movedCard(ctx)
    return { id: c?.id ?? cardIdOf(ctx), fromColumnId: c?.columnId ?? '' }
  },
  subtitle: (ctx) => {
    const c = movedCard(ctx)
    const from = columnsOf(ctx, c?.boardId).find((col) => col.id === c?.columnId)
    return c && from ? `${c.title} · зараз у «${from.title}»` : null
  },
  unavailable: (ctx) => {
    const c = movedCard(ctx)
    if (!c) return EDIT_GONE
    return columnsOf(ctx, c.boardId).length > 1 ? null : 'На цій дошці лише одна колонка.'
  }
}
