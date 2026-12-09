/**
 * Site icons more often: an SVG-only site gets its icon drawn into a PNG by the rasterizer port (a fake here — the
 * SVG itself is never stored), and bookmarks without an icon are read again — a few per start, each at most once a
 * week, or all at once with «Оновити іконки».
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import type { LinkResponse, LinkTransport } from '@main/services/link-meta/safe-fetch'
import { iconCandidates, looksLikeSvg, parseMeta } from '@main/services/link-meta/parse-meta'
import { ICON_PASS, LinkMetaService, type SvgRasterizer } from '@main/services/link-meta'
import { KnowledgeModule } from '@main/domains/knowledge'
import { bookmarks } from '@main/db/schema'
import { DAY_MS } from '@main/core/util'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => ({
  ...(await import('./support/electron-mock')).electronMock,
  nativeImage: { createFromPath: () => ({ getSize: () => ({ width: 1, height: 1 }) }) }
}))
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)
const SVG = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script></svg>'

const ok = (type: string, body: string | Buffer): LinkResponse => ({
  status: 200,
  headers: { 'content-type': type },
  body: typeof body === 'string' ? Buffer.from(body) : body
})
const missing: LinkResponse = { status: 404, headers: {}, body: Buffer.alloc(0) }

/**
 * «svg.» hosts offer only an SVG icon, «none.» no icon at all, «png.» a PNG one; everyone has a page.
 */
function network(): LinkTransport & { asked: string[] } {
  const asked: string[] = []
  return {
    asked,
    resolve: async () => ['93.184.215.14'],
    get: async (url) => {
      asked.push(url.toString())
      const host = url.hostname
      if (url.pathname === '/icon.svg') return ok('image/svg+xml', SVG)
      if (url.pathname === '/favicon.ico' || url.pathname === '/icon.png')
        return host.startsWith('png.') ? ok('image/png', PNG) : missing
      const link = host.startsWith('svg.')
        ? '<link rel="icon" type="image/svg+xml" href="/icon.svg">'
        : host.startsWith('png.')
          ? '<link rel="icon" href="/icon.png">'
          : ''
      return ok('text/html', `<head><title>T</title>${link}</head>`)
    }
  }
}

describe('SVG icons', () => {
  it('recognises an SVG document by its bytes; entities and gzip are not one', () => {
    expect(looksLikeSvg(Buffer.from(SVG))).toBe(true)
    expect(looksLikeSvg(Buffer.from('﻿<!-- c --><!DOCTYPE svg><svg viewBox="0 0 1 1"/>'))).toBe(
      true
    )
    expect(
      looksLikeSvg(Buffer.from('<!DOCTYPE svg [<!ENTITY a "aaaa">]><svg>&a;</svg>'))
    ).toBe(false)
    expect(looksLikeSvg(Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false)
    expect(looksLikeSvg(Buffer.from('<html><svg></svg></html>'))).toBe(false)
    expect(looksLikeSvg(PNG)).toBe(false)
  })

  it('keeps SVG links as candidates after the raster ones, one of them, before /favicon.ico', () => {
    const page = new URL('https://example.com/a')
    const meta = parseMeta(
      `<link rel="icon" href="/a.svg"><link rel="icon" type="image/svg+xml" href="/b">
       <link rel="icon" sizes="16x16" href="/16.png"><link rel="shortcut icon" href="/x.ico">
       <link rel="icon" sizes="512x512" href="/512.png">`,
      page
    )
    expect(iconCandidates(meta.icons, page)).toEqual([
      'https://example.com/x.ico',
      'https://example.com/16.png',
      'https://example.com/a.svg',
      'https://example.com/favicon.ico'
    ])
    // Only an SVG: it is tried before /favicon.ico.
    const only = parseMeta('<link rel="icon" href="/logo.svg?v=2">', page)
    expect(iconCandidates(only.icons, page)).toEqual([
      'https://example.com/logo.svg?v=2',
      'https://example.com/favicon.ico'
    ])
  })
})

describe('icons: SVG drawn, passes', () => {
  let v: Vault
  let knowledge: KnowledgeModule
  let service: LinkMetaService
  let net: ReturnType<typeof network>
  let enabled = true
  let drawn: string[]
  let rasterize: SvgRasterizer | undefined

  const build = (): void => {
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      rasterize,
      enabled: () => enabled,
      changed: () => undefined
    })
  }
  /** A bookmark as if saved before: the site was not read (or read `daysAgo`). */
  const saved = async (url: string, daysAgo: number | null = null): Promise<string> => {
    const created = await knowledge.bookmarksApi().create({ title: 'x', url })
    await service.idle()
    v.m.db.orm
      .update(bookmarks)
      .set({
        faviconPath: null,
        metaFetchedAt: daysAgo === null ? null : Date.now() - daysAgo * DAY_MS
      })
      .where(eq(bookmarks.id, created.id))
      .run()
    return created.id
  }
  const favicon = async (id: string): Promise<string | null> =>
    (await knowledge.bookmarksApi().get(id))?.faviconPath ?? null

  beforeEach(() => {
    enabled = true
    drawn = []
    v = openVault()
    net = network()
    rasterize = {
      toPng: async (svg) => {
        drawn.push(Buffer.from(svg).toString('utf8'))
        return PNG
      }
    }
    knowledge = new KnowledgeModule(v.m, () => service)
    for (const d of knowledge.descriptors) v.registry.register(d)
    build()
  })
  afterEach(() => v.close())

  it('an SVG-only site gets a PNG drawn from its SVG; the SVG itself is never stored', async () => {
    const id = await saved('https://svg.example.com/')
    drawn.length = 0
    expect(await service.refresh(id)).toBe(true)
    const path = await favicon(id)
    expect(path).toMatch(/\.png$/)
    expect(drawn).toEqual([SVG])
    expect(v.files.sizeOf(path)).toBe(PNG.byteLength)
  })

  it('no icon when the SVG is not drawn, or when there is no rasterizer (the letter stays)', async () => {
    rasterize = { toPng: async () => null }
    build()
    const id = await saved('https://svg.example.com/a')
    await service.refresh(id)
    expect(await favicon(id)).toBeNull()
    rasterize = undefined
    build()
    await service.refresh(id)
    expect(await favicon(id)).toBeNull()
    expect(drawn).toEqual([])
  })

  it('a rasterizer that returns something other than a PNG is not trusted', async () => {
    rasterize = { toPng: async () => Buffer.from(SVG) }
    build()
    const id = await saved('https://svg.example.com/b')
    await service.refresh(id)
    expect(await favicon(id)).toBeNull()
  })

  it('selects bookmarks without an icon: web addresses, alive, not checked lately, never read first', async () => {
    const fresh = await saved('https://none.example.com/1', 1)
    const old = await saved('https://none.example.com/2', 10)
    const never = await saved('https://none.example.com/3')
    const withIcon = await saved('https://png.example.com/4')
    v.m.db.orm
      .update(bookmarks)
      .set({ faviconPath: 'files/x.png' })
      .where(eq(bookmarks.id, withIcon))
      .run()
    const trashed = await saved('https://none.example.com/5')
    await knowledge.bookmarksApi().remove(trashed)
    await knowledge.bookmarksApi().create({ title: 'no link', url: '' })
    const store = knowledge.bookmarkLinks
    const weekAgo = Date.now() - ICON_PASS.everyMs
    expect(store.iconless(10, weekAgo)).toEqual([never, old])
    expect(store.iconless(10, null)).toEqual([never, old, fresh])
    expect(store.iconless(1, null)).toEqual([never])
  })

  it('the start pass reads at most a few, only while the setting is on; reading stamps the check', async () => {
    const ids: string[] = []
    for (let i = 0; i < ICON_PASS.perStart + 2; i++)
      ids.push(await saved(`https://png.example.com/${i}`))
    enabled = false
    expect(service.backfillIcons()).toBe(0)
    enabled = true
    net.asked.length = 0
    expect(service.backfillIcons()).toBe(ICON_PASS.perStart)
    await service.idle()
    const withIcons = (await Promise.all(ids.map(favicon))).filter(Boolean)
    expect(withIcons).toHaveLength(ICON_PASS.perStart)
    // The rest are next; the ones just read wait a week.
    expect(service.backfillIcons()).toBe(2)
    await service.idle()
    expect(service.backfillIcons()).toBe(0)
  })

  it('an icon pass does not download a preview picture the bookmark already has', async () => {
    const id = await saved('https://none.example.com/p')
    v.m.db.orm
      .update(bookmarks)
      .set({ imagePath: 'files/cover.png' })
      .where(eq(bookmarks.id, id))
      .run()
    net.asked.length = 0
    await service.refreshIcons()
    expect(net.asked.some((u) => u.endsWith('/cover.png'))).toBe(false)
    expect((await knowledge.bookmarksApi().get(id))?.imagePath).toBe('files/cover.png')
  })

  it('«Оновити іконки» reads every bookmark without one now and counts what was found', async () => {
    await saved('https://svg.example.com/1', 1)
    await saved('https://png.example.com/2', 1)
    await saved('https://none.example.com/3', 1)
    expect(await knowledge.bookmarksApi().refreshIcons()).toEqual({
      found: 2,
      checked: 3,
      more: false
    })
    // Only the one without an icon is left.
    expect(await knowledge.bookmarksApi().refreshIcons()).toEqual({
      found: 0,
      checked: 1,
      more: false
    })
    enabled = false
    await expect(knowledge.bookmarksApi().refreshIcons()).rejects.toThrow(
      /Підтягувати дані сайтів/
    )
  })
})
