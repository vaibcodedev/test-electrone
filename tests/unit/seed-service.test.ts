/** «Тестовий режим» → «Набір даних»: only in the sandbox, each set once, quiet (no network, no reminders), Ukrainian. */
import { afterAll, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Api } from '@shared/api'
import type { SeedSet } from '@shared/domain/sandbox'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { SeedService, seedKey } = await import('@main/services/seed-service')
const { mockPng } = await import('@main/services/seed')
const { MAX } = await import('@shared/domain/limits')
const { PALETTE } = await import('@shared/colors')
const { UserError } = await import('@main/core/util')

const work = mkdtempSync(join(tmpdir(), 'vault-seed-'))
afterAll(() => rmSync(work, { recursive: true, force: true }))

type Call = { path: string; arg: unknown }

/** A recording API: creating calls return an id; the reads the sets make return what they look for. */
function fakeApi(failOn?: string): { api: Api; calls: Call[] } {
  const calls: Call[] = []
  let n = 0
  const reads: Record<string, unknown> = {
    'boards.details': { columns: [{ id: 'col-1' }, { id: 'col-2', isDone: true }] },
    'checklists.list': [{ id: 'tpl-1' }],
    'checklists.get': { items: [{ id: 'item-1' }, { id: 'item-2' }] },
    'platforms.list': [{ id: 'up-1', kind: 'upwork' }],
    'jobs.boards': [{ id: 'jb-1', name: 'Djinni' }],
    'finance.regularIncomeMonth': [],
    'tags.list': [],
    'finance.livingLimits': [],
    'ideas.get': { title: 'Ідея' },
    'pins.state': { pin: false, favorite: false }
  }
  const api = new Proxy(
    {},
    {
      get: (_t, ns: string) =>
        new Proxy(
          {},
          {
            get: (_t2, method: string) => async (arg: unknown) => {
              const path = `${ns}.${method}`
              if (path === failOn) throw new Error('boom')
              calls.push({ path, arg })
              return path in reads
                ? reads[path]
                : { id: `${ns}-${++n}`, startBalance: 100, appliedAt: 1 }
            }
          }
        )
    }
  ) as Api
  return { api, calls }
}

interface Harness {
  svc: InstanceType<typeof SeedService>
  calls: Call[]
  seeded: Set<string>
  changed: unknown[]
  muted: { on: number; calls: number }
  backdated: string[]
}

function make(failOn?: string): Harness {
  const seeded = new Set<string>()
  const ledger = {
    isSeeded: (k: string) => seeded.has(k),
    markSeeded: (k: string) => void seeded.add(k)
  }
  const changed: unknown[] = []
  const muted = { on: 0, calls: 0 }
  const backdated: string[] = []
  const { api, calls } = fakeApi(failOn)
  const svc = new SeedService({
    api: () => api,
    ledger,
    bus: { dataChanged: (t) => void changed.push(t) },
    context: {
      palette: PALETTE,
      max: MAX,
      png: mockPng,
      workDir: work,
      backdate: (target) => void backdated.push(target)
    },
    muteLinkMeta: () => {
      muted.on++
      muted.calls++
      return () => void muted.on--
    }
  })
  return { svc, calls, seeded, changed, muted, backdated }
}

const textsOf = (calls: Call[]): string[] =>
  calls.flatMap((c) => {
    const a = (c.arg ?? {}) as Record<string, unknown>
    const input = (a.input ?? a) as Record<string, unknown>
    return ['title', 'name', 'body', 'content', 'translation', 'question', 'answer', 'description']
      .map((k) => input[k])
      .filter((v): v is string => typeof v === 'string')
  })

describe('SeedService', () => {
  it('в основному профілі — відмова, нічого не створено', async () => {
    const { svc, calls, seeded } = make()
    for (const set of ['demo', 'states', 'many'] as SeedSet[])
      await expect(svc.fill('main', set)).rejects.toThrow('лише в тестовому режимі')
    expect(calls).toEqual([])
    expect(seeded.size).toBe(0)
  })

  it('«Звичайна»: записи в різних розділах, позначка, одне оновлення вікон, мережа вимкнена на час заповнення', async () => {
    const { svc, calls, seeded, changed, muted } = make()
    const { created } = await svc.fill('sandbox', 'demo')
    expect(created).toBeGreaterThan(20)
    const namespaces = new Set(calls.map((c) => c.path.split('.')[0]))
    for (const ns of ['ideas', 'cards', 'snippets', 'clients', 'proposals', 'jobs', 'designs'])
      expect(namespaces).toContain(ns)
    expect(seeded.has(seedKey('demo'))).toBe(true)
    expect(seedKey('demo')).toBe('demo')
    expect(changed).toEqual(['all'])
    expect(muted).toEqual({ on: 0, calls: 1 })
    // The picture is made in code: bytes, not a path from anywhere.
    expect(calls.find((c) => c.path === 'designs.importImage')?.arg).toMatchObject({
      source: { kind: 'bytes', mime: 'image/png' }
    })
    expect(svc.current()).toBeNull()
  })

  it('удруге той самий набір — відмова з підказкою; «Порожня» не заповнюється', async () => {
    const { svc } = make()
    await svc.fill('sandbox', 'demo')
    await expect(svc.fill('sandbox', 'demo')).rejects.toThrow(/уже додано/)
    await expect(svc.fill('sandbox', 'empty')).rejects.toBeInstanceOf(UserError)
  })

  it('поки набір пишеться — другий не починається, прогрес видно', async () => {
    const { svc } = make()
    const first = svc.fill('sandbox', 'demo')
    expect(svc.current()).toMatchObject({ set: 'demo', done: 0 })
    await expect(svc.fill('sandbox', 'states')).rejects.toThrow(/уже заповнюється/)
    await first
  })

  it('«Багато» лягає на «Звичайну»: сотні в основних списках, 40+ у вкладених, обидві позначки', async () => {
    const { svc, calls, seeded, backdated } = make()
    const { created } = await svc.fill('sandbox', 'many')
    const count = (path: string): number => calls.filter((c) => c.path === path).length
    expect(count('ideas.create')).toBeGreaterThan(100)
    expect(count('notes.create')).toBeGreaterThan(100)
    expect(count('english.create')).toBeGreaterThan(100)
    expect(count('jobs.create')).toBeGreaterThan(100)
    expect(count('cards.create')).toBeGreaterThanOrEqual(80)
    expect(count('payments.create')).toBeGreaterThanOrEqual(40)
    expect(count('clients.create')).toBeGreaterThanOrEqual(40)
    expect(created).toBeGreaterThan(2000)
    expect(seeded).toEqual(new Set([seedKey('demo'), seedKey('many')]))
    // History for the charts: ideas and notes over weeks, done cards and checks.
    expect(new Set(backdated)).toEqual(
      new Set([
        'ideaCreated',
        'noteCreated',
        'cardCompleted',
        'checkDone',
        'wordReviewed',
        'wordDue',
        'applicationApplied'
      ])
    )
    // Quiet: a generated event never asks for a reminder (only the one of «Звичайна»).
    const reminders = calls.filter(
      (c) =>
        c.path === 'events.create' && (c.arg as { remindMinutes?: unknown }).remindMinutes !== null
    )
    expect(reminders.length).toBeLessThanOrEqual(1)
  }, 30_000)

  it('«Усі стани»: майже порожні, гранично довгі й кожен статус', async () => {
    const { svc, calls } = make()
    await svc.fill('sandbox', 'states')
    const titles = calls
      .filter((c) => c.path === 'ideas.create')
      .map((c) => (c.arg as { title: string }).title)
    expect(titles).toContain('Ідея без опису')
    expect(titles.some((t) => t.length >= MAX.title - 5)).toBe(true)
    const statuses = new Set(
      calls
        .filter((c) => c.path === 'ideas.create')
        .map((c) => (c.arg as { status?: string }).status)
    )
    for (const s of ['inbox', 'thinking', 'planned', 'in_progress', 'done', 'dropped'])
      expect(statuses).toContain(s)
    expect(calls.some((c) => c.path === 'ideas.remove')).toBe(true) // the trash
  }, 30_000)

  it('збій розділу: решта пишеться, позначка все одно, зрозуміла помилка', async () => {
    const { svc, calls, seeded, changed } = make('clients.create')
    const err = await svc.fill('sandbox', 'demo').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(UserError)
    expect((err as Error).message).toMatch(/додано не повністю/)
    expect(calls.some((c) => c.path === 'debts.create')).toBe(true)
    expect(seeded.has(seedKey('demo'))).toBe(true)
    expect(changed).toEqual(['all'])
  })

  it('тексти українською: без ы, э, ъ, ё', async () => {
    const { svc, calls } = make()
    await svc.fill('sandbox', 'states')
    const texts = textsOf(calls)
    expect(texts.length).toBeGreaterThan(50)
    for (const t of texts) expect(t).not.toMatch(/[ыэъёЫЭЪЁ]/)
  }, 30_000)
})
