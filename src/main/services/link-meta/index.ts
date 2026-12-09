/**
 * «Підтягувати дані сайтів»: a bookmark's title, description, site name, favicon and preview picture, read from
 * the site itself in the background (the same request as opening the page). Pictures are downloaded into
 * <data>/files — the app never shows remote images. Off in Settings — not a single request. Failures are quiet for
 * the person; the log gets the host and a short reason, never the full address or the page's text.
 *
 * Icons get a second chance: once per start a few bookmarks without one (not checked in the last week) are read
 * again, and «Оновити іконки» in Settings reads all of them now.
 */
import type { FileSource } from '@shared/domain/designs'
import { hostOf } from '@shared/url'
import { log } from '../../core/logger'
import { DAY_MS, UserError } from '../../core/util'
import { decodeHtml, iconCandidates, parseMeta, PAGE_TEXT_MAX, type PageMeta } from './parse-meta'
import { PictureFetcher, PICTURE_LIMITS, type SvgRasterizer } from './pictures'
import { FetchRefused, reasonOf, safeFetch, type LinkTransport } from './safe-fetch'

export { nodeTransport } from './node-transport'
export type { LinkTransport } from './safe-fetch'
export type { SvgRasterizer } from './pictures'

/** Response caps: a page's HTML, a preview picture, a favicon. */
export const LINK_LIMITS = { html: 1.5 * 1024 * 1024, ...PICTURE_LIMITS }
/** Sites read at the same time (an import of 300 links goes two by two; the icon passes too). */
const CONCURRENCY = 2

/**
 * Bookmarks without an icon: `perStart` of them at each start, each at most once in `everyMs` (a site that never
 * gives an icon is not asked every day); «Оновити іконки» reads up to `manual` at once, the longest unchecked first.
 */
export const ICON_PASS = { perStart: 20, everyMs: 7 * DAY_MS, manual: 50 }

/**
 * A site that answers «try later» (429, 503), «accepted, come back» (202) is asked again, twice, with a growing pause:
 * the same polite client, never a hammer. Everything else (403, 404, 5xx…) is a final answer.
 */
export const RETRY_DELAYS_MS = [1500, 4000]
const RETRY_REASONS = new Set(['status 429', 'status 503', 'status 202'])
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const HTML_TYPES = new Set(['text/html', 'application/xhtml+xml'])

/** What the page itself said when it was saved (the extension reads it): used when the site can't be read. */
export interface LinkHints {
  imageUrl?: string
}

/** The bookmark as the reader needs it; null — gone or in the trash. */
export interface LinkMetaTarget {
  url: string
  /** The person chose the picture: the site's one is not even downloaded. */
  customImage?: boolean
  /** Already has a preview picture / an icon (the icon passes skip what is there). */
  hasImage?: boolean
  hasIcon?: boolean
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
  /**
   * Live bookmarks with a web address and no icon, the longest unchecked first (never read — first). With
   * `checkedBefore` — only those whose site was last read before that time.
   */
  iconless(limit: number, checkedBefore: number | null): string[]
}

/** «Оновити іконки»: icons found among the bookmarks checked; `more` — there are more than one press reads. */
export interface IconPassResult {
  found: number
  checked: number
  more: boolean
}

export interface LinkMetaDeps {
  store: LinkMetaStore
  files: {
    import(source: FileSource): Promise<{ path: string }>
    remove(path: string | null | undefined): void
  }
  transport: LinkTransport
  /** Draws an SVG-only site's icon into a PNG; absent — such sites keep the letter. */
  rasterize?: SvgRasterizer
  /** «Підтягувати дані сайтів», read at the moment of each request. */
  enabled: () => boolean
  /** Waits between retries (tests pass an instant one). */
  sleep?: (ms: number) => Promise<void>
  /** The bookmark list changed (data:changed). */
  changed: () => void
}

/** One read: the page gave its data / the bookmark has an icon now. */
interface ReadResult {
  page: boolean
  icon: boolean
}
const NOTHING: ReadResult = { page: false, icon: false }

interface Job {
  hints?: LinkHints
  /** An icon pass: a preview picture the bookmark has is not downloaded again. */
  iconsOnly: boolean
  waiters: ((result: ReadResult) => void)[]
}

export class LinkMetaService {
  private readonly queue = new Map<string, Job>()
  private readonly inFlight = new Map<string, Promise<ReadResult>>()
  private readonly pictures: PictureFetcher
  private running = 0
  private muted = 0

  constructor(private readonly deps: LinkMetaDeps) {
    this.pictures = new PictureFetcher(deps)
  }

  /** Reads the bookmark's site in the background (new or changed address). Off in Settings or muted — nothing. */
  schedule(id: string, hints?: LinkHints): void {
    if (!this.deps.enabled() || this.muted > 0) return
    void this.enqueue(id, hints, false)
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
    this.requireEnabled()
    const target = this.deps.store.target(id)
    if (!target || !/^https?:\/\//i.test(target.url))
      throw new UserError('У закладки немає посилання на сайт.')
    const queued = this.queue.get(id)
    this.queue.delete(id)
    const result = await this.run(id, queued?.hints, false)
    for (const done of queued?.waiters ?? []) done(result)
    return result.page
  }

  /**
   * At start: up to ICON_PASS.perStart bookmarks without an icon whose site was not read in the last week, in the
   * background, the same polite queue. Returns how many were queued.
   */
  backfillIcons(at = Date.now()): number {
    if (!this.deps.enabled() || this.muted > 0) return 0
    const ids = this.deps.store.iconless(ICON_PASS.perStart, at - ICON_PASS.everyMs)
    for (const id of ids) void this.enqueue(id, undefined, true)
    if (ids.length) log.info(`[link-meta] icons: ${ids.length} bookmarks to check`)
    return ids.length
  }

  /** «Оновити іконки»: bookmarks without an icon, read now (whenever they were checked), waited for. */
  async refreshIcons(): Promise<IconPassResult> {
    this.requireEnabled()
    const ids = this.deps.store.iconless(ICON_PASS.manual + 1, null)
    const batch = ids.slice(0, ICON_PASS.manual)
    const results = await Promise.all(batch.map((id) => this.enqueue(id, undefined, true)))
    return {
      found: results.filter((r) => r.icon).length,
      checked: batch.length,
      more: ids.length > batch.length
    }
  }

  /** Waits for everything queued (tests). */
  async idle(): Promise<void> {
    while (this.queue.size || this.inFlight.size) await Promise.all([...this.inFlight.values()])
  }

  private requireEnabled(): void {
    if (!this.deps.enabled())
      throw new UserError('Увімкніть «Підтягувати дані сайтів» у Налаштуваннях → Закладки.')
  }

  /** Into the queue (a bookmark already there is read once, as a full read if any caller wants one). */
  private enqueue(id: string, hints: LinkHints | undefined, iconsOnly: boolean): Promise<ReadResult> {
    return new Promise((resolve) => {
      const job = this.queue.get(id)
      if (job) {
        job.iconsOnly &&= iconsOnly
        job.hints ??= hints
        job.waiters.push(resolve)
      } else this.queue.set(id, { hints, iconsOnly, waiters: [resolve] })
      this.pump()
    })
  }

  private pump(): void {
    while (this.running < CONCURRENCY && this.queue.size) {
      const [id, job] = this.queue.entries().next().value as [string, Job]
      this.queue.delete(id)
      this.running++
      void this.run(id, job.hints, job.iconsOnly)
        .then((result) => job.waiters.forEach((done) => done(result)))
        .finally(() => {
          this.running--
          this.pump()
        })
    }
  }

  /** Never rejects: a failure is logged and counts as nothing found. */
  private run(id: string, hints: LinkHints | undefined, iconsOnly: boolean): Promise<ReadResult> {
    const pending = this.inFlight.get(id)
    if (pending) return pending
    const job = this.read(id, hints, iconsOnly)
      .catch((e: unknown) => {
        log.error(`[link-meta] read failed (${reasonOf(e)})`)
        return NOTHING
      })
      .finally(() => this.inFlight.delete(id))
    this.inFlight.set(id, job)
    return job
  }

  private async read(
    id: string,
    hints: LinkHints | undefined,
    iconsOnly: boolean
  ): Promise<ReadResult> {
    const target = this.deps.store.target(id)
    if (!target || !this.deps.enabled() || !/^https?:\/\//i.test(target.url)) return NOTHING
    // Found meanwhile (two passes, a «Оновити дані сайту»): nothing to look for.
    if (iconsOnly && target.hasIcon) return { page: false, icon: true }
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
    const keepImage = target.customImage || (iconsOnly && target.hasImage)
    const imageUrl = keepImage ? null : (meta?.image ?? (hints?.imageUrl || null))
    const [imagePath, faviconPath] = await Promise.all([
      imageUrl ? this.pictures.preview(imageUrl, host) : null,
      // The icon does not depend on the page: a site that turned the page away (429, a bot check) still serves its
      // /favicon.ico, so the tile gets its icon anyway.
      this.pictures.icon(iconCandidates(meta?.icons ?? [], pageUrl ?? new URL(target.url)), host)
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
      return NOTHING
    }
    for (const path of applied.replaced) this.deps.files.remove(path)
    this.deps.changed()
    return { page: !!meta, icon: !!faviconPath }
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
}

export { PAGE_TEXT_MAX }
