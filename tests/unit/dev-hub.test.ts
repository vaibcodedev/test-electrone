/**
 * A local project as the centre of its work: it is a registry entity (search, links, purge with its traces), its
 * page gathers the linked records and the ones with its tag, and the records that only mention its name are
 * offered for «Зв’язати всі» — found through the search index, checked as whole words, never linked on their own.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdtempSync } from 'fs'
import { eq } from 'drizzle-orm'
import { devProjects } from '@main/db/schema'
import { tmpdir } from 'os'
import { join } from 'path'
import type { DevProject } from '@shared/domain/dev'
import { wikiLink } from '@shared/wikilinks'
import { KnowledgeModule } from '@main/domains/knowledge'
import { namePattern } from '@main/domains/dev-projects/hub'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let knowledge: KnowledgeModule
let project: DevProject

const note = async (title: string, body = ''): Promise<string> =>
  (await knowledge.notesApi().create({ title, body })).id
const titles = async (): Promise<string[]> =>
  (await v.api.devProjects.suggestLinks(project.id)).map((s) => s.title).sort()

beforeEach(async () => {
  v = openVault()
  knowledge = new KnowledgeModule(v.m)
  for (const d of knowledge.descriptors) v.registry.register(d)
  project = await v.api.devProjects.create({
    name: 'Vault Landing',
    path: mkdtempSync(join(tmpdir(), 'vault-hub-')),
    notes: 'Порт 5173'
  })
})
afterEach(() => v.close())

describe('namePattern', () => {
  it('whole words in any case, whatever separates them', () => {
    const re = namePattern('test-all-electrone')!
    expect(re.test('Баг у Test All Electrone')).toBe(true)
    expect(re.test('див. test_all.electrone')).toBe(true)
    expect(re.test('contest-all-electrones')).toBe(false)
    expect(namePattern('Сайт клініки')!.test('для САЙТ КЛІНІКИ')).toBe(true)
  })

  it('a name too short to mean the project gives nothing', () => {
    expect(namePattern('UI')).toBeNull()
    expect(namePattern('  ')).toBeNull()
  })
})

describe('a project in the registry', () => {
  it('is found by its name and folder, and Ctrl+K opens its page', async () => {
    const byName = v.search.query({ text: 'Landing' }).map((h) => h.type)
    expect(byName).toContain('devProject')
    const folder = project.path.split(/[\\/]/).pop()!
    expect(v.search.query({ text: folder }).map((h) => h.id)).toContain(project.id)
    // Kept from AI: the notes may hold accesses.
    expect(v.registry.aiText({ type: 'devProject', id: project.id })).toBeNull()
  })

  it('«Прибрати з Vault» takes its links and index entry with it, the folder stays on disk', async () => {
    const n = await note('Деплой')
    await v.api.devProjects.linkMany({ projectId: project.id, refs: [{ type: 'note', id: n }] })
    await v.api.devProjects.remove(project.id)
    expect(v.links.list({ type: 'note', id: n })).toEqual([])
    expect(v.search.query({ text: 'Landing' }).map((h) => h.type)).not.toContain('devProject')
    expect(await v.api.devProjects.list()).toEqual([])
    expect(existsSync(project.path)).toBe(true)
  })

  it('the timer counts a project in the trash as gone', () => {
    const owner = v.devProjects.timerOwner()
    const live = (): string[] => [...(owner.liveIds?.([project.id]) ?? [])]
    expect(live()).toEqual([project.id])
    v.db.orm
      .update(devProjects)
      .set({ deletedAt: Date.now() })
      .where(eq(devProjects.id, project.id))
      .run()
    expect(live()).toEqual([])
  })
})

describe('suggestions', () => {
  it('records that name the project, as whole words, in the title or the text', async () => {
    await note('Деплой Vault Landing')
    await note('Задачі', 'Для vault-landing треба оновити React.')
    await note('Інше', 'vaultlanding без пробілу — не те')
    await note('Посилання', `${wikiLink({ type: 'note', id: 'x1' }, 'Landing')} і більше нічого`)
    expect(await titles()).toEqual(['Деплой Vault Landing', 'Задачі'])
  })

  it('a «vault:» link to another record is no mention of «Vault»', async () => {
    const vault = await v.api.devProjects.create({
      name: 'Vault',
      path: mkdtempSync(join(tmpdir(), 'vault-hub-'))
    })
    const other = await note('Ідеї')
    await note('Список', `Див. ${wikiLink({ type: 'note', id: other }, 'ідеї')}`)
    await note('План', 'Оновити Vault до beta.84')
    // Other projects («Vault Landing» names Vault too) are never offered: projects aren't linked to projects.
    const found = await v.api.devProjects.suggestLinks(vault.id)
    expect(found.map((s) => s.title)).toEqual(['План'])
  })

  it('leaves out what is tied already: linked, tagged, mentioned with «[[», in the trash', async () => {
    const linked = await note('Vault Landing: релізи')
    await note(
      'Vault Landing: тексти',
      `Див. ${wikiLink({ type: 'devProject', id: project.id }, 'проєкт')}`
    )
    const trashed = await note('Vault Landing: старе')
    await knowledge.notesApi().remove(trashed)
    const tagged = await note('Vault Landing: бекенд')
    const tag = v.tags.create({ name: 'vault landing' })
    v.tags.setOn(tag.id, { type: 'note', id: tagged }, true)
    await note('Vault Landing: дизайн')
    await v.api.devProjects.linkMany({
      projectId: project.id,
      refs: [{ type: 'note', id: linked }]
    })
    expect(await titles()).toEqual(['Vault Landing: дизайн'])
  })

  it('«Зв’язати всі» links them once; the page then lists them with the tagged ones', async () => {
    const a = await note('Vault Landing — SEO')
    const b = await note('Vault Landing — аналітика')
    const tagged = await note('Чек-лист релізу')
    const tag = v.tags.create({ name: 'VAULT LANDING' })
    v.tags.setOn(tag.id, { type: 'note', id: tagged }, true)
    v.tags.setOn(tag.id, { type: 'note', id: a }, true)
    const refs = (await v.api.devProjects.suggestLinks(project.id)).map(({ type, id }) => ({
      type,
      id
    }))
    expect(refs).toEqual([{ type: 'note', id: b }])
    expect(await v.api.devProjects.linkMany({ projectId: project.id, refs })).toBe(1)
    expect(await v.api.devProjects.linkMany({ projectId: project.id, refs })).toBe(0)
    // A record gone meanwhile is skipped, not an error.
    expect(
      await v.api.devProjects.linkMany({
        projectId: project.id,
        refs: [{ type: 'note', id: 'gone' }]
      })
    ).toBe(0)
    await v.api.devProjects.linkMany({ projectId: project.id, refs: [{ type: 'note', id: a }] })
    const related = await v.api.devProjects.related(project.id)
    expect(related.tag).toEqual({ id: tag.id, name: 'VAULT LANDING' })
    const byId = new Map(related.items.map((i) => [i.id, i]))
    expect(byId.get(b)).toMatchObject({ viaTag: false, linkId: expect.any(String) })
    expect(byId.get(tagged)).toMatchObject({ viaTag: true, linkId: null })
    expect(byId.get(a)).toMatchObject({ viaTag: true, linkId: expect.any(String) })
    expect(await titles()).toEqual([])
  })

  it('rejects a list longer than one «Зв’язати всі» can be', async () => {
    const refs = Array.from({ length: 101 }, (_, i) => ({ type: 'note' as const, id: `n${i}` }))
    await expect(v.api.devProjects.linkMany({ projectId: project.id, refs })).rejects.toThrow()
  })
})
