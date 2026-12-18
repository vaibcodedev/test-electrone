/**
 * OldDraftSweep on a real database: the empty «Нова …» records older versions left go to the trash once (restorable
 * from there); a record with anything of the person's in it — text, a tag, a link, a file, a mention, an edit — stays.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { eq } from 'drizzle-orm'
import { interviewQuestions } from '@main/db/schema'
import { MentionService } from '@main/services/mention-service'
import { OLD_DRAFTS_SWEPT, OldDraftSweep } from '@main/services/old-draft-sweep'
import { vaultHref } from '@shared/wikilinks'
import type { EntityRef } from '@shared/domain/common'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

let v: Vault
let seeded: string[]
beforeEach(() => {
  v = openVault()
  seeded = []
})
afterEach(() => v.close())

const sweep = (): number =>
  new OldDraftSweep({
    repo: v.m.repo,
    registry: v.registry,
    mentions: new MentionService(v.db, v.registry),
    ledger: {
      isSeeded: (k) => seeded.includes(k),
      markSeeded: (k) => void seeded.push(k)
    }
  }).run()

const alive = (ref: EntityRef): boolean => !!v.registry.findRow(ref)
const question = async (over: { question?: string; answer?: string } = {}): Promise<EntityRef> => {
  const q = await v.api.jobs.createQuestion({ question: 'Нове питання', ...over })
  return { type: 'question', id: q.id }
}

describe('OldDraftSweep', () => {
  it('moves an untouched «Нове питання» to the trash, from where it comes back', async () => {
    const draft = await question()
    expect(sweep()).toBe(1)
    expect(alive(draft)).toBe(false)
    expect(v.trash.list().map((i) => i.id)).toEqual([draft.id])
    v.trash.restore(draft)
    expect(alive(draft)).toBe(true)
  })

  it('runs once per installation: a later start leaves everything alone', async () => {
    expect(sweep()).toBe(0)
    expect(seeded).toEqual([OLD_DRAFTS_SWEPT])
    const later = await question()
    expect(sweep()).toBe(0)
    expect(alive(later)).toBe(true)
  })

  it('keeps a record with the default title but text in it', async () => {
    const answered = await question({ answer: 'Розповісти про кеш' })
    const named = await question({ question: 'Що таке замикання?' })
    expect(sweep()).toBe(0)
    expect(alive(answered) && alive(named)).toBe(true)
  })

  it('keeps one edited after it was made, even emptied again', async () => {
    const edited = await question()
    v.db.orm
      .update(interviewQuestions)
      .set({ updatedAt: Date.now() + 5 })
      .where(eq(interviewQuestions.id, edited.id))
      .run()
    expect(sweep()).toBe(0)
    expect(alive(edited)).toBe(true)
  })

  it('keeps one with a tag, a link, a file or a mention elsewhere', async () => {
    const tagged = await question()
    v.tags.setFor('question', tagged.id, [v.tags.create({ name: 'react', color: null }).id])
    const linked = await question()
    const board = await v.api.boards.create({ title: 'Співбесіди' })
    v.links.create({ fromType: 'question', fromId: linked.id, toType: 'board', toId: board.id })
    const withFile = await question()
    const source = join(mkdtempSync(join(tmpdir(), 'vault-old-')), 'a.txt')
    writeFileSync(source, 'hello')
    await v.m.attachments.add(withFile, { kind: 'path', path: source })
    const mentioned = await question()
    await v.api.templates.create({
      title: 'Відповідь',
      body: `Див. [Нове питання](${vaultHref(mentioned)})`
    })
    expect(sweep()).toBe(0)
    for (const ref of [tagged, linked, withFile, mentioned]) expect(alive(ref)).toBe(true)
  })

  it('every type with old drafts: templates, components, boards and checklists without items', async () => {
    const template = await v.api.templates.create({ title: 'Новий шаблон' })
    const component = await v.api.components.create({ title: 'Новий компонент', code: '' })
    const board = await v.api.moodboards.create({ title: 'Нова добірка' })
    const list = await v.api.checklists.create({ title: 'Новий чек-лист', kind: 'template' })
    const imported = await v.api.checklists.importTemplate({
      title: 'Новий чек-лист',
      sections: [{ items: ['Пункт'] }]
    })
    const withCode = await v.api.components.create({ title: 'Новий компонент', code: '<b />' })
    expect(sweep()).toBe(4)
    expect(alive({ type: 'template', id: template.id })).toBe(false)
    expect(alive({ type: 'component', id: component.id })).toBe(false)
    expect(alive({ type: 'moodboard', id: board.id })).toBe(false)
    expect(alive({ type: 'checklist', id: list.id })).toBe(false)
    expect(alive({ type: 'checklist', id: imported.id })).toBe(true)
    expect(alive({ type: 'component', id: withCode.id })).toBe(true)
  })

  it('leaves the records of types without old drafts (a board titled like a draft)', async () => {
    const board = await v.api.boards.create({ title: 'Нова нотатка' })
    expect(sweep()).toBe(0)
    expect(alive({ type: 'board', id: board.id })).toBe(true)
  })
})
