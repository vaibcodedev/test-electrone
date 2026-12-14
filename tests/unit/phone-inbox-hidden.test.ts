/**
 * Links the phone's copy hides («[прихований запис]») in an edit, past the cases of phone-inbox-edit.test.ts: one
 * placeholder added is as unknown as one removed; a local project's link (always hidden) and one to a record in the
 * trash come back in place; a field the phone did not send keeps its links untouched.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HIDDEN_LINKS, HIDDEN_LINKS_SHOWN } from '@main/services/phone/inbox/edit-guard'
import { PHONE_HIDDEN_LINK as H } from '@main/services/phone/safe-text'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let s: InboxSetup
beforeEach(async () => {
  s = await inboxSetup()
})
afterEach(() => s.close())

type Op = Parameters<InboxSetup['send']>[0]

async function run(op: Op): Promise<{ state?: string; message?: string | null }> {
  const id = await s.send(op)
  await s.take()
  const row = s.ledger.get(id)
  return { state: row?.state, message: row?.message }
}

const LOCAL = '[Сервер](vault:devProject/dp1)'

async function note(title: string, body: string): Promise<{ id: string; updatedAt: number }> {
  return s.knowledge.notesApi().create({ title, body })
}
const bodyOf = async (id: string): Promise<string | undefined> =>
  (await s.knowledge.notesApi().get(id))?.body

describe('hidden links in an edit', () => {
  it('a placeholder more than there were links is refused; the text stays as it was', async () => {
    const n = await note('Н', `див. ${LOCAL}`)
    const edit = { type: 'note.update' as const, id: n.id, baseUpdatedAt: n.updatedAt }
    expect(await run({ ...edit, body: `${H} і ще ${H}` })).toEqual({
      state: 'rejected',
      message: HIDDEN_LINKS
    })
    expect(await bodyOf(n.id)).toBe(`див. ${LOCAL}`)
  })

  it('a local project’s link is always hidden and comes back where the person left it', async () => {
    const n = await note('Н', `див. ${LOCAL}`)
    const r = await run({
      type: 'note.update',
      id: n.id,
      baseUpdatedAt: n.updatedAt,
      body: `Спершу текст. ${H} — наприкінці`
    })
    expect(r.state).toBe('applied')
    expect(await bodyOf(n.id)).toBe(`Спершу текст. ${LOCAL} — наприкінці`)
  })

  it('a link to a record in the trash comes back; one to a live record is plain text', async () => {
    const trashed = '[Стара](vault:idea/old)'
    const live = '[Жива](vault:idea/live)'
    s.api.mentions = {
      resolve: async (refs) =>
        refs.map((r) => ({
          ...r,
          title: '',
          state: r.id === 'old' ? ('trashed' as const) : ('live' as const)
        }))
    }
    const n = await note('Н', `${trashed} ${live}`)
    const r = await run({
      type: 'note.update',
      id: n.id,
      baseUpdatedAt: n.updatedAt,
      body: `${H} ${live} нове`
    })
    expect(r.state).toBe('applied')
    expect(await bodyOf(n.id)).toBe(`${trashed} ${live} нове`)
  })

  it('a field not sent keeps its links; a placeholder in a field that hides none is refused', async () => {
    const ideas = s.ideas.api()
    const idea = await ideas.create({ title: 'Ідея', body: `про ${LOCAL}` })
    const r = await run({
      type: 'idea.update',
      id: idea.id,
      baseUpdatedAt: idea.updatedAt,
      title: 'Нова назва'
    })
    expect(r.state).toBe('applied')
    const now = await ideas.get(idea.id)
    expect(now).toMatchObject({ title: 'Нова назва', body: `про ${LOCAL}` })
    expect(
      await run({
        type: 'idea.update',
        id: idea.id,
        baseUpdatedAt: now!.updatedAt,
        title: `Назва ${H}`
      })
    ).toEqual({ state: 'rejected', message: HIDDEN_LINKS_SHOWN })
    expect((await ideas.get(idea.id))?.title).toBe('Нова назва')
  })
})
