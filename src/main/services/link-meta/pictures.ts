/**
 * A bookmark's pictures into <data>/files: the preview and the favicon. Only PNG, JPEG, GIF, WebP or ICO by their
 * real bytes are stored. An SVG icon is never stored or shown (it can carry scripts): when it is the site's only
 * icon, the rasterizer port draws it into a PNG and that PNG is stored. Every request goes through safeFetch.
 */
import type { FileSource } from '@shared/domain/designs'
import { log } from '../../core/logger'
import { imageKind, looksLikeSvg } from './parse-meta'
import { FetchRefused, reasonOf, safeFetch, type LinkTransport } from './safe-fetch'

/** Response caps: a preview picture, a favicon (an SVG one too: the rasterizer refuses more). */
export const PICTURE_LIMITS = { image: 2 * 1024 * 1024, icon: 512 * 1024 }

/**
 * Draws an SVG into a small PNG somewhere it cannot do anything (system/svg-rasterizer.ts: a locked-down hidden
 * window, one at a time). null — not drawn (too big, broken, empty, too slow); the reason is logged without the
 * address. Unit tests pass a fake.
 */
export interface SvgRasterizer {
  toPng(svg: Uint8Array): Promise<Buffer | null>
}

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
const SVG_TYPE = 'image/svg+xml'

export interface PictureDeps {
  transport: LinkTransport
  files: { import(source: FileSource): Promise<{ path: string }> }
  enabled: () => boolean
  /** Absent — SVG icons are skipped. */
  rasterize?: SvgRasterizer
}

export class PictureFetcher {
  constructor(private readonly deps: PictureDeps) {}

  /** The preview picture (og:image): raster only. */
  preview(url: string, host: string): Promise<string | null> {
    return this.download(url, PICTURE_LIMITS.image, host, false)
  }

  /** The first icon of `urls` that gives a picture (iconCandidates: raster ones, an SVG, /favicon.ico). */
  async icon(urls: string[], host: string): Promise<string | null> {
    for (const url of urls) {
      const path = await this.download(url, PICTURE_LIMITS.icon, host, true)
      if (path) return path
    }
    return null
  }

  private async download(
    url: string,
    maxBytes: number,
    host: string,
    svgOk: boolean
  ): Promise<string | null> {
    if (!this.deps.enabled()) return null
    const rasterize = svgOk ? this.deps.rasterize : undefined
    try {
      const res = await safeFetch(this.deps.transport, url, {
        maxBytes,
        accept: (t) => IMAGE_TYPES.has(t) || t === '' || (!!rasterize && t === SVG_TYPE),
        acceptHeader: rasterize
          ? 'image/avif;q=0,image/webp,image/png,image/jpeg,image/svg+xml;q=0.7,image/*;q=0.8'
          : 'image/avif;q=0,image/webp,image/png,image/jpeg,image/*;q=0.8'
      })
      let kind = imageKind(res.body)
      let data: Uint8Array = res.body
      if (!kind && rasterize && looksLikeSvg(res.body)) {
        // What the SVG draws, as a PNG: the SVG itself goes nowhere.
        const png = await rasterize.toPng(res.body)
        kind = png && imageKind(png)?.ext === '.png' ? imageKind(png) : null
        if (!png || !kind) throw new FetchRefused('svg not drawn')
        data = png
      }
      if (!kind) throw new FetchRefused('not an image')
      const stored = await this.deps.files.import({
        kind: 'bytes',
        name: `link${kind.ext}`,
        mime: kind.mime,
        data: new Uint8Array(data)
      })
      return stored.path
    } catch (e) {
      log.warn(`[link-meta] ${host}: picture not read (${reasonOf(e)})`)
      return null
    }
  }
}
