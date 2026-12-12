/**
 * Quick add («Швидке додавання»): nothing typed is lost — for a bookmark everything besides the link goes to
 * notes, for a word written as «term — translation» the following lines go to notes.
 */
import { describe, expect, it, vi } from 'vitest'
import { QuickAddService } from '@main/services/quick-add-service'
import type { DbContext } from '@main/db/client'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

type Call = Record<string, unknown>

function service(): { svc: QuickAddService; calls: Record<string, Call[]> } {
  const calls: Record<string, Call[]> = { create: [], createFromUrl: [], word: [] }
  const api = {
    bookmarks: {
      create: async (input: Call) => {
        calls.create.push(input)
        return { id: 'b1', title: String(input.title) }
      },
      createFromUrl: async (input: Call) => {
        calls.createFromUrl.push(input)
        return { bookmark: { id: 'b2', title: String(input.title) }, existing: false }
      }
    },
    english: {
      create: async (input: Call) => {
        calls.word.push(input)
        return { id: 'w1', term: String(input.term) }
      }
    }
  }
  const svc = new QuickAddService(
    api as unknown as ConstructorParameters<typeof QuickAddService>[0],
    {} as DbContext
  )
  return { svc, calls }
}

describe('quick add → bookmark', () => {
  it('keeps the comment around a link on the second line, without the link itself', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'bookmark', text: 'Цікава стаття\nhttps://x.com гарний розбір' })
    expect(calls.createFromUrl[0]).toMatchObject({
      url: 'https://x.com',
      title: 'Цікава стаття',
      notes: 'гарний розбір'
    })
  })

  it('drops the line that held only the link and keeps the rest', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'bookmark', text: 'Назва\nhttps://x.com/a\nдумка', extra: 'ще' })
    expect(calls.createFromUrl[0]).toMatchObject({ notes: 'думка\nще' })
  })

  it('keeps several lines of text without a link in notes', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'bookmark', text: 'Книга\nавтор Іван\nпорадили' })
    expect(calls.create[0]).toMatchObject({
      title: 'Книга',
      url: '',
      notes: 'автор Іван\nпорадили'
    })
  })

  it('still puts the text after a pasted link into notes', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'bookmark', text: 'https://x.com\nНазва\nкоментар' })
    expect(calls.createFromUrl[0]).toMatchObject({ title: 'Назва', notes: 'Назва\nкоментар' })
  })
})

describe('quick add → word', () => {
  it('«term — translation» keeps the following lines as notes', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'word', text: 'deploy — розгортати\nз код-рев’ю' })
    expect(calls.word[0]).toMatchObject({
      term: 'deploy',
      translation: 'розгортати',
      notes: 'з код-рев’ю'
    })
  })

  it('a bare term takes the following lines as its translation', async () => {
    const { svc, calls } = service()
    await svc.add({ target: 'word', text: 'deploy\nрозгортати' })
    expect(calls.word[0]).toMatchObject({ term: 'deploy', translation: 'розгортати', notes: '' })
  })
})
