/** JSON import on a real database. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KnowledgeModule } from '@main/domains/knowledge'
import { createEach } from '@main/services/import-service'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
beforeEach(() => {
  v = openVault()
})
afterEach(() => v.close())

describe('import is all or nothing', () => {
  it('an error on the N-th item rolls back the items before it', async () => {
    v.importer.register('idea', async (data) => {
      const items = data as { title: string }[]
      items.forEach((it, i) => {
        if (i === 2) throw new Error('boom')
        v.boards.createBoard({ title: it.title })
      })
      return { created: items.length }
    })
    await expect(
      v.importer.run({ kind: 'idea', payload: [{ title: 'a' }, { title: 'b' }, { title: 'c' }] })
    ).rejects.toThrow('boom')
    expect(v.boards.listBoards()).toEqual([])
  })
})

describe('import creates every item', () => {
  it('items with the default title and nothing else are not merged into one draft', async () => {
    const knowledge = new KnowledgeModule(v.m)
    for (const d of knowledge.descriptors) v.registry.register(d)
    const api = knowledge.snippetsApi()
    v.importer.register('snippet', createEach(api.create))
    const result = await v.importer.run({
      kind: 'snippet',
      payload: [{ title: 'Новий сніпет' }, { title: 'Новий сніпет' }, { title: 'Новий сніпет' }]
    })
    expect(result.created).toBe(3)
    expect(await api.list({})).toHaveLength(3)
    // An untouched draft made by «+ Створити» before the import is not taken over either.
    const draft = await api.create({ title: 'Новий сніпет' })
    await v.importer.run({ kind: 'snippet', payload: [{ title: 'Новий сніпет' }] })
    expect((await api.list({})).filter((s) => s.id === draft.id)).toHaveLength(1)
    expect(await api.list({})).toHaveLength(5)
  })
})
