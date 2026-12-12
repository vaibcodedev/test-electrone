/**
 * «Що нового» after an update: when the dialog opens (never after a fresh install, once per update, everything since
 * the version seen last), the steps the update brings and their states — set by Vault itself — and the plate's count.
 */
import { describe, expect, it } from 'vitest'
import type { PhoneCloudStatus } from '@shared/domain/phone/cloud'
import type { PhoneStatus } from '@shared/domain/phone/status'
import {
  compareVersions,
  notesSince,
  RELEASE_NOTES,
  type ReleaseNotes
} from '@shared/domain/whats-new'
import { NO_WHATS_NEW, type ExtensionSeen, type WhatsNewConfig } from '@main/core/config-sections'
import {
  LEGACY_SEEN,
  parsePretend,
  WAITING_COUNTS_MS,
  WhatsNewService,
  type WhatsNewStore
} from '@main/services/whats-new'
import { extensionAction, phoneAction } from '@main/services/whats-new/actions'
import { nextExtensionSeen, seenChanged } from '@main/services/extension-seen'

const DAY = 24 * 3600_000

function cloud(over: Partial<PhoneCloudStatus> = {}): PhoneCloudStatus {
  return {
    state: 'ready',
    token: true,
    updateAvailable: false,
    step: null,
    bundled: true,
    auto: { state: 'idle', reason: null },
    ...over
  }
}

interface World {
  fresh: boolean
  whatsNew: WhatsNewConfig
  seen: ExtensionSeen | null
  clients: unknown[]
  cloud: PhoneCloudStatus
  ext: { shipped: string | null; target: string | null }
  now: number
  emitted: number
}

function world(over: Partial<World> = {}): World {
  return {
    fresh: false,
    whatsNew: { ...NO_WHATS_NEW },
    seen: null,
    clients: [],
    cloud: cloud({ state: 'none' }),
    ext: { shipped: '0.3.4', target: '0.3.4' },
    now: 1_000 * DAY,
    emitted: 0,
    ...over
  }
}

function service(
  w: World,
  version: string,
  opts: { quiet?: boolean; pretend?: string } = {}
): WhatsNewService {
  const store = {
    get fresh() {
      return w.fresh
    },
    section: (key: string) => (key === 'whatsNew' ? { ...w.whatsNew } : w.seen),
    setSection: (_key: string, value: WhatsNewConfig) => void (w.whatsNew = value),
    get captureClients() {
      return w.clients
    }
  } as unknown as WhatsNewStore
  return new WhatsNewService({
    store,
    version,
    quiet: opts.quiet ?? false,
    pretend: parsePretend(opts.pretend),
    phone: () => ({ cloud: w.cloud }) as PhoneStatus,
    extension: () => w.ext,
    emit: () => void w.emitted++,
    now: () => w.now
  })
}

describe('versions and notes', () => {
  it('orders SemVer with pre-releases', () => {
    expect(compareVersions('0.1.0-beta.10', '0.1.0-beta.9')).toBe(1)
    expect(compareVersions('0.1.0', '0.1.0-beta.99')).toBe(1)
    expect(compareVersions('0.1.1-beta.1', '0.1.0')).toBe(1)
    expect(compareVersions('0.1.0-beta.94', '0.1.0-beta.94')).toBe(0)
    expect(compareVersions('v0.2.0', '0.1.9')).toBe(1)
    expect(compareVersions('nonsense', '0.0.1')).toBe(-1)
  })

  it('the notes file: newest first, real versions and dates, short items', () => {
    expect(RELEASE_NOTES.length).toBeGreaterThan(0)
    for (const [i, r] of RELEASE_NOTES.entries()) {
      expect(compareVersions(r.version, '0.0.0')).toBe(1)
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(r.items.length).toBeGreaterThan(0)
      for (const item of r.items) {
        expect(item.title.length).toBeLessThanOrEqual(60)
        expect(item.text.length).toBeLessThanOrEqual(400)
      }
      const next = RELEASE_NOTES[i + 1]
      if (next) expect(compareVersions(r.version, next.version)).toBe(1)
    }
  })

  it('lists every release since the version seen last; reopened without one — the latest', () => {
    const notes: ReleaseNotes[] = ['0.1.3', '0.1.2', '0.1.1'].map((version) => ({
      version,
      date: '2026-12-11',
      items: [{ title: version, text: '' }]
    }))
    expect(notesSince('0.1.1', notes).map((n) => n.version)).toEqual(['0.1.3', '0.1.2'])
    expect(notesSince('0.1.3', notes)).toEqual([])
    expect(notesSince(null, notes).map((n) => n.version)).toEqual(['0.1.3'])
  })
})

describe('when «Що нового» opens', () => {
  it('never after a fresh install, nor in automated runs and «Тестовий режим»', () => {
    const w = world({ fresh: true })
    const s = service(w, '0.1.0-beta.95')
    s.start()
    expect(s.state()).toMatchObject({ open: false, actions: [], pending: 0 })
    expect(w.whatsNew.seen).toBe('0.1.0-beta.95')
    const q = world({ whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.94' } })
    const quiet = service(q, '0.1.0-beta.95', { quiet: true })
    quiet.start()
    expect(quiet.state().open).toBe(false)
  })

  it('once after an update, with every release since the version seen last', () => {
    const w = world({ whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' } })
    const s = service(w, '0.1.0-beta.95')
    s.start()
    expect(s.state()).toMatchObject({ open: true, from: '0.1.0-beta.93' })
    // A restart before closing: still open, nothing counted twice.
    service(w, '0.1.0-beta.95').start()
    expect(w.whatsNew.updatedTo).toBe('0.1.0-beta.95')
    s.dismiss()
    expect(s.state()).toMatchObject({ open: false, from: '0.1.0-beta.93' })
    expect(w.emitted).toBe(1)
    // Another start of the same version: closed for good.
    service(w, '0.1.0-beta.95').start()
    expect(service(w, '0.1.0-beta.95').state().open).toBe(false)
  })

  it('two updates before the dialog was closed: the list starts at the version seen last', () => {
    const w = world({ whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' } })
    service(w, '0.1.0-beta.94').start()
    const s = service(w, '0.1.0-beta.95')
    s.start()
    expect(s.state()).toMatchObject({ open: true, from: '0.1.0-beta.93' })
  })

  it('a config from before «Що нового»: everything since the last release without it', () => {
    const w = world()
    const s = service(w, '0.1.0-beta.94')
    s.start()
    expect(s.state()).toMatchObject({ open: true, from: LEGACY_SEEN })
    expect(notesSince(LEGACY_SEEN).length).toBeGreaterThan(0)
  })

  it('an older build on a newer config: nothing opens', () => {
    const w = world({ whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.96' } })
    const s = service(w, '0.1.0-beta.95')
    s.start()
    expect(s.state().open).toBe(false)
    expect(w.whatsNew.seen).toBe('0.1.0-beta.95')
  })

  it('a pretended update (screenshots): opens every start, with the given steps', () => {
    const w = world({ fresh: true })
    const steps = JSON.stringify({
      from: '0.1.0-beta.91',
      actions: [{ id: 'extension', state: 'waiting', title: 'x', text: 'y' }]
    })
    const s = service(w, '0.1.0-beta.94', { quiet: true, pretend: steps })
    s.start()
    expect(s.state()).toMatchObject({ open: true, from: '0.1.0-beta.91', pending: 1 })
    expect(parsePretend('{broken')).toBeNull()
  })
})

describe('the steps after an update', () => {
  it('only for features in use: no storage, no extension — no steps', () => {
    const w = world({ whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' } })
    const s = service(w, '0.1.0-beta.94')
    s.start()
    expect(s.state()).toMatchObject({ actions: [], pending: 0 })
  })

  it('the storage: Vault updates it itself; ticked once it is done', () => {
    const w = world({
      whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' },
      cloud: cloud({ updateAvailable: true })
    })
    const s = service(w, '0.1.0-beta.94')
    s.start()
    expect(s.state().actions).toMatchObject([{ id: 'phone', state: 'working' }])
    // Working by itself is not the person's step: the plate counts nothing.
    expect(s.state().pending).toBe(0)
    w.cloud = cloud({ updateAvailable: false, auto: { state: 'done', reason: null } })
    expect(s.state().actions).toMatchObject([{ id: 'phone', state: 'done' }])
  })

  it('the storage: what only the person can do gets a button to the exact place', () => {
    for (const reason of ['token', 'permission', 'missing', 'newer', 'other'] as const) {
      const a = phoneAction(cloud({ updateAvailable: true, auto: { state: 'failed', reason } }))
      expect(a).toMatchObject({ state: 'action', button: { route: '/settings#phone' } })
    }
    expect(
      phoneAction(cloud({ updateAvailable: true, auto: { state: 'retry', reason: null } }))?.state
    ).toBe('working')
    // Deleted meanwhile: the step goes away.
    expect(phoneAction(cloud({ state: 'none' }))).toBeNull()
  })

  it('the extension: waits for the popup to be opened, done once it reports the new version', () => {
    const w = world({
      whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' },
      clients: [{ origin: 'chrome-extension://x', approvedAt: 1 }]
    })
    const s = service(w, '0.1.0-beta.94')
    s.start()
    expect(s.state()).toMatchObject({
      actions: [{ id: 'extension', state: 'waiting' }],
      pending: 1
    })
    w.seen = { version: '0.3.4', reloadedFor: '0.3.4', target: '0.3.4', legacyPings: 0, at: w.now }
    expect(s.state()).toMatchObject({ actions: [{ id: 'extension', state: 'done' }], pending: 0 })
    // Forgotten in a browser nobody opens: after two weeks the plate stops counting it.
    w.seen = null
    w.now += WAITING_COUNTS_MS + DAY
    expect(s.state().pending).toBe(0)
  })

  it('the extension Chrome loads from another folder: a step for the person', () => {
    const newer = { reloadedFor: '0.3.4', target: '0.3.4', legacyPings: 0, at: 0 }
    expect(extensionAction('0.3.4', { ...newer, version: '0.3.3' })).toMatchObject({
      state: 'action',
      button: { route: '/settings#extension' }
    })
    // Too old to report itself: pinged again after the reload that should have updated it.
    const old = { version: null, reloadedFor: null, target: '0.3.4', at: 0 }
    expect(extensionAction('0.3.4', { ...old, legacyPings: 1 })?.state).toBe('waiting')
    expect(extensionAction('0.3.4', { ...old, legacyPings: 2 })?.state).toBe('action')
  })

  it('the extension is not a step when nobody uses it or it is already new', () => {
    const none = world({ whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' } })
    service(none, '0.1.0-beta.94').start()
    expect(none.whatsNew.extension).toBe(false)
    const current = world({
      whatsNew: { ...NO_WHATS_NEW, seen: '0.1.0-beta.93' },
      seen: {
        version: '0.3.4',
        reloadedFor: null,
        target: '0.3.4',
        legacyPings: 0,
        at: 1_000 * DAY
      }
    })
    service(current, '0.1.0-beta.94').start()
    expect(current.whatsNew.extension).toBe(false)
  })
})

describe('what the extension says about itself', () => {
  const at = 5_000
  it('counts an old popup’s pings for the folder version, resets on a reported version', () => {
    const one = nextExtensionSeen(null, {}, '0.3.4', true, at)
    expect(one).toMatchObject({ version: null, legacyPings: 1 })
    const two = nextExtensionSeen(one, {}, '0.3.4', true, at + 1)
    expect(two?.legacyPings).toBe(2)
    // A new folder version starts the count again.
    expect(nextExtensionSeen(two, {}, '0.3.5', true, at + 2)?.legacyPings).toBe(1)
    const reported = nextExtensionSeen(two, { 'x-vault-extension': '0.3.4' }, '0.3.4', true, at)
    expect(reported).toMatchObject({ version: '0.3.4', legacyPings: 0 })
    // The same report again within the hour: nothing to write.
    expect(
      nextExtensionSeen(reported, { 'x-vault-extension': '0.3.4' }, '0.3.4', true, at + 60_000)
    ).toBeNull()
  })

  it('two copies (Chrome and Edge) keep their own reports: the step never takes turns', () => {
    const chrome = { 'x-vault-extension-instance': 'chrome-copy-1' }
    const edge = { 'x-vault-extension-instance': 'edge-copy-22' }
    let seen = nextExtensionSeen(
      null,
      { ...chrome, 'x-vault-extension': '0.3.5' },
      '0.3.5',
      true,
      at
    )
    expect(extensionAction('0.3.5', seen)?.state).toBe('done')
    const old = { ...edge, 'x-vault-extension': '0.3.4' }
    const withEdge = nextExtensionSeen(seen, old, '0.3.5', true, at + 1)
    expect(seenChanged(seen, withEdge!)).toBe(true)
    seen = withEdge
    expect(extensionAction('0.3.5', seen)?.state).toBe('waiting')
    // Chrome again: its report is the same — nothing to write, and the step stays where Edge left it.
    expect(
      nextExtensionSeen(seen, { ...chrome, 'x-vault-extension': '0.3.5' }, '0.3.5', true, at + 2)
    ).toBeNull()
    // Edge reloaded for 0.3.5 and is still older: loaded from another folder — the step asks.
    seen = nextExtensionSeen(
      seen,
      { ...old, 'x-vault-extension-reloaded': '0.3.5' },
      '0.3.5',
      true,
      at + 3
    )
    expect(extensionAction('0.3.5', seen)).toMatchObject({ state: 'action' })
    seen = nextExtensionSeen(seen, { ...edge, 'x-vault-extension': '0.3.5' }, '0.3.5', true, at + 4)
    expect(extensionAction('0.3.5', seen)).toMatchObject({
      state: 'done',
      text: 'Оновлено до версії 0.3.5.'
    })
    expect(Object.keys(seen?.instances ?? {}).sort()).toEqual(['chrome-copy-1', 'edge-copy-22'])
  })
})
