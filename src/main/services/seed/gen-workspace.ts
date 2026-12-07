/**
 * Generated sections for «Усі стани» and «Багато»: tags, ideas, boards with cards, notes.
 * Each state of the screens turns up: every status and priority, overdue / today / later / no date, bare and long
 * records, pinned and favourite ones, sub-tasks done 0 / part / all, history for the charts.
 */
import { PRIORITIES } from '@shared/domain/boards'
import { IDEA_STATUSES } from '@shared/domain/ideas'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, DUE_DAYS, fillOf, phrase, spreadBack, textOf, titleOf } from './vary'

const TAG_NAMES = [
  'react',
  'electron',
  'дизайн',
  'бекенд',
  'терміново',
  'ідеї на потім',
  'клієнт',
  'sql'
]

async function tags(ctx: SeedContext): Promise<void> {
  const n = countOf(ctx, 'side', TAG_NAMES.length + 2)
  for (let i = 0; i < n; i++) {
    const name =
      i < TAG_NAMES.length
        ? TAG_NAMES[i]
        : i === n - 1
          ? 'мітка-з-дуже-довгою-назвою-без-пробілів-для-перевірки-переносу'.slice(0, 60)
          : `${cycle(TAG_NAMES, i)}-${i}`
    ctx.put('tag', await ctx.add(ctx.api.tags.create({ name, color: cycle(ctx.palette, i) })))
  }
}

/** 0, 1 or 3 tags for record `i` (none on bare records). */
export function tagsFor(ctx: SeedContext, i: number): string[] {
  const all = ctx.ids('tag')
  if (!all.length || fillOf(ctx, i) === 'bare') return []
  const k = i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 3
  return Array.from({ length: k }, (_, j) => all[(i + j * 5) % all.length])
}

async function ideas(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', IDEA_STATUSES.length * 2)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const idea = await add(
      api.ideas.create({
        title: titleOf(ctx, i, `Ідея: ${phrase(i)}`),
        ...(bare
          ? {}
          : {
              body: textOf(ctx, i, ctx.max.article),
              status: cycle(IDEA_STATUSES, i),
              impact: i % 4,
              tagIds: tagsFor(ctx, i)
            })
      })
    )
    ctx.put('idea', idea)
    // «Підсумки тижня» and the week chart: ideas of the last weeks.
    ctx.backdate?.('ideaCreated', idea.id, spreadBack(ctx, i, n, 70, 10 + (i % 8)))
    if (i % 11 === 1) await api.pins.toggle({ ref: { type: 'idea', id: idea.id }, kind: 'pin' })
    if (i % 7 === 2) await api.pins.toggle({ ref: { type: 'idea', id: idea.id }, kind: 'favorite' })
  }
}

async function boards(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  // The boards list: a board per state (empty, with a description, with a colour, at the limit…).
  const nBoards = countOf(ctx, 'side', 5)
  for (let i = 0; i < nBoards; i++)
    ctx.put(
      'board',
      await add(
        api.boards.create({
          title: titleOf(
            ctx,
            i,
            `Дошка ${cycle(['продукту', 'клієнта', 'релізу', 'навчання'], i)}`
          ),
          description: textOf(ctx, i, ctx.max.note),
          ...(i % 3 === 1 ? { color: cycle(ctx.palette, i) } : {})
        })
      )
    )
  // One kanban with every state in each column: `nested` cards per column.
  const board = await add(
    api.boards.create({ title: 'Канбан: усі стани карток', description: 'Картки для перевірки.' })
  )
  ctx.put('board', board)
  const columns = (await api.boards.details(board.id))?.columns ?? []
  const perColumn = countOf(ctx, 'nested', PRIORITIES.length + 2)
  let k = 0
  for (const column of columns) {
    for (let i = 0; i < perColumn; i++, k++) {
      const day = cycle(DUE_DAYS, k)
      const card = await add(
        api.cards.create({
          boardId: board.id,
          columnId: column.id,
          title: titleOf(ctx, k, `Картка: ${phrase(k)}`),
          description: textOf(ctx, k, ctx.max.article),
          priority: cycle(PRIORITIES, k),
          // Midnight = «весь день» (no deadline notification); a few with a time today and in the past.
          dueAt: day === null ? null : ctx.at(day, k % 5 === 0 ? 10 : 0),
          tagIds: tagsFor(ctx, k)
        })
      )
      ctx.put('card', card)
      // Sub-tasks: none / some done / all done.
      const checks = k % 4 === 1 ? 3 : k % 4 === 2 ? 5 : 0
      for (let c = 0; c < checks; c++) {
        const check = await api.cards.addCheck({ cardId: card.id, text: `Підзадача ${c + 1}` })
        if (c < (k % 2 ? checks : 1)) await api.cards.updateCheck({ id: check.id, done: true })
      }
      if (column.isDone)
        ctx.backdate?.('cardCompleted', card.id, spreadBack(ctx, i, perColumn, 60, 16))
    }
  }
  // A card with a long list of sub-tasks (the card sheet folds them).
  const first = columns[0]
  if (!first) return
  const heavy = await add(
    api.cards.create({
      boardId: board.id,
      columnId: first.id,
      title: 'Картка з довгим списком підзадач',
      priority: 'high'
    })
  )
  const nChecks = countOf(ctx, 'nested', 12)
  for (let c = 0; c < nChecks; c++) {
    const check = await api.cards.addCheck({
      cardId: heavy.id,
      text: `Пункт ${c + 1}: ${phrase(c)}`
    })
    if (c % 3 === 0) await api.cards.updateCheck({ id: check.id, done: true })
  }
}

async function notes(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', 10)
  const nFolders = ctx.scale.kind === 'many' ? 32 : 4
  const folders = [
    '',
    ...Array.from({ length: nFolders - 1 }, (_, i) =>
      i === 2 ? 'Папка з дуже довгою назвою для перевірки чипів' : `Папка ${i + 1}`
    )
  ]
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const note = await add(
      api.notes.create({
        title: titleOf(ctx, i, `Нотатка: ${phrase(i)}`),
        ...(bare
          ? {}
          : {
              body: textOf(ctx, i, ctx.max.document),
              folder: cycle(folders, i),
              tagIds: tagsFor(ctx, i)
            })
      })
    )
    ctx.put('note', note)
    ctx.backdate?.('noteCreated', note.id, spreadBack(ctx, i, n, 70, 9 + (i % 9)))
    if (i % 9 === 3) await api.pins.toggle({ ref: { type: 'note', id: note.id }, kind: 'pin' })
  }
}

export const WORKSPACE_STEPS: readonly SeedStep[] = [
  { label: 'Мітки', run: tags },
  { label: 'Ідеї', run: ideas },
  { label: 'Дошки й картки', run: boards },
  { label: 'Нотатки', run: notes }
]
