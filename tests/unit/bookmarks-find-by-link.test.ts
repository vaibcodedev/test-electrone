/** findByLink looks through every live bookmark of a host, not just the newest page of them. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KnowledgeModule } from '@main/domains/knowledge'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let knowledge: KnowledgeModule
beforeEach(() => {
  v = openVault()
  knowledge = new KnowledgeModule(v.m, () => ({
    schedule: () => undefined,
    refresh: async () => true,
    refreshIcons: async () => ({ found: 0, checked: 0, more: false })
  }))
  for (const d of knowledge.descriptors) v.registry.register(d)
})
afterEach(() => v.close())

describe('findByLink', () => {
  it('finds the oldest of 300 bookmarks of one host', async () => {
    const api = knowledge.bookmarksApi()
    const first = await api.create({ title: 'Перша', url: 'https://github.com/oldest/repo' })
    for (let i = 0; i < 300; i++)
      await api.create({ title: `Репо ${i}`, url: `https://github.com/u/r${i}` })
    expect(knowledge.bookmarkLinks.findByLink('https://github.com/oldest/repo')?.id).toBe(first.id)
  })

  it('does not care about the case of the host or www', async () => {
    const api = knowledge.bookmarksApi()
    const b = await api.create({ title: 'Док', url: 'https://Docs.Example.com/Guide' })
    expect(knowledge.bookmarkLinks.findByLink('http://www.docs.example.com/Guide')?.id).toBe(b.id)
    expect(knowledge.bookmarkLinks.findByLink('https://docs.example.com/other')).toBeNull()
  })

  it('a bookmark in the trash is not found, a restored one is again', async () => {
    const api = knowledge.bookmarksApi()
    const b = await api.create({ title: 'Док', url: 'https://example.com/a' })
    await api.remove(b.id)
    expect(knowledge.bookmarkLinks.findByLink('https://example.com/a')).toBeNull()
    v.trash.restore({ type: 'bookmark', id: b.id })
    expect(knowledge.bookmarkLinks.findByLink('https://example.com/a')?.id).toBe(b.id)
  })

  it('what is not a web link finds nothing', () => {
    expect(knowledge.bookmarkLinks.findByLink('')).toBeNull()
    expect(knowledge.bookmarkLinks.findByLink('просто текст')).toBeNull()
    expect(knowledge.bookmarkLinks.findByLink('file:///C:/a.txt')).toBeNull()
  })
})
