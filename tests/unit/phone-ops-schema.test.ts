/**
 * What the phone sends, checked by the shared schemas before Vault applies anything (the phone is untrusted): every
 * operation type has its section, label and reload list; a typical one passes; fields the phone may not set never
 * get through; long strings, links that are not http(s) and impossible numbers are refused for every operation.
 */
import { describe, expect, it, vi } from 'vitest'
import {
  inboxItemSchema,
  INBOX_ITEM_FORMAT,
  PHONE_OP_LABEL,
  PHONE_OP_SECTION,
  phoneOpSchema,
  phoneOpTitle,
  type PhoneOpType
} from '@shared/domain/phone/ops'
import { isEditOp, PHONE_EDIT_OPS } from '@shared/domain/phone/ops-edit'
import { PHONE_TIME_MAX_MS, PHONE_TIME_MIN_MS } from '@shared/domain/phone/ops-time'
import { PHONE_PROTOCOL } from '@shared/domain/phone/protocol'
import { PHONE_SECTIONS } from '@shared/domain/phone/snapshot'
import { OP_SAMPLES, OP_TYPES, URL_FIELDS } from './support/phone-op-samples'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { CHANGED } = await import('@main/services/phone/inbox/apply')

const passes = (op: unknown): boolean => phoneOpSchema.safeParse(op).success
const sample = (t: PhoneOpType): Record<string, unknown> => ({ ...OP_SAMPLES[t] })
const fieldsOf = (t: PhoneOpType, kind: 'string' | 'number'): string[] =>
  Object.entries(OP_SAMPLES[t])
    .filter(([k, v]) => k !== 'type' && typeof v === kind)
    .map(([k]) => k)

/** Operations whose schema refuses unknown fields outright (the rest drop them). */
const STRICT = new Set<PhoneOpType>([
  ...PHONE_EDIT_OPS,
  'subscription.create',
  'withdrawal.create',
  'debt.entry',
  'card.move',
  'card.tick',
  'card.subtask'
])

describe('every operation type', () => {
  it('has a section, a label and what the windows reload — the same set as the schema', () => {
    const sorted = [...OP_TYPES].sort()
    expect(Object.keys(PHONE_OP_SECTION).sort()).toEqual(sorted)
    expect(Object.keys(PHONE_OP_LABEL).sort()).toEqual(sorted)
    expect(Object.keys(CHANGED).sort()).toEqual(sorted)
    for (const t of OP_TYPES) {
      expect(PHONE_SECTIONS, t).toContain(PHONE_OP_SECTION[t])
      expect(PHONE_OP_LABEL[t].length, t).toBeGreaterThan(0)
      expect(CHANGED[t].length, t).toBeGreaterThan(0)
      expect(isEditOp(t), t).toBe(t.endsWith('.update'))
    }
  })

  it.each(OP_TYPES)('%s: a typical one passes and keeps its type', (t) => {
    const parsed = phoneOpSchema.safeParse(OP_SAMPLES[t])
    expect(parsed.error?.issues ?? []).toEqual([])
    expect(parsed.data?.type).toBe(t)
    expect(typeof phoneOpTitle(OP_SAMPLES[t])).toBe('string')
  })

  it('an unknown type or no type at all is refused', () => {
    expect(passes({ type: 'idea.delete', id: 'x' })).toBe(false)
    expect(passes({ type: 'credential.create', title: 'x' })).toBe(false)
    expect(passes({ title: 'x' })).toBe(false)
    expect(passes(null)).toBe(false)
    expect(passes('idea.create')).toBe(false)
  })
})

describe('fields the phone may not set', () => {
  const extra = { tags: ['x'], deletedAt: 1, pinned: true, credential: 'c1', files: ['a.png'] }

  it.each(OP_TYPES)('%s: refused or dropped, never kept', (t) => {
    const parsed = phoneOpSchema.safeParse({ ...sample(t), ...extra })
    if (STRICT.has(t)) return expect(parsed.success).toBe(false)
    expect(parsed.success).toBe(true)
    for (const k of Object.keys(extra)) expect(Object.keys(parsed.data ?? {}), k).not.toContain(k)
  })

  it('an edit names its record and the version it saw', () => {
    for (const t of PHONE_EDIT_OPS) {
      const op = sample(t)
      delete op.id
      expect(passes(op), t).toBe(false)
      const without = sample(t)
      delete without[t === 'income.update' || t === 'expense.update' ? 'base' : 'baseUpdatedAt']
      expect(passes(without), t).toBe(false)
    }
  })

  it('a checklist item of an edit carries its id and text only', () => {
    const op = sample('checklist.update')
    expect(passes({ ...op, items: [{ id: 'i', text: 't', done: true }] })).toBe(false)
    expect(passes({ ...op, items: [{ text: 't' }] })).toBe(false)
  })
})

describe('strings, links and numbers', () => {
  const huge = 'x'.repeat(1_000_001)

  it.each(OP_TYPES)('%s: a string field a megabyte long is refused', (t) => {
    for (const f of fieldsOf(t, 'string'))
      expect(passes({ ...sample(t), [f]: huge }), f).toBe(false)
  })

  const notWeb = [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'file:///C:/Windows/win.ini',
    'data:text/html,<b>x</b>',
    'vault:idea/1',
    'ftp://example.com',
    '//example.com',
    'https://',
    'C:\\Users\\x'
  ]
  it.each(Object.keys(URL_FIELDS) as PhoneOpType[])('%s: links are http(s) only', (t) => {
    for (const f of URL_FIELDS[t] ?? []) {
      for (const bad of notWeb)
        expect(passes({ ...sample(t), [f]: bad }), `${f}=${bad}`).toBe(false)
      expect(passes({ ...sample(t), [f]: 'http://example.com/x' }), f).toBe(true)
    }
  })

  it('a bookmark needs a link; elsewhere an empty one means none', () => {
    expect(passes({ ...sample('bookmark.create'), url: '' })).toBe(false)
    expect(passes({ ...sample('bookmark.update'), url: '' })).toBe(false)
    expect(passes({ ...sample('claude.create'), url: '' })).toBe(true)
    expect(passes({ ...sample('client.create'), website: '  ' })).toBe(true)
  })

  it.each(OP_TYPES)('%s: NaN and infinities are refused in every number', (t) => {
    for (const f of fieldsOf(t, 'number'))
      for (const bad of [NaN, Infinity, -Infinity])
        expect(passes({ ...sample(t), [f]: bad }), `${f}=${bad}`).toBe(false)
  })

  const MONEY = ['amount', 'fee', 'rate', 'startBalance', 'charge']
  it.each(OP_TYPES)('%s: a negative sum or time is refused', (t) => {
    for (const f of fieldsOf(t, 'number').filter((f) => MONEY.includes(f) || /At$/.test(f)))
      expect(passes({ ...sample(t), [f]: -1 }), f).toBe(false)
  })

  it('a sum of 0 is no payment, a withdrawal or an entry of a debt', () => {
    for (const t of ['subscription.create', 'withdrawal.create', 'debt.entry'] as const)
      expect(passes({ ...sample(t), amount: 0 }), t).toBe(false)
    expect(passes({ ...sample('subscription.update'), amount: 0 })).toBe(false)
  })

  it('a withdrawal: the fee not over the sum, a rate between two currencies', () => {
    const w = sample('withdrawal.create')
    expect(passes({ ...w, fee: 101 })).toBe(false)
    expect(passes({ ...w, fee: 100 })).toBe(true)
    expect(passes({ ...w, rate: 0 })).toBe(false)
    expect(passes({ ...w, rate: 0, receivedCurrency: 'USD' })).toBe(true)
  })

  it('a debt entry from the phone: more borrowed or interest, never a reconciliation', () => {
    expect(passes({ ...sample('debt.entry'), kind: 'interest' })).toBe(true)
    for (const kind of ['repay', 'adjust', 'reconcile'])
      expect(passes({ ...sample('debt.entry'), kind }), kind).toBe(false)
  })

  it('months and occurrence keys are real ones', () => {
    for (const month of ['2026-13', '2026-00', '26-12', '2026-1', '2026-12-01'])
      expect(passes({ ...sample('subscription.pay'), month }), month).toBe(false)
    for (const key of ['2026-12', '2026-12-14'])
      expect(passes({ ...sample('regular-income.receive'), key }), key).toBe(true)
    for (const key of ['2026-13', '2026-12-32', 'last', ''])
      expect(passes({ ...sample('regular-income.receive'), key }), key).toBe(false)
  })
})

describe('ticks and timed stretches', () => {
  it('a tick names a run or the start it waits for — exactly one', () => {
    const { run, ...tick } = OP_SAMPLES['checklist.tick']
    expect(passes({ ...tick, startOp: 'op-1' })).toBe(true)
    expect(passes({ ...tick, run, startOp: 'op-1' })).toBe(false)
    expect(passes(tick)).toBe(false)
  })

  it.each(['project.time', 'checklist.time'] as const)('%s: from a minute to a day', (t) => {
    const at = OP_SAMPLES[t].endedAt
    const of = (ms: number): unknown => ({ ...OP_SAMPLES[t], startedAt: at - ms, endedAt: at })
    expect(passes(of(PHONE_TIME_MIN_MS))).toBe(true)
    expect(passes(of(PHONE_TIME_MIN_MS - 1))).toBe(false)
    expect(passes(of(PHONE_TIME_MAX_MS))).toBe(true)
    expect(passes(of(PHONE_TIME_MAX_MS + 1))).toBe(false)
    expect(passes(of(-PHONE_TIME_MIN_MS))).toBe(false)
  })

  it('a checklist start carries at most one tick per item of a long template', () => {
    const tick = { item: 'i', done: true, at: 1 }
    const start = sample('checklist.start')
    expect(passes({ ...start, ticks: Array(300).fill(tick) })).toBe(true)
    expect(passes({ ...start, ticks: Array(301).fill(tick) })).toBe(false)
  })
})

describe('the sealed item around an operation', () => {
  const item = {
    format: INBOX_ITEM_FORMAT,
    protocol: PHONE_PROTOCOL,
    id: 'AAAAAAAAAAAAAAAAAAAAAA',
    createdAt: 1,
    op: OP_SAMPLES['idea.create']
  }

  it('takes this protocol and this format only', () => {
    expect(inboxItemSchema.safeParse(item).success).toBe(true)
    expect(inboxItemSchema.safeParse({ ...item, protocol: PHONE_PROTOCOL + 1 }).success).toBe(false)
    expect(inboxItemSchema.safeParse({ ...item, format: 'vault-phone-snapshot' }).success).toBe(
      false
    )
    expect(inboxItemSchema.safeParse({ ...item, createdAt: -1 }).success).toBe(false)
    expect(inboxItemSchema.safeParse({ ...item, op: { type: 'idea.create' } }).success).toBe(false)
  })
})
