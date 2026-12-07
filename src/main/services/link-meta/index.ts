/**
 * «Підтягувати дані сайтів»: a bookmark's title, description, site name, favicon and preview picture, read from
 * the site itself in the background (the same request as opening the page). Pictures are downloaded into
 * <data>/files — the app never shows remote images. Off in Settings — not a single request. Failures are quiet for
 * the person; the log gets the host and a short reason, never the full address or the page's text.
 */
import type { FileSource } from '@shared/domain/designs'
import { hostOf } from '@shared/url'
import { log } from '../../core/logger'
import { UserError } from '../../core/util'
import {
  decodeHtml,
  iconCandidates,
  imageKind,
  parseMeta,
  PAGE_TEXT_MAX,
  type PageMeta
} from './parse-meta'
import { FetchRefused, safeFetch, type LinkTransport } from './safe-fetch'

export { nodeTransport } from './node-transport'
export type { LinkTransport } from './safe-fetch'

/** Response caps: a page's HTML, a preview picture, a favicon. */
export const LINK_LIMITS = { html: 1.5 * 1024 * 1024, image: 2 * 1024 * 1024, icon: 512 * 1024 }
/** Sites read at the same time (an import of 300 links goes two by two). */
const CONCURRENCY = 2

/**
 * A site that answers «try later» (429, 503), «accepted, come back» (202) is asked again, twice, with a growing pause:
 * the same polite client, never a hammer. Everything else (403, 404, 5xx…) is a final answer.
 */
export const RETRY_DELAYS_MS = [1500, 4000]
const RETRY_REASONS = new Set(['status 429', 'status 503', 'status 202'])
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const HTML_TYPES = new Set(['text/html', 'application/xhtml+xml'])
const IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/ico',
  'application/octet-stream'
])

/** What the page itself said when it was saved (the extension reads it): used when the site can't be read. */
export interface LinkHints {
  imageUrl?: string
}

/** The bookmark as the reader needs it; null — gone or in the trash. */
export interface LinkMetaTarget {
  url: string
  /** The person chose the picture: the site's one is not even downloaded. */
  customImage?: boolean
}

/** What was found; null fields — nothing of the kind. */
export interface LinkMetaFound {
  title: string
  description: string
  siteName: string | null
  faviconPath: string | null
  imagePath: string | null
}

/** The bookmarks side (implemented by the knowledge module: the service never imports a domain). */
export interface LinkMetaStore {
  target(id: string): LinkMetaTarget | null
  /**
   * Writes what was found (null — the site couldn't be read: only the time). Refuses (null) when the record is gone,
   * in the trash or its address changed since `url`; otherwise returns the replaced files to delete.
   */
  apply(id: string, url: string, found: LinkMetaFound | null): { replaced: string[] } | null
}

export interface LinkMetaDeps {
  store: LinkMetaStore
  files: {
    import(source: FileSource): Promise<{ path: string }>
    remove(path: string | null | undefined): void
  }
  transport: LinkTransport
  /** «Підтягувати дані сайтів», read at the moment of each request. */
  enabled: () => boolean
  /** Waits between retries (tests pass an instant one). */
  sleep?: (ms: number) => Promise<void>
  /** The bookmark list changed (data:changed). */
  changed: () => void
}

export class LinkMetaService {
  private readonly queue = new Map<string, LinkHints | undefined>()
  private readonly inFlight = new Map<string, Promise<boolean>>()
  private running = 0
  private muted = 0

  constructor(private readonly deps: LinkMetaDeps) {}

  /** Reads the bookmark's site in the background (new or changed address). Off in Settings or muted — nothing. */
  schedule(id: string, hints?: LinkHints): void {
    if (!this.deps.enabled() || this.muted > 0) return
    this.queue.set(id, hints)
    this.pump()
  }

  /**
   * While test data sets are written («Тестовий режим»): their bookmarks are never read from the network.
   * Returns the unmute (safe to call twice).
   */
  mute(): () => void {
    this.muted++
    let on = true
    return () => {
      if (on) this.muted--
      on = false
    }
  }

  /** «Оновити дані сайту»: now, waited for. */
  async refresh(id: string): Promise<boolean> {
    if (!this.deps.enabled())
      throw new UserError('Увімкніть «Підтягувати дані сайтів» у Налаштуваннях → Закладки.')
    const target = this.deps.store.target(id)
    if (!target || !/^https?:\/\//i.test(target.url))
      throw new UserError('У закладки немає посилання на сайт.')
    this.queue.delete(id)
    return this.run(id)
  }

  /** Waits for everything queued (tests). */
  async idle(): Promise<void> {
    while (this.queue.size || this.inFlight.size) await Promise.all([...this.inFlight.values()])
  }

  private pump(): void {
    while (this.running < CONCURRENCY && this.queue.size) {
      const [id, hints] = this.queue.entries().next().value as [string, LinkHints | undefined]
      this.queue.delete(id)
      this.running++
      void this.run(id, hints).finally(() => {
        this.running--
        this.pump()
      })
    }
  }

  private run(id: string, hints?: LinkHints): Promise<boolean> {
    const pending = this.inFlight.get(id)
    if (pending) return pending
    const job = this.read(id, hints).finally(() => this.inFlight.delete(id))
    this.inFlight.set(id, job)
    return job
  }

  private async read(id: string, hints?: LinkHints): Promise<boolean> {
    const target = this.deps.store.target(id)
    if (!target || !this.deps.enabled() || !/^https?:\/\//i.test(target.url)) return false
    const host = hostOf(target.url) ?? '?'
    let meta: PageMeta | null = null
    let pageUrl: URL | null = null
    try {
      const page = await this.fetchPage(target.url, host)
      pageUrl = page.url
      meta = parseMeta(decodeHtml(page.body, page.contentType), page.url)
    } catch (e) {
      log.warn(`[link-meta] ${host}: page not read (${reasonOf(e)})`)
    }
    const imageUrl = target.customImage ? null : (meta?.image ?? (hints?.imageUrl || null))
    const [imagePath, faviconPath] = await Promise.all([
      imageUrl ? this.download(imageUrl, LINK_LIMITS.image, host) : null,
      // The icon does not depend on the page: a site that turned the page away (429, a bot check) still serves its
      // /favicon.ico, so the tile gets its icon anyway.
      this.firstIcon(iconCandidates(meta?.icons ?? [], pageUrl ?? new URL(target.url)), host)
    ])
    const found: LinkMetaFound | null =
      meta || imagePath || faviconPath
        ? {
            title: meta?.title ?? '',
            description: meta?.description ?? '',
            siteName: meta?.siteName || null,
            faviconPath,
            imagePath
          }
        : null
    const applied = this.deps.enabled() ? this.deps.store.apply(id, target.url, found) : null
    if (!applied) {
      // Deleted, moved to another address or switched off meanwhile: what was downloaded goes.
      this.deps.files.remove(imagePath)
      this.deps.files.remove(faviconPath)
      return false
    }
    for (const path of applied.replaced) this.deps.files.remove(path)
    this.deps.changed()
    return !!meta
  }

  /** The page, asked again a limited number of times when the site says «later» (host only in the log). */
  private async fetchPage(url: string, host: string): ReturnType<typeof safeFetch> {
    const sleep = this.deps.sleep ?? wait
    for (let attempt = 0; ; attempt++) {
      try {
        return await safeFetch(this.deps.transport, url, {
          maxBytes: LINK_LIMITS.html,
          accept: (t) => HTML_TYPES.has(t),
          acceptHeader: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1'
        })
      } catch (e) {
        const delay = RETRY_DELAYS_MS[attempt]
        if (delay === undefined || !(e instanceof FetchRefused) || !RETRY_REASONS.has(e.reason))
          throw e
        log.info(`[link-meta] ${host}: ${e.reason}, again in ${delay} ms`)
        await sleep(delay)
        if (!this.deps.enabled()) throw new FetchRefused('disabled')
      }
    }
  }

  private async firstIcon(urls: string[], host: string): Promise<string | null> {
    for (const url of urls) {
      const path = await this.download(url, LINK_LIMITS.icon, host)
      if (path) return path
    }
    return null
  }

  /** A picture into <data>/files: only PNG, JPEG, GIF, WebP or ICO by its real bytes (never SVG or HTML). */
  private async download(url: string, maxBytes: number, host: string): Promise<string | null> {
    if (!this.deps.enabled()) return null
    try {
      const res = await safeFetch(this.deps.transport, url, {
        maxBytes,
        accept: (t) => IMAGE_TYPES.has(t) || t === '',
        acceptHeader: 'image/avif;q=0,image/webp,image/png,image/jpeg,image/*;q=0.8'
      })
      const kind = imageKind(res.body)
      if (!kind) throw new FetchRefused('not an image')
      const stored = await this.deps.files.import({
        kind: 'bytes',
        name: `link${kind.ext}`,
        mime: kind.mime,
        data: new Uint8Array(res.body)
      })
      return stored.path
    } catch (e) {
      log.warn(`[link-meta] ${host}: picture not read (${reasonOf(e)})`)
      return null
    }
  }
}

/** A short reason without the address (Node's messages may carry the whole URL). */
function reasonOf(e: unknown): string {
  if (e instanceof FetchRefused) return e.reason
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : e instanceof Error ? e.name : 'error'
}

export { PAGE_TEXT_MAX }
