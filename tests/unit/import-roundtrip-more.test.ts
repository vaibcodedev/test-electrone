/**
 * «Скопіювати як JSON» → «Імпорт з JSON» for notes, problems, the AI base, companies and portfolio cases on a real
 * database: the copy is the same record (tags by name); a company of the same name is skipped, not «created».
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IMPORT_DEFS, unknownImportKeys, type ImportKind } from '@shared/domain/import'
import { KnowledgeModule } from '@main/domains/knowledge'
import { FreelanceModule } from '@main/domains/freelance'
import { createEach } from '@main/services/import-service'
import { noteJson } from '@/domains/notes/model/note-json'
import { problemJson } from '@/domains/problems/model/problem-json'
import { claudeJson } from '@/domains/claude/model/claude-json'
import { companyJson } from '@/domains/jobs/model/company-json'
import { caseJson } from '@/domains/freelance/model/case-json'
import { componentJson } from '@/domains/components/model/component-json'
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
  get: (id: string) => Promise<R | null>
): Promise<void> {
  const json = toJson(record)
  expect(json).toHaveProperty('tags')
  // The copy holds only fields the import takes: no «unknown fields» warning.
  expect(unknownImportKeys(IMPORT_DEFS[kind].schema, [json])).toEqual([])
  const result = await v.importer.run({ kind, payload: [json] })
  expect(result.created).toBe(1)
  expect(result.firstId).not.toBe(record.id)
  const copy = await get(result.firstId ?? '')
  expect(copy).not.toBeNull()
  expect(toJson(copy as R)).toEqual(json)
}

const knowledge = (): KnowledgeModule => {
  const k = new KnowledgeModule(v.m)
  for (const d of k.descriptors) v.registry.register(d)
  return k
}

describe('export → import gives the same record', () => {
  it('note, problem and AI-base record (Markdown with a code block inside)', async () => {
    const k = knowledge()
    const notes = k.notesApi()
    const problems = k.problemsApi()
    const claude = k.claudeApi()
    v.importer.register('note', createEach(notes.create))
    v.importer.register('problem', createEach(problems.create))
    v.importer.register('claude', createEach(claude.create))

    const note = await notes.create({
      title: 'Процес',
      body: '## Код\n\n```ts\nconst a = 1\n```',
      folder: 'Процеси',
      tagIds
    })
    await roundTrip('note', note, noteJson, notes.get)

    const problem = await problems.create({
      title: 'Invalid hook call',
      errorText: 'Uncaught Error: Invalid hook call',
      cause: 'Два React',
      solution: '`dedupe`',
      context: 'Vite',
      resolved: false,
      tagIds
    })
    await roundTrip('problem', problem, problemJson, problems.get)

    const prompt = await claude.create({
      kind: 'prompt',
      title: 'Рев’ю',
      summary: 'Коротко',
      content: 'Ти — рев’юер…',
      url: 'https://example.com/p',
      works: true,
      tagIds
    })
    // The copy counter is Vault's statistics, not part of the record.
    expect(claudeJson(prompt)).not.toHaveProperty('copyCount')
    await roundTrip('claude', prompt, claudeJson, claude.get)
  })

  it('company: every field, a size typed with a hyphen comes in as its bucket', async () => {
    const jobs = v.api.jobs
    v.importer.register('company', createEach(jobs.createCompany))
    const company = await jobs.createCompany({
      name: 'Grammarly',
      website: 'https://www.grammarly.com',
      reviewsUrl: 'https://jobs.dou.ua/companies/grammarly/reviews/',
      stack: 'React, TS',
      size: '501–1000',
      location: 'Київ',
      contacts: 'HR: Олена',
      notes: 'Тестове',
      rating: 4,
      tagIds
    })
    // A renamed copy: the original's name would be the same company, not a new one.
    const json = { ...companyJson(company), name: 'Grammarly Copy', size: '501-1000' }
    const result = await v.importer.run({ kind: 'company', payload: [json] })
    expect(result.created).toBe(1)
    const copy = await jobs.company(result.firstId ?? '')
    expect(copy && companyJson(copy)).toEqual({ ...json, size: '501–1000' })
  })

  it('company: a size no bucket matches («201–800» from DOU) comes back as written', async () => {
    const jobs = v.api.jobs
    v.importer.register('company', createEach(jobs.createCompany))
    const company = await jobs.createCompany({ name: 'DOU', size: '201–800', tagIds })
    const json = { ...companyJson(company), name: 'DOU Copy' }
    expect(json.size).toBe('201–800')
    const result = await v.importer.run({ kind: 'company', payload: [json] })
    const copy = await jobs.company(result.firstId ?? '')
    expect(copy?.size).toBe('201–800')
    expect(copy && companyJson(copy)).toEqual(json)
  })

  it('UI component: code, language, preview background and source link', async () => {
    const components = v.api.components
    v.importer.register('component', createEach(components.create))
    const c = await components.create({
      title: 'Кнопка',
      description: 'Лічильник',
      code: "import { useState } from 'react'\n\nexport default function A() {\n  return <b />\n}",
      language: 'jsx',
      sourceUrl: 'https://ui.shadcn.com/docs/components/button',
      previewBg: 'grid',
      tagIds
    })
    await roundTrip('component', c, componentJson, components.get)
  })

  it('portfolio case: the text fields and the link', async () => {
    const cases = new FreelanceModule(v.m, v.crm).casesApi()
    v.importer.register('case', createEach(cases.create))
    const c = await cases.create({
      title: 'Магазин',
      niche: 'Shopify',
      client: 'Бренд, США',
      problem: 'Повільно',
      whatDone: '- Hydrogen',
      result: '+28%',
      stack: 'Shopify',
      url: 'https://example.com',
      textEn: 'Rebuilt a store',
      tagIds
    })
    await roundTrip('case', c, caseJson, cases.get)
  })
})

describe('companies: the same name is skipped', () => {
  it('one already in Vault (any case) and a repeat in the file are skipped and counted', async () => {
    const jobs = v.api.jobs
    await jobs.createCompany({ name: 'Grammarly' })
    v.importer.register(
      'company',
      createEach(jobs.createCompany, () => v.jobs.duplicateCompanies())
    )
    const result = await v.importer.run({
      kind: 'company',
      payload: [
        { name: '  grammarly ', tags: ['Не потрібна'] },
        { name: 'MacPaw' },
        { name: 'MACPAW' }
      ]
    })
    expect(result).toMatchObject({ created: 1, skipped: 2 })
    expect((await jobs.companies({})).map((c) => c.name).sort()).toEqual(['Grammarly', 'MacPaw'])
    // A skipped company creates none of its tags.
    expect(v.tags.list().map((t) => t.name)).not.toContain('Не потрібна')
  })
})
