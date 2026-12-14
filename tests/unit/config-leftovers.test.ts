/** config.json written by a newer Vault: unknown keys kept at every level, bad or null sections reset alone. */
import { describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { leftovers, parseConfig, withLeftovers } from '@main/core/config-parse'
import { DEFAULT_AI_SETTINGS } from '@shared/domain/ai'
import { ConfigStore, DEFAULT_SETTINGS } from '@main/core/config-store'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const file = (): string => join(mkdtempSync(join(tmpdir(), 'vault-cfg-')), 'config.json')
const read = (path: string): Record<string, Record<string, unknown>> =>
  JSON.parse(readFileSync(path, 'utf8'))

describe('leftovers / withLeftovers', () => {
  it('finds unknown keys at every depth and nothing for equal shapes', () => {
    expect(leftovers({ a: 1 }, { a: 1 })).toBeNull()
    const left = leftovers({ a: 1, x: 2, in: { b: 1, y: 3 } }, { a: 1, in: { b: 1 } })
    expect(left).toEqual({ extra: { x: 2 }, nested: { in: { extra: { y: 3 }, nested: {} } } })
  })

  it('is null for non-objects and arrays', () => {
    expect(leftovers(null, {})).toBeNull()
    expect(leftovers([1], [1])).toBeNull()
    expect(leftovers({ a: 1 }, 5)).toBeNull()
  })

  it('never carries __proto__ from the file', () => {
    const raw = JSON.parse('{"a":1,"__proto__":{"polluted":true}}') as unknown
    const left = leftovers(raw, { a: 1 })
    expect(left).toBeNull()
  })

  it('writes this version’s fields over the kept ones, never the stale copy', () => {
    const left = leftovers({ a: 1, x: 2 }, { a: 1 })
    expect(withLeftovers({ a: 5 }, left)).toEqual({ x: 2, a: 5 })
  })

  it('a section that is gone takes its leftovers with it', () => {
    const left = leftovers({ cloud: { id: 1, extra: 1 } }, { cloud: { id: 1 } })
    expect(withLeftovers({ cloud: null }, left)).toEqual({ cloud: null })
    expect(left?.nested).toEqual({})
  })
})

describe('parseConfig', () => {
  it('a null or wrong-typed section is its default, the rest is read', () => {
    const c = parseConfig({
      settings: null,
      phone: null,
      ai: 'broken',
      whatsNew: null,
      extensionSeen: 5,
      lastJobNudge: '2026-12-01'
    } as never)
    expect(c.settings).toEqual(DEFAULT_SETTINGS)
    expect(c.ai).toEqual(DEFAULT_AI_SETTINGS)
    expect(c.whatsNew).toBeDefined()
    expect(c.extensionSeen).toBeNull()
    expect(c.lastJobNudge).toBe('2026-12-01')
    expect(c.phone.cloud).toBeNull()
  })

  it('a known field with a bad value resets to its default, the sibling stays', () => {
    const c = parseConfig({ settings: { backupKeep: 7, capturePort: 'x' } } as never)
    expect(c.settings.backupKeep).toBe(7)
    expect(c.settings.capturePort).toBe(DEFAULT_SETTINGS.capturePort)
  })
})

describe('extensionSeen.instances keeps what a newer popup reported', () => {
  const report = { version: '1.0.0', reloadedFor: '1.0.0', target: '1.0.0', legacyPings: 0, at: 5 }

  it('unknown fields of the section and of each instance survive a write', () => {
    const path = file()
    const id = 'abcdefgh12'
    writeFileSync(
      path,
      JSON.stringify({
        extensionSeen: {
          ...report,
          newTop: 1,
          instances: { [id]: { ...report, newInner: 'x' } }
        }
      })
    )
    const store = new ConfigStore(path)
    store.setSection('extensionSeen', {
      ...report,
      at: 9,
      instances: { [id]: { ...report, at: 9 } }
    })
    store.flush()
    const seen = read(path).extensionSeen as Record<string, unknown>
    expect(seen.at).toBe(9)
    expect(seen.newTop).toBe(1)
    expect((seen.instances as Record<string, Record<string, unknown>>)[id]).toMatchObject({
      at: 9,
      newInner: 'x'
    })
  })

  it('a section reset to null drops its leftovers', () => {
    const path = file()
    writeFileSync(path, JSON.stringify({ extensionSeen: { ...report, newTop: 1 } }))
    const store = new ConfigStore(path)
    store.setSection('extensionSeen', null)
    store.flush()
    expect(read(path).extensionSeen).toBeNull()
  })
})
