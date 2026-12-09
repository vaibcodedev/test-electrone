/**
 * «Підтягувати дані сайтів»: what may be requested (no SSRF: private, loopback, link-local, metadata addresses,
 * also after a redirect or behind a DNS name), the caps (size, time, redirects, content type), the HTML reader, and
 * the service on a real database — the person's own title stays, nothing is requested when the setting is off.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'
import { isBlockedAddress, urlRefusal } from '@main/services/link-meta/url-guard'
import {
  FetchRefused,
  safeFetch,
  type LinkResponse,
  type LinkTransport
} from '@main/services/link-meta/safe-fetch'
import {
  cleanText,
  decodeHtml,
  iconCandidates,
  imageKind,
  parseMeta
} from '@main/services/link-meta/parse-meta'
import { LinkMetaService } from '@main/services/link-meta'
import { KnowledgeModule } from '@main/domains/knowledge'
import { bookmarks } from '@main/db/schema'
import { openVault, type Vault } from './support/vault'

// FileStorage reads the size of a stored PNG through nativeImage.
vi.mock('electron', async () => ({
  ...(await import('./support/electron-mock')).electronMock,
  nativeImage: { createFromPath: () => ({ getSize: () => ({ width: 1, height: 1 }) }) }
}))
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
)

type Route = (url: URL) => LinkResponse | Promise<LinkResponse>

/** A pretend network: `dns` answers per host, `route` per URL; every request is recorded. */
function transport(
  route: Route,
  dns: Record<string, string[]> = {}
): LinkTransport & { asked: string[] } {
  const asked: string[] = []
  return {
    asked,
    resolve: async (host) => dns[host] ?? ['93.184.215.14'],
    get: async (url) => {
      asked.push(url.toString())
      return route(url)
    }
  }
}

const html = (body: string): LinkResponse => ({
  status: 200,
  headers: { 'content-type': 'text/html; charset=utf-8' },
  body: Buffer.from(body)
})

const HTML_OPTS = {
  maxBytes: 1000,
  accept: (t: string) => t === 'text/html',
  acceptHeader: 'text/html'
}

describe('url guard', () => {
  it('blocks loopback, private, link-local, metadata, CGNAT, multicast and their IPv6 forms', () => {
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '172.16.0.1',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '255.255.255.255',
      '::1',
      '::',
      'fe80::1',
      'fd00::1',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
      '64:ff9b::a9fe:a9fe',
      'not-an-ip'
    ])
      expect(isBlockedAddress(ip), ip).toBe(true)
    for (const ip of ['93.184.215.14', '8.8.8.8', '2606:4700:4700::1111'])
      expect(isBlockedAddress(ip), ip).toBe(false)
  })

  it('refuses other schemes, credentials, odd ports, localhost names and private literals', () => {
    const refusal = (u: string): string | null => urlRefusal(new URL(u))
    expect(refusal('https://example.com/a')).toBeNull()
    expect(refusal('http://example.com:8080/')).toBeNull()
    expect(refusal('file:///etc/passwd')).toBe('scheme')
    expect(refusal('https://u:p@example.com/')).toBe('credentials')
    expect(refusal('http://example.com:6379/')).toBe('port')
    expect(refusal('http://localhost/')).toBe('hostname')
    expect(refusal('http://api.localhost/')).toBe('hostname')
    expect(refusal('http://router/')).toBe('hostname')
    expect(refusal('http://[::1]/')).toBe('address')
    // Encoded forms of 127.0.0.1 are normalised by the URL parser first.
    expect(refusal('http://2130706433/')).toBe('address')
    expect(refusal('http://0x7f.1/')).toBe('address')
  })
})

describe('safeFetch', () => {
  it('refuses a host whose DNS answer is private (rebinding) and never connects', async () => {
    const t = transport(() => html('x'), { 'evil.example': ['93.184.215.14', '10.0.0.5'] })
    await expect(safeFetch(t, 'https://evil.example/', HTML_OPTS)).rejects.toMatchObject({
      reason: 'address'
    })
    expect(t.asked).toEqual([])
  })

  it('follows redirects and checks every hop: a redirect to a private address is refused', async () => {
    const t = transport((url) =>
      url.pathname === '/go'
        ? {
            status: 302,
            headers: { location: 'http://169.254.169.254/latest/meta-data' },
            body: Buffer.alloc(0)
          }
        : html('ok')
    )
    await expect(safeFetch(t, 'https://example.com/go', HTML_OPTS)).rejects.toMatchObject({
      reason: 'address'
    })
    expect(t.asked).toEqual(['https://example.com/go'])
    const ok = transport((url) =>
      url.pathname === '/go'
        ? { status: 301, headers: { location: '/final' }, body: Buffer.alloc(0) }
        : html('ok')
    )
    const res = await safeFetch(ok, 'https://example.com/go', HTML_OPTS)
    expect(res.url.toString()).toBe('https://example.com/final')
  })

  it('stops after the redirect cap, on a wrong type, an error status, an oversize body and a timeout', async () => {
    const loop = transport(() => ({
      status: 302,
      headers: { location: '/again' },
      body: Buffer.alloc(0)
    }))
    await expect(
      safeFetch(loop, 'https://example.com/', { ...HTML_OPTS, maxRedirects: 3 })
    ).rejects.toMatchObject({ reason: 'redirects' })
    expect(loop.asked).toHaveLength(4)

    const json = transport(() => ({
      status: 200,
      headers: { 'content-type': 'application/json' },
      body: Buffer.from('{}')
    }))
    await expect(safeFetch(json, 'https://example.com/', HTML_OPTS)).rejects.toMatchObject({
      reason: 'type'
    })
    const gone = transport(() => ({ status: 404, headers: {}, body: Buffer.alloc(0) }))
    await expect(safeFetch(gone, 'https://example.com/', HTML_OPTS)).rejects.toMatchObject({
      reason: 'status 404'
    })
    const big = transport(() => html('x'.repeat(2000)))
    await expect(safeFetch(big, 'https://example.com/', HTML_OPTS)).rejects.toMatchObject({
      reason: 'size'
    })
    const hang = transport(() => new Promise<LinkResponse>(() => undefined))
    await expect(
      safeFetch(hang, 'https://example.com/', { ...HTML_OPTS, timeoutMs: 20 })
    ).rejects.toBeInstanceOf(FetchRefused)
  })
})

describe('parseMeta', () => {
  const page = new URL('https://blog.example.com/posts/1')

  it('reads Open Graph first, resolves relative links against <base>, decodes entities', () => {
    const meta = parseMeta(
      `<html><head>
        <base href="https://cdn.example.com/assets/">
        <title>Fallback</title>
        <meta property="og:title" content="Rock &amp; Roll &#8212; &quot;guide&quot;">
        <meta name="description" content="Plain">
        <meta property='og:description' content='Опис &laquo;сайту&raquo;<b>!</b>'>
        <meta property="og:site_name" content="Example">
        <meta property="og:image" content="img/cover.png">
        <link rel="icon" type="image/svg+xml" href="/icon.svg">
        <link rel="icon" sizes="32x32" href="/fav-32.png">
        <link rel="apple-touch-icon" href="/apple.png">
        <script>document.title = '<meta property="og:title" content="hack">'</script>
      </head><body><meta property="og:title" content="body"></body></html>`,
      page
    )
    expect(meta).toMatchObject({
      title: 'Rock & Roll — "guide"',
      description: 'Опис «сайту» !',
      siteName: 'Example',
      image: 'https://cdn.example.com/assets/img/cover.png'
    })
    expect(meta.icons.map((i) => [i.url, i.svg])).toEqual([
      ['https://cdn.example.com/icon.svg', true],
      ['https://cdn.example.com/fav-32.png', false],
      ['https://cdn.example.com/apple.png', false]
    ])
    // Raster first, the SVG (drawn into a PNG) after them, /favicon.ico last.
    expect(iconCandidates(meta.icons, page)).toEqual([
      'https://cdn.example.com/apple.png',
      'https://cdn.example.com/fav-32.png',
      'https://cdn.example.com/icon.svg',
      'https://blog.example.com/favicon.ico'
    ])
  })

  it('falls back to <title> and meta description; missing tags give empty fields, never an error', () => {
    expect(
      parseMeta('<title>  Just\n a   title </title><meta name=description content=Short>', page)
    ).toEqual({
      title: 'Just a title',
      description: 'Short',
      siteName: '',
      image: null,
      icons: []
    })
    expect(parseMeta('<<<not html at all', page)).toMatchObject({ title: '', image: null })
    expect(
      parseMeta('<meta property="og:image" content="javascript:alert(1)">', page).image
    ).toBeNull()
  })

  it('cleans text: tags, control and bidi characters out, long text clipped', () => {
    expect(cleanText('a<script>x</script>\u0000b‮c', 100)).toBe('a x b c')
    expect(cleanText('x'.repeat(50), 10)).toHaveLength(10)
  })

  it('decodes the page in its declared charset', () => {
    const cp1251 = Buffer.from([0xcf, 0xf0, 0xe8, 0xe2, 0xb3, 0xf2]) // «Привіт»
    expect(decodeHtml(cp1251, 'text/html; charset=windows-1251')).toBe('Привіт')
    expect(decodeHtml(Buffer.from('<meta charset="utf-8">Ї'), 'text/html')).toContain('Ї')
  })

  it('recognises pictures by their bytes, not by what the server says', () => {
    expect(imageKind(PNG)).toEqual({ mime: 'image/png', ext: '.png' })
    expect(imageKind(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull()
    expect(imageKind(Buffer.from('<html><body>not an image</body></html>'))).toBeNull()
  })
})

describe('LinkMetaService', () => {
  let v: Vault
  let knowledge: KnowledgeModule
  let service: LinkMetaService
  let enabled = true
  let net: ReturnType<typeof transport>
  let changes = 0

  const site = (url: URL): LinkResponse => {
    if (url.pathname.endsWith('.png') || url.pathname === '/favicon.ico')
      return { status: 200, headers: { 'content-type': 'image/png' }, body: PNG }
    return html(`<head><title>Справжня назва</title>
      <meta property="og:description" content="Опис із сайту">
      <meta property="og:site_name" content="Сайт">
      <meta property="og:image" content="/cover.png"></head>`)
  }

  beforeEach(() => {
    enabled = true
    changes = 0
    v = openVault()
    net = transport(site)
    knowledge = new KnowledgeModule(v.m, () => service)
    for (const d of knowledge.descriptors) v.registry.register(d)
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      enabled: () => enabled,
      changed: () => void changes++
    })
  })
  afterEach(() => v.close())

  it('fills the title the app put there, the description, the site name and stores the pictures locally', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://example.com/post' })
    expect(bookmark.title).toBe('example.com')
    await service.idle()
    const filled = await api.get(bookmark.id)
    expect(filled).toMatchObject({
      title: 'Справжня назва',
      description: 'Опис із сайту',
      siteName: 'Сайт'
    })
    expect(filled?.imagePath).toMatch(/\.png$/)
    expect(filled?.faviconPath).toMatch(/\.png$/)
    expect(v.files.sizeOf(filled!.imagePath)).toBe(PNG.byteLength)
    expect(filled?.metaFetchedAt).not.toBeNull()
    // The site's data is not the person's edit.
    expect(filled?.updatedAt).toBe(bookmark.updatedAt)
    expect(changes).toBe(1)
  })

  it('keeps a title and description the person gave', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({
      url: 'https://example.com/mine',
      title: 'Моя назва',
      description: 'Мій опис'
    })
    await service.idle()
    expect(await api.get(bookmark.id)).toMatchObject({
      title: 'Моя назва',
      description: 'Мій опис',
      siteName: 'Сайт'
    })
  })

  it('makes no request at all while the setting is off; «Оновити дані сайту» says how to turn it on', async () => {
    enabled = false
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://example.com/off' })
    await service.idle()
    expect(net.asked).toEqual([])
    await expect(api.refreshMeta(bookmark.id)).rejects.toThrow(/Підтягувати дані сайтів/)
    expect((await api.get(bookmark.id))?.metaFetchedAt).toBeNull()
  })

  it('a bookmark moved to the trash or to another address meanwhile is not written, its downloads are removed', async () => {
    const api = knowledge.bookmarksApi()
    let release: () => void = () => undefined
    const gate = new Promise<void>((r) => (release = r))
    const slow = transport(async (url) => {
      await gate
      return site(url)
    })
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: slow,
      enabled: () => true,
      changed: () => undefined
    })
    const { bookmark } = await api.createFromUrl({ url: 'https://example.com/gone' })
    await api.remove(bookmark.id)
    release()
    await service.idle()
    const row = v.db.orm.select().from(bookmarks).where(eq(bookmarks.id, bookmark.id)).get()
    expect(row?.metaFetchedAt).toBeNull()
    expect(row?.imagePath).toBeNull()
  })

  it('an unreadable site only stamps the time; «Оновити» reports it', async () => {
    net = transport(() => ({ status: 500, headers: {}, body: Buffer.alloc(0) }))
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      enabled: () => true,
      changed: () => undefined
    })
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://broken.example.com/' })
    await service.idle()
    expect(await api.refreshMeta(bookmark.id)).toEqual({ ok: false })
    const row = await api.get(bookmark.id)
    expect(row).toMatchObject({ title: 'broken.example.com', imagePath: null })
    expect(row?.metaFetchedAt).not.toBeNull()
  })
  it('asks again, a limited number of times, when the site says «later» (429), then gives up', async () => {
    let calls = 0
    const waits: number[] = []
    net = transport((url) => {
      if (url.pathname === '/' || url.pathname === '/later') {
        calls++
        // Third try (second retry) is the answer; before it — «too many requests».
        return calls < 3 ? { status: 429, headers: {}, body: Buffer.alloc(0) } : site(url)
      }
      return site(url)
    })
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      enabled: () => true,
      changed: () => undefined,
      sleep: async (ms) => void waits.push(ms)
    })
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://example.com/later' })
    await service.idle()
    expect(calls).toBe(3)
    expect(waits).toEqual([1500, 4000])
    expect((await api.get(bookmark.id))?.title).toBe('Справжня назва')

    // Always «later»: two retries at most, then it is an unreadable site (a 404 is not retried at all).
    calls = 0
    waits.length = 0
    net = transport(() => {
      calls++
      return { status: 429, headers: {}, body: Buffer.alloc(0) }
    })
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      enabled: () => true,
      changed: () => undefined,
      sleep: async (ms) => void waits.push(ms)
    })
    const { bookmark: b2 } = await api.createFromUrl({ url: 'https://example.com/always' })
    expect(await service.refresh(b2.id)).toBe(false)
    // Three asks for the page, plus the one for /favicon.ico (the icon does not wait for the page).
    expect(calls).toBe(4)
    calls = 0
    net = transport(() => {
      calls++
      return { status: 404, headers: {}, body: Buffer.alloc(0) }
    })
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      enabled: () => true,
      changed: () => undefined,
      sleep: async (ms) => void waits.push(ms)
    })
    expect(await service.refresh(b2.id)).toBe(false)
    expect(calls).toBe(2)
  })

  it('a site that turns the page away still gets its /favicon.ico', async () => {
    net = transport((url) =>
      url.pathname === '/favicon.ico'
        ? { status: 200, headers: { 'content-type': 'image/png' }, body: PNG }
        : { status: 403, headers: {}, body: Buffer.alloc(0) }
    )
    service = new LinkMetaService({
      store: knowledge.bookmarkLinks,
      files: v.files,
      transport: net,
      enabled: () => true,
      changed: () => undefined
    })
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://blocked.example.com/post' })
    expect(await service.refresh(bookmark.id)).toBe(false)
    const after = await api.get(bookmark.id)
    expect(after?.faviconPath).toMatch(/.png$/)
    // What the page would have said is not invented: the title stays the one the app put there.
    expect(after?.title).toBe('blocked.example.com')
  })

  it('a picture the person chose is kept by «Оновити дані сайту»; removing it brings the site one back', async () => {
    const api = knowledge.bookmarksApi()
    const { bookmark } = await api.createFromUrl({ url: 'https://example.com/own' })
    await service.idle()
    const site1 = (await api.get(bookmark.id))!.imagePath
    const own = await api.setImage({
      id: bookmark.id,
      source: { kind: 'bytes', name: 'cover.png', mime: 'image/png', data: new Uint8Array(PNG) }
    })
    expect(own.imageCustom).toBe(true)
    expect(own.imagePath).not.toBe(site1)
    expect(v.files.sizeOf(site1)).toBeNull()
    await service.refresh(bookmark.id)
    expect((await api.get(bookmark.id))?.imagePath).toBe(own.imagePath)
    const back = await api.removeImage(bookmark.id)
    expect(back).toMatchObject({ imagePath: null, imageCustom: false })
    await service.idle()
    expect((await api.get(bookmark.id))?.imagePath).toMatch(/\.png$/)
  })
})
