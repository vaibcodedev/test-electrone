/** Quick add, the rest of the cases: link only, repeated link, the «term — translation» separators, event time, inbox. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QuickAddService } from '@main/services/quick-add-service'
import type { DbContext } from '@main/db/client'
import { MAX } from '@shared/domain/limits'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

type Call = Record<string, unknown>

function service(existing = false): { svc: QuickAddService; calls: Record<string, Call[]> } {
  const calls: Record<string, Call[]> = { create: [], createFromUrl: [], word: [], event: [] }
  const api = {
    bookmarks: {
      create: async (input: Call) => (calls.create.push(input), { id: 'b1', title: input.title }),
      createFromUrl: async (input: Call) => (
        calls.createFromUrl.push(input),
        { bookmark: { id: 'b2', title: String(input.title) }, existing }
      )
    },
    english: {
      create: async (input: Call) => (calls.word.push(input), { id: 'w1', term: input.term })
    },
    events: {
      create: async (input: Call) => (calls.event.push(input), { id: 'e1', title: input.title })
    }
  }
  const svc = new QuickAddService(
    api as unknown as ConstructorParameters<typeof QuickAddService>[0],
    {} as DbContext
  )
  return { svc, calls }
}

describe('bookmark', () => {
  it('a bare link: no title typed, no notes', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'bookmark', text: 'https://example.com/a' })
    expect(calls.createFromUrl[0]).toMatchObject({ url: 'https://example.com/a', notes: '' })
  })

  it('a link saved before answers existing: true', async () => {
    const { svc } = service(true)
    const r = await svc.add({ target: 'bookmark', text: 'https://example.com/a' })
    expect(r.existing).toBe(true)
  })

  it('a text over the limit of the window is refused, nothing is saved', async () => {
    const { svc, calls } = service()
    await expect(
      svc.add({ target: 'bookmark', text: `Назва\nhttps://x.com ${'я'.repeat(6000)}` })
    ).rejects.toThrow()
    expect(calls.createFromUrl).toEqual([])
  })
})

describe('word', () => {
  it.each([
    ['deploy — розгортати', 'розгортати'],
    ['deploy = розгортати', 'розгортати'],
    ['deploy - розгортати', 'розгортати']
  ])('«%s» splits into the term and its translation', async (text, translation) => {
    const { svc, calls } = service()
    await svc.add({ target: 'word', text })
    expect(calls.word[0]).toMatchObject({ term: 'deploy', translation })
  })

  it('a hyphen inside a word does not split it', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'word', text: 'well-known' })
    expect(calls.word[0]).toMatchObject({ term: 'well-known', translation: '' })
  })

  it('a term longer than 300 characters is clipped', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'word', text: 'a'.repeat(MAX.title) })
    expect(String(calls.word[0].term).length).toBeLessThanOrEqual(300)
  })
})

describe('event', () => {
  afterEach(() => vi.useRealTimers())

  it.each([
    ['an ordinary day', new Date(2026, 4, 10, 15, 30)],
    ['the evening before a DST switch', new Date(2026, 2, 28, 23, 50)],
    ['the night of a DST switch back', new Date(2026, 9, 24, 23, 50)]
  ])('is tomorrow 10:00 local on %s', async (_name, now) => {
    vi.useFakeTimers({ toFake: ['Date'], now })
    const { svc, calls } = service()
    await svc.add({ target: 'event', text: 'Дзвінок' })
    const at = new Date(calls.event[0].startAt as number)
    const tomorrow = new Date(now)
    tomorrow.setDate(now.getDate() + 1)
    expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes()]).toEqual(
      [tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate(), 10, 0]
    )
  })
})

describe('card inbox', () => {
  let v: Vault
  afterEach(() => v.close())

  const quick = (): QuickAddService =>
    new QuickAddService(v.api as unknown as ConstructorParameters<typeof QuickAddService>[0], v.db)

  it('without a board it says to create one', async () => {
    v = openVault()
    await expect(quick().add({ target: 'card', text: 'Задача' })).rejects.toThrow(
      'Спершу створіть хоча б одну дошку'
    )
  })

  it('lands in the first column of the live board, archived and trashed ones skipped', async () => {
    v = openVault()
    const archived = await v.api.boards.create({ title: 'Архів' })
    await v.api.boards.update({ id: archived.id, patch: { archived: true } })
    const trashed = await v.api.boards.create({ title: 'Кошик' })
    await v.api.boards.remove(trashed.id)
    const live = await v.api.boards.create({ title: 'Жива' })
    const r = await quick().add({ target: 'card', text: 'Задача\nопис' })
    const card = (await v.api.boards.details(live.id))!.cards.find((c) => c.id === r.id)
    expect(card?.columnId).toBe(v.boards.columns(live.id)[0].id)
    expect(card?.description).toBe('опис')
  })
})
