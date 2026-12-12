/** «Ідея → дошка»: a board of the idea that is in the trash is not doubled — the person is told to restore it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdeasModule } from '@main/domains/ideas'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let ideas: IdeasModule
beforeEach(() => {
  v = openVault()
  ideas = new IdeasModule(v.m, v.boards)
  v.registry.register(ideas.descriptor)
})
afterEach(() => v.close())

describe('idea → board', () => {
  it('refuses while the board is in the trash, and makes a new one once it is gone for good', async () => {
    const api = ideas.api()
    const idea = await api.create({ title: 'Ідея' })
    const board = await api.convertToBoard(idea.id)
    await expect(api.convertToBoard(idea.id)).rejects.toThrow(/вже є дошка/)

    await v.api.boards.remove(board.id)
    await expect(api.convertToBoard(idea.id)).rejects.toThrow(/в кошику/)
    expect(v.boards.listBoards()).toEqual([])

    v.trash.purge({ type: 'board', id: board.id })
    const fresh = await api.convertToBoard(idea.id)
    expect(fresh.id).not.toBe(board.id)
  })
})
