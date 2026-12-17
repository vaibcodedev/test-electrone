/**
 * Records with only their required fields: how does a barely filled record read? One per type.
 * Loaded by plain Node from scripts/fixtures.mjs too — type imports only (types.ts).
 */
import type { SeedContext, SeedStep } from './types'

async function sparseRecords(ctx: SeedContext): Promise<void> {
  const { api, add, put } = ctx
  put('idea', await add(api.ideas.create({ title: 'Ідея без опису' })))
  put('note', await add(api.notes.create({ title: 'Нотатка без тексту' })))
  put('bookmark', await add(api.bookmarks.create({ title: 'Закладка без посилання' })))
  put('snippet', await add(api.snippets.create({ title: 'Сніпет без коду' })))
  put('library', await add(api.libraries.create({ name: 'tiny-lib' })))
  put('problem', await add(api.problems.create({ title: 'Проблема без рішення' })))
  put('claude', await add(api.claude.create({ kind: 'note', title: 'Запис Claude без тексту' })))
  put('case', await add(api.cases.create({ title: 'Кейс без деталей' })))
  put('template', await add(api.templates.create({ title: 'Шаблон без тексту', body: '' })))
  put('redflag', await add(api.redflags.create({ title: 'Прапорець без ознак' })))
  put('word', await add(api.english.create({ term: 'bare word' })))
  put('component', await add(api.components.create({ title: 'Компонент без коду' })))
  put('client', await add(api.clients.create({ name: 'Клієнт без даних' })))
  put('project', await add(api.projects.create({ title: 'Проєкт без умов' })))
  put('application', await add(api.jobs.create({ title: 'Вакансія без деталей' })))
  put('company', await add(api.jobs.createCompany({ name: 'Компанія без даних' })))
  put('question', await add(api.jobs.createQuestion({ question: 'Питання без відповіді?' })))
  put(
    'checklist',
    await add(api.checklists.create({ kind: 'template', title: 'Чек-лист без пунктів' }))
  )
  put('moodboard', await add(api.moodboards.create({ title: 'Порожня добірка' })))
  put(
    'event',
    await add(
      api.events.create({
        title: 'Подія без деталей',
        startAt: ctx.at(0, new Date().getHours() + 2)
      })
    )
  )
  put(
    'debt',
    await add(
      api.debts.create({ title: 'Борг без деталей', startBalance: 100, startAt: ctx.at(0) })
    )
  )
  put(
    'finplan',
    await add(
      api.plans.create({
        title: 'План без деталей',
        amount: 1000,
        startMonth: ctx.month(1),
        deadline: ctx.month(1)
      })
    )
  )
  const plat = (await api.platforms.list())[0]
  if (plat)
    put(
      'proposal',
      await add(api.proposals.create({ platformId: plat.id, jobTitle: 'Відгук без деталей' }))
    )
  const board = await add(api.boards.create({ title: 'Дошка без опису' }))
  put('board', board)
  const col = (await api.boards.details(board.id))?.columns[0]
  if (col)
    put(
      'card',
      await add(
        api.cards.create({ boardId: board.id, columnId: col.id, title: 'Картка без опису' })
      )
    )
}

export const SPARSE_STEPS: readonly SeedStep[] = [
  { label: 'Майже порожні записи', run: sparseRecords }
]
