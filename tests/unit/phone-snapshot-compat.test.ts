/**
 * The phone app and Vaults of other versions: a snapshot of an older Vault (every optional field missing, at every
 * level) still reads and shows every section, totals and filters; a newer Vault's fields the app does not know are
 * dropped, never fatal; anything that is not a snapshot of this protocol is refused, never shown half.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  parseSnapshot,
  PHONE_SECTIONS,
  snapshotSchema,
  type PhoneSnapshot
} from '@shared/domain/phone/snapshot'
import { filterSection } from '../../src/mobile/model/filters'
import { withPendingMoney } from '../../src/mobile/model/pending-money'
import { withPhoneTicks } from '../../src/mobile/model/pending'
import { withPhoneMarks } from '../../src/mobile/model/regular-marks'
import { sectionView, sectionViews } from '../../src/mobile/model/sections'
import type { PhoneSources } from '@main/services/phone/sources'
import { inboxSetup, type InboxSetup } from './support/phone-inbox'
import { OP_SAMPLES, OP_TYPES } from './support/phone-op-samples'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const { buildSnapshot } = await import('@main/services/phone/snapshot-builder')

/** The parts of a zod 4 schema this walk reads. */
interface Node {
  _zod: {
    def: {
      type: string
      shape?: Record<string, Node>
      element?: Node
      innerType?: Node
      valueType?: Node
    }
  }
}

type Json = unknown

/**
 * `value` remade by its schema: 'older' — without every optional field at every level (what an older Vault sends;
 * the sections themselves stay, an absent one is one not chosen); 'newer' — every object with a field more.
 */
function remake(node: Node, value: Json, mode: 'older' | 'newer', keepOptional = false): Json {
  const def = node._zod.def
  if (value === null || value === undefined) return value
  switch (def.type) {
    case 'object': {
      const out: Record<string, Json> = {}
      for (const [k, v] of Object.entries(value as Record<string, Json>)) {
        const field = def.shape?.[k]
        if (!field) continue
        if (field._zod.def.type === 'optional' && mode === 'older' && !keepOptional) continue
        out[k] = remake(field, v, mode, k === 'sections')
      }
      if (mode === 'newer') out.fromNewerVault = { any: ['thing'] }
      return out
    }
    case 'array':
      return (value as Json[]).map((v) => remake(def.element!, v, mode))
    case 'record':
      return Object.fromEntries(
        Object.entries(value as Record<string, Json>).map(([k, v]) => [
          k,
          remake(def.valueType!, v, mode)
        ])
      )
    case 'optional':
    case 'nullable':
    case 'default':
      return remake(def.innerType!, value, mode)
    default:
      return value
  }
}

const SCHEMA = snapshotSchema as unknown as Node

let s: InboxSetup
/** Vault's own snapshot of a database with a record in every section. */
let FULL: PhoneSnapshot
beforeAll(async () => {
  s = await inboxSetup()
  // A record in every section, made as the phone makes them.
  for (const t of OP_TYPES)
    if (
      !t.endsWith('.update') &&
      !['id', 'templateId', 'run', 'debtId', 'planId'].some((k) => k in OP_SAMPLES[t])
    )
      await s.send(OP_SAMPLES[t])
  expect((await s.take()).rejected).toBe(0)
  FULL = await buildSnapshot(
    { ...s.api, pins: { refs: async () => [] } } as unknown as PhoneSources,
    PHONE_SECTIONS,
    s.clock.now,
    't',
    { key: s.key, sections: [...PHONE_SECTIONS], platforms: [] }
  )
})
afterAll(() => s.close())

const NO_OUTBOX = { entries: [], recent: [] }

/** What the app does with a snapshot before the screens: the overlays, every section, its filters. */
function shown(snapshot: PhoneSnapshot): number {
  const over = withPhoneMarks(
    withPhoneTicks(withPendingMoney(snapshot, NO_OUTBOX), NO_OUTBOX),
    NO_OUTBOX
  )
  let entries = 0
  for (const id of PHONE_SECTIONS) {
    const view = sectionView(id, over.sections)
    if (!view) continue
    filterSection(id, view, over.sections, { search: '', values: {} })
    entries += view.groups.reduce((n, g) => n + g.entries.length, 0)
  }
  return entries
}

describe('snapshots of other Vaults', () => {
  it('the samples hold every section, and the full one passes as it is', () => {
    expect(Object.keys(FULL.sections).sort()).toEqual([...PHONE_SECTIONS].sort())
    expect(parseSnapshot(JSON.stringify(FULL))).not.toBeNull()
    expect(shown(FULL)).toBeGreaterThan(0)
  })

  it('an older Vault: without any optional field it still reads and shows every section', () => {
    const old = remake(SCHEMA, FULL, 'older')
    const json = JSON.stringify(old)
    // The walk did take something away: tag colours, the inbox, the computer's timer and fields inside records.
    expect(json.length).toBeLessThan(JSON.stringify(FULL).length)
    expect(json).not.toContain('tagColors')
    const parsed = parseSnapshot(json)
    expect(parsed).not.toBeNull()
    expect(sectionViews(parsed!).map((v) => v.id)).toEqual(sectionViews(FULL).map((v) => v.id))
    expect(shown(parsed!)).toBeGreaterThan(0)
  })

  it('a newer Vault: fields this app does not know are dropped at every level', () => {
    const parsed = parseSnapshot(JSON.stringify(remake(SCHEMA, FULL, 'newer')))
    expect(parsed).not.toBeNull()
    expect(JSON.stringify(parsed)).not.toContain('fromNewerVault')
    expect(parsed).toEqual(parseSnapshot(JSON.stringify(FULL)))
  })

  it('another format, another protocol, a broken field or no JSON at all is refused whole', () => {
    expect(parseSnapshot(JSON.stringify({ ...FULL, format: 'vault-phone-inbox-item' }))).toBeNull()
    expect(parseSnapshot(JSON.stringify({ ...FULL, protocol: 2 }))).toBeNull()
    expect(parseSnapshot(JSON.stringify({ ...FULL, createdAt: 'вчора' }))).toBeNull()
    const broken = { ...FULL, sections: { ...FULL.sections, ideas: [{ id: 1 }] } }
    expect(parseSnapshot(JSON.stringify(broken))).toBeNull()
    expect(parseSnapshot('{"format":')).toBeNull()
    expect(parseSnapshot('null')).toBeNull()
  })
})
