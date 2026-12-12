/**
 * «Закладки»: pasted links are normalised and not doubled, «У читанні» alone tracks status / progress / rating,
 * the home page and the weekly review count only bookmarks being read, the list sorts and filters on the server,
 * and migration 0023 keeps old tracked bookmarks in reading mode.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cpSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve } from 'path'
import { eq } from 'drizzle-orm'
import { KnowledgeModule } from '@main/domains/knowledge'
import { WeeklyReviewNumbers } from '@main/services/weekly-review-numbers'
import { DbContext } from '@main/db/client'
import { bookmarks } from '@main/db/schema'
import { linkKey, normalizeLinkUrl } from '@shared/url'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

describe('normalizeLinkUrl / linkKey', () => {
  it('keeps web links only, drops tracking parameters, keeps the hash and the rest of the query as is', () => {
    expect(normalizeLinkUrl('  https://Example.com/a?utm_source=x&b=1%202&fbclid=z#part  ')).toBe(
      'https://example.com/a?b=1%202#part'
    )
    expect(normalizeLinkUrl('example.com/docs')).toBe('https://example.com/docs')
    expect(normalizeLinkUrl('https://example.com/?utm_medium=mail')).toBe('https://example.com/')
    for (const bad of ['', 'ftp://example.com', 'javascript:alert(1)', 'https://lol', 'a b.com'])
      expect(normalizeLinkUrl(bad)).toBeNull()
    expect(normalizeLinkUrl('https://user:pw@example.com/')).toBeNull()
  })

  it('treats http/https, «www.», a trailing slash and the order of parameters as the same page', () => {
    const key = linkKey('https://www.example.com/docs/?b=2&a=1')
    expect(linkKey('http://example.com/docs?a=1&b=2')).toBe(key)
    expect(linkKey('https://example.com/docs?a=1&b=2&utm_campaign=x')).toBe(key)
    expect(linkKey('https://example.com/docs?a=1&b=2#intro')).not.toBe(key)
    expect(linkKey('https://example.com/other')).not.toBe(key)
  })
})

let v: Vault
let knowledge: KnowledgeModule
const scheduled: string[] = []
beforeEach(() => {
  scheduled.length = 0
  v = openVault()
  knowledge = new KnowledgeModule(v.m, () => ({
    schedule: (id) => void scheduled.push(id),
    refresh: async () => true,
    refreshIcons: async () => ({ found: 0, checked: 0, more: false })
  }))
  for (const d of knowledge.descriptors) v.registry.register(d)
})
afterEach(() => v.close())

describe('empty «Без посилання» stubs', () => {
  it('counts and trashes only records with nothing of the person in them', async () => {
    const api = knowledge.bookmarksApi()
    const items = [
      await api.create({ title: 'Моя назва', url: '' }),
      await api.create({ title: 'Нова закладка', url: '', notes: 'думка' }),
      await api.create({ title: 'Нова закладка', url: '', rating: 3 }),
      await api.create({ title: 'Нова закладка', url: 'https://example.com' })
    ]
    // Last: «+ Створити» reuses an untouched draft, so the stub must not be made before the others.
    const stub = await api.create({ title: 'Нова закладка', url: '' })
    expect(await api.emptyCount()).toBe(1)
    expect(await api.removeEmpty()).toBe(1)
    expect(await api.get(stub.id)).toBeNull()
    expect(await api.emptyCount()).toBe(0)
    for (const b of items) expect(await api.get(b.id)).not.toBeNull()
  })
})

describe('the site read while the bookmark is being edited', () => {
  it('«Скасувати» that brings the host back as the title asks the site again', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://site.dev/post' })
    const ref = { type: 'bookmark' as const, id: bookmark.id }
    const snap = v.revisions.snapshot(ref) // «Редагувати»
    knowledge.bookmarkLinks.apply(bookmark.id, bookmark.url, {
      title: 'Пост із сайту',
      description: 'Опис',
      siteName: 'Site',
      faviconPath: null,
      imagePath: null
    })
    expect((await api.get(bookmark.id))?.title).toBe('Пост із сайту')
    scheduled.length = 0
    v.revisions.revert(ref, snap)
    expect((await api.get(bookmark.id))?.title).toBe('site.dev')
    expect(scheduled).toEqual([bookmark.id])
  })

  it('«Скасувати» of the person’s own edit does not read the site again', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://site.dev/a', title: 'Своя назва' })
    const ref = { type: 'bookmark' as const, id: bookmark.id }
    const snap = v.revisions.snapshot(ref)
    await api.update({ id: bookmark.id, patch: { title: 'Інша назва' } })
    scheduled.length = 0
    v.revisions.revert(ref, snap)
    expect(scheduled).toEqual([])
  })
})

describe('bookmarks.createFromUrl', () => {
  it('creates a plain link titled by its host and asks for the site; the same page again is not doubled', async () => {
    const api = knowledge.bookmarksApi()
    const first = await api.createFromUrl({ url: 'https://www.github.com/x/y?utm_source=tw' })
    expect(first.existing).toBe(false)
    expect(first.bookmark).toMatchObject({
      title: 'github.com',
      url: 'https://www.github.com/x/y',
      kind: 'repo',
      reading: false,
      status: 'queue'
    })
    expect(scheduled).toEqual([first.bookmark.id])
    const again = await api.createFromUrl({ url: 'http://github.com/x/y/' })
    expect(again).toMatchObject({ existing: true, bookmark: { id: first.bookmark.id } })
    expect(await api.list()).toHaveLength(1)
    expect(scheduled).toHaveLength(1)
    // In the trash it is not «saved»: a new one is made.
    await api.remove(first.bookmark.id)
    expect((await api.createFromUrl({ url: 'https://github.com/x/y' })).existing).toBe(false)
  })

  it('refuses what is not a web link', async () => {
    const api = knowledge.bookmarksApi()
    await expect(api.createFromUrl({ url: 'file:///C:/secret.txt' })).rejects.toThrow(/посилання/)
    await expect(api.createFromUrl({ url: 'просто текст' })).rejects.toThrow(/посилання/)
  })

  it('keeps the title and description the page itself gave (the extension)', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({
      url: 'https://example.com/post',
      title: '  Пост   про  CSS ',
      description: 'Опис\nз двох рядків',
      siteName: 'Example'
    })
    expect(bookmark).toMatchObject({
      title: 'Пост про CSS',
      description: 'Опис з двох рядків',
      siteName: 'Example'
    })
  })
})

describe('«У читанні»', () => {
  it('status, done and finishedAt follow only while reading; a status past the queue turns reading on', async () => {
    const api = knowledge.bookmarksApi()
    const plain = await api.create({ title: 'Лінк', url: 'https://example.com' })
    expect(plain.reading).toBe(false)
    const tracked = await api.create({ title: 'Курс', status: 'in_progress' })
    expect(tracked.reading).toBe(true)
    const done = await api.update({ id: tracked.id, patch: { status: 'done' } })
    expect(done).toMatchObject({ progress: 100, reading: true })
    expect(done.finishedAt).not.toBeNull()
    // Switched off: the values stay hidden, a later switch-on brings them back.
    const off = await api.update({ id: tracked.id, patch: { reading: false } })
    expect(off).toMatchObject({ reading: false, status: 'done', progress: 100 })
  })

  it('the list filters reading ones and counts statuses only among them', async () => {
    const api = knowledge.bookmarksApi()
    await api.create({ title: 'Просто сайт', url: 'https://a.com' })
    await api.create({ title: 'Читаю', status: 'in_progress' })
    await api.create({ title: 'Прочитано', status: 'done' })
    expect((await api.list({ reading: true })).map((b) => b.title).sort()).toEqual([
      'Прочитано',
      'Читаю'
    ])
    expect((await api.list({ status: 'done' })).map((b) => b.title)).toEqual(['Прочитано'])
    const counts = await api.counts()
    expect(counts.reading).toBe(2)
    expect(counts.byStatus).toEqual({ in_progress: 1, done: 1 })
    expect(counts.byKind).toEqual({ article: 3 })
  })

  it('the home page and the weekly review count only bookmarks being read', async () => {
    const api = knowledge.bookmarksApi()
    const reading = await api.create({ title: 'Читаю', status: 'in_progress' })
    const done = await api.create({ title: 'Дочитав', status: 'done' })
    const hidden = await api.create({ title: 'Колись читав', status: 'in_progress' })
    await api.update({ id: hidden.id, patch: { reading: false } })
    v.db.orm
      .update(bookmarks)
      .set({ finishedAt: Date.now() })
      .where(eq(bookmarks.id, hidden.id))
      .run()
    expect(knowledge.bookmarkLinks.readingNow(5).map((b) => b.id)).toEqual([reading.id])

    class Numbers extends WeeklyReviewNumbers {
      week(): Promise<Record<string, number>> {
        return this.numbers(Date.now() - 60_000, Date.now() + 60_000)
      }
    }
    const numbers = new Numbers(v.db, {
      time: { minutesInRange: () => 0 },
      git: { commitsBetween: async () => 0 },
      dev: { paths: () => [] }
    } as never)
    expect((await numbers.week()).bookmarksDone).toBe(1)
    expect(done.finishedAt).not.toBeNull()
  })
})

describe('bookmarks.list sort and search', () => {
  it('sorts by new, title and recently opened; searches the description', async () => {
    const api = knowledge.bookmarksApi()
    const b = await api.create({ title: 'Бета', url: 'https://b.com' })
    const a = await api.create({ title: 'альфа', url: 'https://a.com', description: 'Про шрифти' })
    const c = await api.create({ title: 'Ґамма', url: 'https://c.com' })
    v.db.orm.update(bookmarks).set({ createdAt: 1 }).where(eq(bookmarks.id, b.id)).run()
    v.db.orm.update(bookmarks).set({ createdAt: 2 }).where(eq(bookmarks.id, a.id)).run()
    v.db.orm.update(bookmarks).set({ createdAt: 3 }).where(eq(bookmarks.id, c.id)).run()
    const ids = async (sort?: 'new' | 'title' | 'opened'): Promise<string[]> =>
      (await api.list({ sort })).map((x) => x.id)
    expect(await ids()).toEqual([c.id, a.id, b.id])
    expect(await ids('title')).toEqual([a.id, b.id, c.id])
    await api.markOpened(b.id)
    expect(await ids('opened')).toEqual([b.id, c.id, a.id])
    expect((await api.get(b.id))?.updatedAt).toBe(b.updatedAt)
    expect((await api.list({ search: 'шрифт' })).map((x) => x.id)).toEqual([a.id])
  })

  it('a changed address clears the old site’s data and asks for the new one', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://old.com' })
    v.db.orm
      .update(bookmarks)
      .set({ siteName: 'Old', faviconPath: 'x/old.png' })
      .where(eq(bookmarks.id, bookmark.id))
      .run()
    scheduled.length = 0
    const moved = await api.update({
      id: bookmark.id,
      patch: { url: 'https://new.com/?utm_source=x' }
    })
    expect(moved).toMatchObject({ url: 'https://new.com/', siteName: null, faviconPath: null })
    expect(scheduled).toEqual([bookmark.id])
  })
})

describe('migration 0023: bookmarks become links', () => {
  it('keeps bookmarks the person already tracked in reading mode, the rest become plain links', () => {
    const migrations = resolve('src/main/db/migrations')
    const old = join(v.dir, 'old-migrations')
    cpSync(migrations, old, { recursive: true })
    const journalFile = join(old, 'meta', '_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
    journal.entries = journal.entries.filter((e) => e.tag < '0023')
    writeFileSync(journalFile, JSON.stringify(journal))
    const file = join(v.dir, 'upgrade.db')
    const before = new DbContext(file, old)
    before.open()
    const insert = before.sqlite.prepare(
      `INSERT INTO bookmarks (id, title, url, kind, status, progress, rating, notes, created_at, updated_at)
       VALUES (?, ?, 'https://x.com', 'article', ?, ?, ?, '', 1, 1)`
    )
    insert.run('plain', 'Просто лінк', 'queue', 0, 0)
    insert.run('reading', 'Читаю', 'in_progress', 30, 0)
    insert.run('rated', 'Оцінена', 'queue', 0, 4)
    insert.run('progress', 'З прогресом', 'queue', 10, 0)
    insert.run('dropped', 'Покинута', 'dropped', 0, 0)
    before.close()

    const after = new DbContext(file, migrations)
    after.open()
    const rows = after.sqlite
      .prepare('SELECT id, reading, description, image_path FROM bookmarks ORDER BY id')
      .all() as { id: string; reading: number; description: string; image_path: string | null }[]
    after.close()
    expect(Object.fromEntries(rows.map((r) => [r.id, r.reading]))).toEqual({
      dropped: 1,
      plain: 0,
      progress: 1,
      rated: 1,
      reading: 1
    })
    expect(rows.every((r) => r.description === '' && r.image_path === null)).toBe(true)
    const sql = readFileSync(join(migrations, '0023_bookmark_links.sql'), 'utf8')
    expect(sql).not.toMatch(/__new_|DROP TABLE/i)
  })
})
