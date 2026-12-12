/** The phone app without a browser: pairing, the cached copy, refresh, disconnect; the model of the screens. */
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PhoneWriter, type PhoneFetch } from '@shared/domain/phone/client'
import type { OutboxEntry } from '@shared/domain/phone/outbox-types'
import { LostEntries } from '../../src/mobile/components/lost-entries'
import { opText } from '../../src/mobile/model/outbox-text'
import { newDataKey, sealSnapshot, sha256 } from '@shared/domain/phone/crypto'
import { randomToken } from '@shared/domain/phone/encoding'
import { encodePairingCode } from '@shared/domain/phone/pairing'
import { SNAPSHOT_FORMAT, type PhoneSnapshot } from '@shared/domain/phone/snapshot'
import {
  BAD_PAIRING,
  DISCONNECTED,
  NOT_ACCEPTED,
  OFFLINE,
  OTHER_ADDRESS,
  PhoneController,
  STALE,
  type ReadyState
} from '../../src/mobile/lib/controller'
import { MemoryPhoneStorage as MemoryStorage } from '../../src/mobile/lib/memory-storage'
import { monthName, tileSum } from '../../src/mobile/model/helpers'
import { linkedRecord, navGroups, sectionIcon } from '../../src/mobile/model/nav'
import { searchRows, sectionViews, tagColors } from '../../src/mobile/model/sections'
import { fakeCloud, ORIGIN, type FakeCloud } from './support/phone'

const snapshot = (createdAt: number, title: string): PhoneSnapshot => ({
  format: SNAPSHOT_FORMAT,
  protocol: 1,
  createdAt,
  appVersion: 't',
  sections: {
    notes: [{ id: 'n', updatedAt: 1, tags: ['робота'], title, body: 'Тіло нотатки', folder: '' }]
  }
})

interface Setup {
  cloud: FakeCloud
  storage: MemoryStorage
  app: PhoneController
  code: string
  publish: (createdAt: number, title: string) => Promise<void>
  writer: PhoneWriter
  offline: { on: boolean }
  fetch: PhoneFetch
  /** The Worker's clock (when it commits a snapshot). */
  workerClock: { now: number }
}

async function setup(): Promise<Setup> {
  const workerClock = { now: Date.now() }
  const cloud = fakeCloud(() => workerClock.now)
  const writer = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, 'AAAAAAAAAAAAAAAAAAAAAA')
  const key = newDataKey()
  const read = randomToken()
  await writer.claim(false)
  await writer.setReader(await sha256(read))
  const offline = { on: false }
  const fetch: PhoneFetch = (url, init) => {
    if (offline.on) throw new TypeError('offline')
    return cloud.fetch(url, init)
  }
  const storage = new MemoryStorage()
  return {
    cloud,
    storage,
    writer,
    offline,
    fetch,
    workerClock,
    app: new PhoneController(storage, fetch, ORIGIN),
    code: encodePairingCode({ v: 1, url: ORIGIN, read, key, caps: ['read'] }),
    publish: async (createdAt, title) =>
      writer.publish(await sealSnapshot(JSON.stringify(snapshot(createdAt, title)), key))
  }
}

const ready = (app: PhoneController): ReadyState => {
  const s = app.getState()
  if (s.status !== 'ready') throw new Error(`state ${s.status}`)
  return s
}

const title = (app: PhoneController): string | undefined =>
  ready(app).snapshot?.sections.notes?.[0].title

describe('phone app: pairing and refresh', () => {
  it('pairs, keeps a non-extractable key and the encrypted copy, opens it offline', async () => {
    const s = await setup()
    await s.publish(10, 'Перша')
    expect(await s.app.pair(s.code)).toBeNull()
    await s.app.refresh()
    expect(title(s.app)).toBe('Перша')
    expect(s.storage.paired?.key.extractable).toBe(false)
    expect(s.storage.paired?.key.usages).toEqual(['decrypt'])
    expect(JSON.stringify(s.storage.cached)).not.toContain('Перша')

    s.offline.on = true
    const again = new PhoneController(s.storage, s.fetch, ORIGIN)
    await again.start()
    expect(title(again)).toBe('Перша')
    expect(ready(again).error).toBe(OFFLINE)
  })

  it('nothing published yet — paired with no data', async () => {
    const s = await setup()
    expect(await s.app.pair(s.code)).toBeNull()
    await s.app.refresh()
    expect(ready(s.app)).toMatchObject({ snapshot: null, error: null, syncing: false })
  })

  it('refuses a wrong code, a foreign address and a code the storage does not accept', async () => {
    const s = await setup()
    expect(await s.app.pair('hello')).toBe(BAD_PAIRING)
    expect(await new PhoneController(s.storage, s.fetch, 'https://x.example').pair(s.code)).toBe(
      OTHER_ADDRESS
    )
    await s.writer.setReader(null)
    expect(await s.app.pair(s.code)).toBe(NOT_ACCEPTED)
    expect(s.storage.paired).toBeNull()
  })

  it('never goes back to a snapshot the Worker committed earlier', async () => {
    const s = await setup()
    await s.publish(10, 'Новіша')
    await s.app.pair(s.code)
    await s.app.refresh()
    s.workerClock.now -= 60_000
    await s.publish(20, 'Старіша')
    await s.app.refresh()
    expect(title(s.app)).toBe('Новіша')
    expect(ready(s.app).error).toBe(STALE)
    expect(s.storage.cached?.createdAt).toBe(10)
  })

  it('a computer clock set back does not stop new snapshots (the Worker’s order counts)', async () => {
    const s = await setup()
    await s.publish(20, 'Перша')
    await s.app.pair(s.code)
    await s.app.refresh()
    s.workerClock.now += 60_000
    await s.publish(10, 'Після переведення годинника')
    await s.app.refresh()
    expect(title(s.app)).toBe('Після переведення годинника')
    expect(ready(s.app).error).toBeNull()
    // After a restart too: the order is kept with the copy.
    s.workerClock.now -= 120_000
    await s.publish(30, 'Стара з іншого боку')
    const again = new PhoneController(s.storage, s.fetch, ORIGIN)
    await again.start()
    expect(title(again)).toBe('Після переведення годинника')
    expect(ready(again).error).toBe(STALE)
  })

  it('401 — disconnected in Vault: everything on the phone is wiped', async () => {
    const s = await setup()
    await s.publish(10, 'Перша')
    await s.app.pair(s.code)
    await s.app.refresh()
    await s.writer.wipe()
    await s.app.refresh()
    expect(s.app.getState()).toEqual({ status: 'unpaired', notice: DISCONNECTED, lost: [] })
    expect(s.storage.paired).toBeNull()
    expect(s.storage.cached).toBeNull()
  })

  it('«Відключити» while a refresh is on its way keeps nothing', async () => {
    const s = await setup()
    await s.publish(10, 'Перша')
    await s.app.pair(s.code)
    const refreshing = s.app.refresh()
    await s.app.disconnect()
    await refreshing
    expect(s.app.getState().status).toBe('unpaired')
    expect(s.storage.cached).toBeNull()
  })
})

describe('phone app: screens', () => {
  it('names a month on its own, not after «до»', () => {
    expect(monthName('2026-12')).toBe('Грудень 2026')
    expect(monthName('2027-06-15')).toBe('Червень 2027')
  })

  it('groups the sections like the menu, with its icons', () => {
    const groups = navGroups(sectionViews(snapshot(1, 'x')))
    expect(groups.map((g) => [g.title, g.sections.map((s) => s.label)])).toEqual([
      ['База знань', ['Нотатки']]
    ])
    expect(sectionIcon('notes')).toBeDefined()
  })

  it('opens a record link on the phone only for what the phone shows', () => {
    expect(linkedRecord('project', 'p1')).toEqual({ section: 'clients', key: 'p-p1' })
    expect(linkedRecord('idea', 'i1')).toEqual({ section: 'ideas', key: 'i1' })
    expect(linkedRecord('devProject', 'x')).toBeNull()
    expect(linkedRecord('snippet', 'x')).toBeNull()
  })

  it('takes only hex tag colours; an older snapshot has none', () => {
    const snap = { ...snapshot(1, 'x'), tagColors: { a: '#7c8cf8', b: 'url(x)', c: 'red' } }
    expect([...tagColors(snap)]).toEqual([['a', '#7c8cf8']])
    expect(tagColors(snapshot(1, 'x')).size).toBe(0)
  })

  it('writes a tile sum whole from 1 000 and breaks it only before the currency', () => {
    // The currency sign depends on the ICU build («грн» in Chromium, «₴» in Node): only the shape is checked.
    const [number, sign] = tileSum(25_000, 'UAH').split(' ')
    expect(number).toMatch(/^25[\u00a0\u202f]000$/)
    expect(sign).toBeTruthy()
    expect(tileSum(300.5, 'USD')).toMatch(/^300,50 \S+$/)
  })

  it('searches every section by title, text and tags', () => {
    const views = sectionViews(snapshot(1, 'Список покупок'))
    expect(views.map((v) => [v.id, v.count])).toEqual([['notes', 1]])
    expect(searchRows(views, 'покупок ТІЛО')).toHaveLength(2)
    expect(searchRows(views, 'робота')).toHaveLength(2)
    expect(searchRows(views, 'немає такого')).toEqual([])
  })
})

describe('phone app: what never got Vault’s answer', () => {
  const entry = (id: string, state: OutboxEntry['state'], op: unknown): OutboxEntry => ({
    id,
    op: op as OutboxEntry['op'],
    createdAt: 1,
    state,
    message: null
  })
  const lost = [
    entry('a', 'queued', { type: 'idea.create', title: 'Не надіслана' }),
    entry('b', 'sent', { type: 'note.create', title: 'Надіслана' }),
    entry('c', 'queued', { type: 'future.create', title: 'З новішої версії' })
  ]

  it('lists the sent ones apart, as most likely in Vault already', () => {
    const html = renderToStaticMarkup(
      createElement(
        TooltipProvider,
        null,
        createElement(LostEntries, { entries: lost, onForget: () => undefined })
      )
    )
    expect(html).toContain('Могли не дійти до Vault: 2')
    expect(html).toContain('Невідомо, чи дійшли до Vault: 1')
    const sent = html.slice(html.indexOf('Невідомо, чи дійшли до Vault'))
    expect(sent).toContain('Надіслана')
    expect(sent).not.toContain('Не надіслана')
  })

  it('copies even an operation this version does not know', () => {
    expect(opText(lost[2].op)).toBe('Запис\ntitle: З новішої версії')
    expect(opText(lost[0].op)).toMatch(/^Нова ідея\n/)
  })
})
