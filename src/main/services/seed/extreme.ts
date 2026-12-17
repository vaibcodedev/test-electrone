/**
 * Records at the limits: titles of MAX.title, one long word without spaces, texts up to MAX, long links, huge sums,
 * many children in one record. One per type. Money is in extreme-money.ts.
 * Loaded by plain Node from scripts/fixtures.mjs too — type imports only (types.ts).
 */
import type { SeedContext, SeedStep } from './types'

/** The texts at the limits, built from ctx.max (the scripts can't import limits.ts). */
export interface ExtremeTexts {
  WORD: string
  LONG: string
  BODY: string
  URL: string
}

export function extremeTexts(ctx: SeedContext): ExtremeTexts {
  const WORD = 'Суперкалiфраджилiстiкекспiалiдоцiозний'.repeat(4)
  const LONG = `${WORD} ${'дуже довга назва запису '.repeat(25)}`.slice(0, ctx.max.title - 5)
  const BODY = `${WORD}\n\n${'Довгий абзац тексту для перевірки переносу й обрізання. '.repeat(40)}`
  const URL = `https://example.com/${'very-long-path-segment-'.repeat(12)}?q=${'x'.repeat(60)}`
  return { WORD, LONG, BODY, URL }
}

/** `text` repeated up to exactly `n` characters. */
const fill = (text: string, n: number): string =>
  text.repeat(Math.ceil(n / text.length)).slice(0, n)

async function texts(ctx: SeedContext): Promise<void> {
  const { api, add, put, max } = ctx
  const { WORD, LONG, BODY, URL } = extremeTexts(ctx)
  const tags: { id: string }[] = []
  for (let i = 0; i < 12; i++)
    tags.push(
      await add(
        api.tags.create({
          name: `${i}-дуже-довга-мітка-без-пробілів-ааааааааааааааааааа`.slice(0, 60),
          color: ctx.palette[i % ctx.palette.length]
        })
      )
    )
  const tagIds = tags.slice(0, 1).map((t) => t.id)
  const allTags = tags.map((t) => t.id)
  put(
    'idea',
    await add(
      api.ideas.create({
        title: LONG,
        body: fill(`${BODY}\n\n`, max.article),
        tagIds: allTags,
        impact: 3
      })
    )
  )
  const longNote = await add(
    api.notes.create({
      title: LONG,
      folder: WORD.slice(0, max.label - 10),
      body: fill(`${BODY}\n\n`, max.document)
    })
  )
  put('note', longNote)
  // ★ on the longest title: the mark must never be cut off and the row goes first in «Нотатки».
  await api.pins.toggle({ ref: { type: 'note', id: longNote.id }, kind: 'favorite' })
  put(
    'bookmark',
    await add(api.bookmarks.create({ title: LONG, url: URL, notes: BODY, tagIds: allTags }))
  )
  put(
    'snippet',
    await add(
      api.snippets.create({ title: LONG, code: `const x = '${WORD}'\n`.repeat(300), tagIds })
    )
  )
  put(
    'library',
    await add(api.libraries.create({ name: WORD.slice(0, max.name - 10), notes: BODY, tagIds }))
  )
  put('problem', await add(api.problems.create({ title: LONG, solution: BODY, errorText: BODY })))
  put('claude', await add(api.claude.create({ kind: 'note', title: LONG, content: BODY })))
  put(
    'case',
    await add(
      api.cases.create({
        title: LONG,
        niche: WORD.slice(0, 90),
        stack: WORD.slice(0, 190),
        problem: BODY
      })
    )
  )
  put(
    'template',
    await add(
      api.templates.create({ title: LONG, body: `${BODY} {${'variable_name_'.repeat(5)}}` })
    )
  )
  put('redflag', await add(api.redflags.create({ title: LONG, signs: BODY })))
  put(
    'word',
    await add(api.english.create({ term: WORD.slice(0, 290), translation: BODY.slice(0, 900) }))
  )
  put(
    'component',
    await add(
      api.components.create({ title: LONG, description: BODY.slice(0, 5000), code: '<div/>' })
    )
  )
  put('moodboard', await add(api.moodboards.create({ title: LONG })))
  put(
    'event',
    await add(
      api.events.create({
        title: LONG,
        description: BODY.slice(0, max.note),
        startAt: ctx.at(1, 10),
        remindMinutes: null
      })
    )
  )
  const checklist = await add(
    api.checklists.create({ kind: 'template', title: LONG, description: BODY.slice(0, max.note) })
  )
  put('checklist', checklist)
  for (let i = 0; i < 60; i++)
    await api.checklists.addItem({
      checklistId: checklist.id,
      text: i % 10 === 0 ? LONG : `Пункт ${i + 1}: ${WORD.slice(0, 20 + (i % 7) * 15)}`
    })
}

async function work(ctx: SeedContext): Promise<void> {
  const { api, add, put, max } = ctx
  const { WORD, LONG, BODY, URL } = extremeTexts(ctx)
  const client = await add(
    api.clients.create({ name: WORD.slice(0, 190), company: WORD.slice(0, 190), currency: 'USD' })
  )
  put('client', client)
  const project = await add(
    api.projects.create({
      clientId: client.id,
      title: LONG,
      billing: 'fixed',
      fixedPrice: 99_999_999,
      currency: 'USD'
    })
  )
  put('project', project)
  await add(
    api.payments.create({
      projectId: project.id,
      amount: 99_999_999,
      currency: 'USD',
      status: 'paid',
      paidAt: ctx.at(0, 9)
    })
  )
  await add(
    api.credentials.create({
      kind: 'account',
      projectId: project.id,
      label: WORD.slice(0, 190),
      url: URL,
      login: WORD,
      secret: 'x'
    })
  )
  await add(
    api.time.create({
      projectId: project.id,
      startedAt: ctx.at(0, 6),
      endedAt: ctx.at(0, 7),
      description: WORD
    })
  )
  const plat = (await api.platforms.list())[0]
  if (plat)
    put(
      'proposal',
      await add(
        api.proposals.create({
          platformId: plat.id,
          jobTitle: LONG,
          niche: WORD.slice(0, 90),
          coverLetter: BODY,
          jobDescription: fill(`${WORD} ${BODY}`, 15000),
          credits: 16,
          sentAt: ctx.at(0, 9)
        })
      )
    )
  const company = await add(
    api.jobs.createCompany({ name: WORD.slice(0, 190), stack: WORD.slice(0, 190) })
  )
  put('company', company)
  put(
    'application',
    await add(
      api.jobs.create({
        title: LONG,
        companyId: company.id,
        salaryMin: 9_000_000,
        salaryMax: 9_999_999,
        description: BODY
      })
    )
  )
  put('question', await add(api.jobs.createQuestion({ question: LONG, answer: BODY })))
  const board = await add(api.boards.create({ title: LONG, description: BODY.slice(0, max.note) }))
  put('board', board)
  for (let i = 0; i < 6; i++)
    await api.boards.addColumn({
      boardId: board.id,
      input: { title: `${WORD.slice(0, 60)} ${i + 1}`.slice(0, max.label) }
    })
  const col = (await api.boards.details(board.id))?.columns[0]
  if (col) {
    const tagIds = (await api.tags.list()).map((t) => t.id).slice(0, 12)
    const card = await add(
      api.cards.create({
        boardId: board.id,
        columnId: col.id,
        title: LONG,
        description: fill(`${BODY}\n\n`, max.article),
        priority: 'urgent',
        dueAt: ctx.at(-1, 18),
        tagIds
      })
    )
    put('card', card)
    for (let i = 0; i < 50; i++)
      await api.cards.addCheck({
        cardId: card.id,
        text: i % 9 === 0 ? LONG : `Крок ${i + 1} ${WORD.slice(0, 10 + i)}`
      })
  }
}

export const EXTREME_STEPS: readonly SeedStep[] = [
  { label: 'Записи на межі лімітів', run: texts },
  { label: 'Робота на межі лімітів', run: work }
]
