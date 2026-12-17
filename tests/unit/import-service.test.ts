/** JSON import on a real database. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KnowledgeModule } from '@main/domains/knowledge'
import { EnglishModule } from '@main/domains/english'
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

describe('import skips duplicates', () => {
  it('a link already saved or repeated in the file is skipped and counted; a page of a busy host too', async () => {
    const knowledge = new KnowledgeModule(v.m)
    for (const d of knowledge.descriptors) v.registry.register(d)
    const api = knowledge.bookmarksApi()
    // More than 200 newer bookmarks of the same host: the old one is still found.
    const old = await api.create({ title: 'Стара', url: 'https://example.com/old' })
    for (let i = 0; i < 205; i++)
      await api.create({ title: `Б${i}`, url: `https://example.com/p${i}` })
    expect(knowledge.bookmarkLinks.findByLink('http://www.example.com/old/')?.id).toBe(old.id)

    v.importer.register(
      'bookmark',
      createEach(api.create, () => knowledge.bookmarkLinks.duplicateLinks())
    )
    const result = await v.importer.run({
      kind: 'bookmark',
      payload: [
        { title: 'Знову стара', url: 'https://example.com/old?utm_source=x' },
        { title: 'Нова', url: 'https://example.org/new' },
        { title: 'Нова ще раз', url: 'https://www.example.org/new/' },
        { title: 'Без посилання' }
      ]
    })
    expect(result).toMatchObject({ created: 2, skipped: 2 })
  })

  it('a word already in the dictionary or repeated in the file is skipped', async () => {
    const english = new EnglishModule(v.m)
    await v.api.english.create({ term: 'Deploy', translation: 'розгортати' })
    v.importer.register(
      'word',
      createEach(v.api.english.create, () => english.duplicateTerms())
    )
    const result = await v.importer.run({
      kind: 'word',
      payload: [
        { term: 'deploy', translation: 'x' },
        { term: 'merge', translation: 'злиття' },
        { term: 'Merge', translation: 'злити' }
      ]
    })
    expect(result).toMatchObject({ created: 1, skipped: 2 })
    expect((await v.api.english.list({})).map((w) => w.term).sort()).toEqual(['Deploy', 'merge'])
  })
})

describe('import tags by name', () => {
  const setup = (): {
    api: ReturnType<KnowledgeModule['snippetsApi']>
    tagNames: (id: string) => Promise<string[]>
  } => {
    const knowledge = new KnowledgeModule(v.m)
    for (const d of knowledge.descriptors) v.registry.register(d)
    const api = knowledge.snippetsApi()
    v.importer.register('snippet', createEach(api.create))
    const tagNames = async (id: string): Promise<string[]> =>
      ((await api.get(id))?.tags ?? []).map((t) => t.name)
    return { api, tagNames }
  }

  it('an existing tag is matched in any case, a missing one is created once, repeats count once', async () => {
    const { api, tagNames } = setup()
    const react = v.tags.create({ name: 'React' })
    const result = await v.importer.run({
      kind: 'snippet',
      payload: [
        { title: 'a', tags: ['react', 'Хуки', 'ХУКИ', 'React'] },
        { title: 'b', tags: ['хуки'] },
        { title: 'c' }
      ]
    })
    expect(result.created).toBe(3)
    const names = v.tags.list().map((t) => t.name)
    expect(names.sort()).toEqual(['React', 'Хуки'])
    const [a, b, c] = (await api.list({})).sort((x, y) => x.title.localeCompare(y.title))
    expect((await tagNames(a.id)).sort()).toEqual(['React', 'Хуки'])
    expect(a.tags.map((t) => t.id)).toContain(react.id)
    expect(await tagNames(b.id)).toEqual(['Хуки'])
    expect(c.tags).toEqual([])
  })

  it('a failed import leaves no new tags (and no records) behind', async () => {
    const { api } = setup()
    // Every item is created with its tags, then the module refuses: the savepoint takes all of it back.
    const create = createEach(api.create)
    v.importer.register('snippet', async (data, ctx) => {
      await create(data, ctx)
      throw new Error('boom')
    })
    await expect(
      v.importer.run({
        kind: 'snippet',
        payload: [
          { title: 'a', tags: ['Нова'] },
          { title: 'b', tags: ['Ще одна'] }
        ]
      })
    ).rejects.toThrow('boom')
    expect(v.tags.list()).toEqual([])
    expect(await api.list({})).toEqual([])
  })

  it('a skipped duplicate creates none of its tags', async () => {
    await v.api.english.create({ term: 'deploy' })
    const english = new EnglishModule(v.m)
    v.importer.register(
      'word',
      createEach(v.api.english.create, () => english.duplicateTerms())
    )
    const result = await v.importer.run({
      kind: 'word',
      payload: [{ term: 'Deploy', tags: ['Не потрібна'] }]
    })
    expect(result).toMatchObject({ created: 0, skipped: 1 })
    expect(v.tags.list()).toEqual([])
  })

  it('several checklist templates at once, each with its tags; the first is opened', async () => {
    v.importer.register('checklist', createEach(v.api.checklists.importTemplate))
    const result = await v.importer.run({
      kind: 'checklist',
      payload: [
        { title: 'Перший', tags: ['деплой'], sections: [{ items: ['a', 'b'] }] },
        { title: 'Другий', sections: [{ title: 'Розділ', items: [{ text: 'c', hint: 'h' }] }] }
      ]
    })
    expect(result.created).toBe(2)
    const first = await v.api.checklists.get(result.firstId ?? '')
    expect(first?.title).toBe('Перший')
    expect(first?.tags.map((t) => t.name)).toEqual(['деплой'])
    expect(first?.items.map((i) => i.text)).toEqual(['a', 'b'])
    // An old single-object file still imports as one template.
    const single = await v.importer.run({
      kind: 'checklist',
      payload: { title: 'Третій', sections: [{ items: ['x'] }] }
    })
    expect(single.created).toBe(1)
    expect((await v.api.checklists.list({ kind: 'template' })).length).toBe(3)
  })
})
