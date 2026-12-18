/** Forms of «Дошки»: a new card in a column, «Редагувати» a card, and moving it («Виконано» — into «Готово»). */
import { PRIORITY_LABEL } from '@/domains/boards/model/labels'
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

export const cardEdit = editOf<Card>({
  op: 'card.update',
  title: 'Редагувати картку',
  from: card,
  find: cardOf,
  seen: byVersion,
  fields: () => cardFields,
  subtitle: () => 'Підзадачі, мітки й повторення змінюються на комп’ютері.'
})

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
