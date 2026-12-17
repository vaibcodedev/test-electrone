/**
 * «Скопіювати як JSON» → «Імпорт з JSON» on a real database: the copy is the same record (every field the import
 * takes, tags by name). Exports are the renderer's own mappers (domains/<module>/model/*-json.ts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IMPORT_DEFS, unknownImportKeys, type ImportKind } from '@shared/domain/import'
import { IdeasModule } from '@main/domains/ideas'
import { KnowledgeModule } from '@main/domains/knowledge'
import { FreelanceModule } from '@main/domains/freelance'
import { createEach } from '@main/services/import-service'
import { ideaJson } from '@/domains/ideas/model/idea-json'
import { bookmarkJson } from '@/domains/bookmarks/model/bookmark-json'
import { libraryJson } from '@/domains/libraries/model/library-json'
import { snippetJson } from '@/domains/snippets/model/snippet-json'
import { templateJson } from '@/domains/freelance/model/template-json'
import { redFlagJson } from '@/domains/freelance/model/red-flag-json'
import { questionJson } from '@/domains/jobs/model/question-json'
import { wordJson } from '@/domains/english/model/word-form'
import { checklistJson } from '@/domains/checklists/model/checklist'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let tagIds: string[]
beforeEach(() => {
  v = openVault()
  tagIds = [v.tags.create({ name: 'React' }).id, v.tags.create({ name: 'співбесіда' }).id]
})
afterEach(() => v.close())

/** Exports `record`, imports the JSON back and exports the copy: both JSONs are the same, the copy is new. */
async function roundTrip<R extends { id: string }>(
  kind: ImportKind,
  record: R,
  toJson: (r: R) => object,
  get: (id: string) => Promise<R | null>,
  payload: (json: object) => unknown = (json) => [json]
): Promise<void> {
  const json = toJson(record)
  expect(json).toHaveProperty('tags')
  // The copy holds only fields the import takes: no «unknown fields» warning.
  expect(unknownImportKeys(IMPORT_DEFS[kind].schema, payload(json))).toEqual([])
  const result = await v.importer.run({ kind, payload: payload(json) })
  expect(result.created).toBe(1)
  expect(result.firstId).not.toBe(record.id)
  const copy = await get(result.firstId ?? '')
  expect(copy).not.toBeNull()
  expect(toJson(copy as R)).toEqual(json)
}

describe('export → import gives the same record', () => {
  it('idea', async () => {
    const ideas = new IdeasModule(v.m, v.boards)
    v.registry.register(ideas.descriptor)
    const api = ideas.api()
    v.importer.register('idea', createEach(api.create))
    const idea = await api.create({
      title: 'Ідея',
      body: '**md**',
      status: 'planned',
      impact: 3,
      tagIds
    })
    await roundTrip('idea', idea, ideaJson, api.get)
  })

  it('bookmark, library and snippet', async () => {
    const knowledge = new KnowledgeModule(v.m)
    for (const d of knowledge.descriptors) v.registry.register(d)
    const bookmarks = knowledge.bookmarksApi()
    const libraries = knowledge.librariesApi()
    const snippets = knowledge.snippetsApi()
    v.importer.register('bookmark', createEach(bookmarks.create))
    v.importer.register('library', createEach(libraries.create))
    v.importer.register('snippet', createEach(snippets.create))

    const bookmark = await bookmarks.create({
      title: 'Doc',
      url: 'https://example.com/doc',
      kind: 'docs',
      description: 'Опис сайту',
      reading: true,
      status: 'in_progress',
      progress: 40,
      rating: 4,
      notes: 'Нотатка',
      tagIds
    })
    // No duplicate check registered here: the same link is created again on purpose.
    await roundTrip('bookmark', bookmark, bookmarkJson, bookmarks.get)

    const library = await libraries.create({
      name: 'motion',
      purpose: 'Анімації',
      notes: 'n',
      npmUrl: 'https://www.npmjs.com/package/motion',
      githubUrl: 'https://github.com/motiondivision/motion',
      docsUrl: 'https://motion.dev',
      installCmd: 'npm i motion',
      status: 'used',
      tagIds
    })
    await roundTrip('library', library, libraryJson, libraries.get)

    const snippet = await snippets.create({
      title: 'Хук',
      description: 'Опис',
      code: 'const a = 1',
      language: 'tsx',
      tagIds
    })
    await roundTrip('snippet', snippet, snippetJson, snippets.get)
  })

  it('message template and red flag', async () => {
    const freelance = new FreelanceModule(v.m, v.crm)
    const flags = freelance.redFlagsApi()
    v.importer.register('template', createEach(v.api.templates.create))
    v.importer.register('redflag', createEach(flags.create))

    const template = await v.api.templates.create({
      situation: 'Привітання HR',
      purpose: 'jobs',
      title: 'Шаблон',
      trigger: 'Коли',
      body: 'Hi {name}',
      bodyName: 'English',
      versions: [{ name: 'Українська', body: 'Вітаю, {name}' }],
      note: 'Підказка',
      tagIds
    })
    await roundTrip('template', template, templateJson, v.api.templates.get)

    const flag = await flags.create({
      title: 'Прапорець',
      signs: 'Ознаки',
      action: 'Дія',
      severity: 3,
      tagIds
    })
    await roundTrip('redflag', flag, redFlagJson, flags.get)
  })

  it('question keeps its exact category, word keeps its kind', async () => {
    v.importer.register('question', createEach(v.api.jobs.createQuestion))
    v.importer.register('word', createEach(v.api.english.create))
    const question = await v.api.jobs.createQuestion({
      category: 'salary',
      topic: 'Гроші',
      question: 'Які очікування?',
      answer: 'Від 3000',
      lang: 'en',
      difficulty: 3,
      tagIds
    })
    const getQuestion = async (id: string): Promise<typeof question | null> =>
      (await v.api.jobs.questions({})).find((q) => q.id === id) ?? null
    await roundTrip('question', question, questionJson, getQuestion)

    const word = await v.api.english.create({
      term: 'rollout',
      translation: 'викатка',
      kind: 'phrase',
      transcription: 'ˈrəʊlaʊt',
      example: 'A staged rollout',
      exampleTranslation: 'Поетапна викатка',
      context: 'Slack',
      notes: 'n',
      tagIds
    })
    await roundTrip('word', word, wordJson, v.api.english.get)
  })

  it('checklist template: one object, sections and hints, tags', async () => {
    const api = v.api.checklists
    v.importer.register('checklist', createEach(api.importTemplate))
    const template = await api.importTemplate({
      title: 'Деплой',
      description: 'Опис',
      sections: [
        { title: 'А', items: ['x', { text: 'y', hint: 'h' }] },
        { title: '', items: ['z'] }
      ],
      tagIds
    })
    const details = async (
      id: string
    ): Promise<NonNullable<Awaited<ReturnType<typeof api.get>>> | null> => api.get(id)
    const toJson = (d: NonNullable<Awaited<ReturnType<typeof api.get>>>): object =>
      checklistJson(
        d,
        [...d.items].sort((a, b) => a.position - b.position)
      )
    const full = await details(template.id)
    // «Скопіювати як JSON» of a checklist is one object: the import takes it as it is.
    await roundTrip('checklist', full as NonNullable<typeof full>, toJson, details, (json) => json)
  })
})
