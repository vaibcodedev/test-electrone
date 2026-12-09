/**
 * What a page says about itself, read from its HTML as text: <title>, Open Graph / Twitter / description meta
 * tags, <link rel=icon>, <base href>. A small tolerant scanner — no DOM, no scripts run, nothing evaluated; broken
 * markup gives fewer fields, never an error. Text comes out without tags and entities, on one line, clipped.
 */

export interface PageIcon {
  url: string
  /** The larger side from `sizes` («180x180»); 0 — unknown. */
  size: number
  apple: boolean
  /** Declared as SVG (type or file name): tried after the raster ones and drawn into a PNG, never stored as is. */
  svg: boolean
}

export interface PageMeta {
  title: string
  description: string
  siteName: string
  /** Absolute http(s) URL of the preview picture. */
  image: string | null
  icons: PageIcon[]
}

/** Text limits: longer is clipped (a record's own limits are applied again when it is written). */
export const PAGE_TEXT_MAX = { title: 200, description: 2000, siteName: 100 } as const

/** Only the head matters; a page without </head> is scanned this far. */
const SCAN_MAX = 512 * 1024

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: '’',
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  bdquo: '„',
  middot: '·',
  bull: '•',
  copy: '©',
  reg: '®',
  trade: '™',
  times: '×',
  euro: '€'
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code =
        name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1))
      // Control characters and lone surrogates are not text.
      if (
        !Number.isFinite(code) ||
        code < 32 ||
        code > 0x10ffff ||
        (code >= 0xd800 && code <= 0xdfff)
      )
        return ' '
      return String.fromCodePoint(code)
    }
    return NAMED[name.toLowerCase()] ?? whole
  })
}

/** Control and invisible direction characters (C0, C1, zero-width, bidi overrides, BOM) become spaces. */
function withoutControls(text: string): string {
  let out = ''
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0
    const hidden =
      c < 0x20 ||
      (c >= 0x7f && c <= 0x9f) ||
      (c >= 0x200b && c <= 0x200f) ||
      (c >= 0x2028 && c <= 0x202e) ||
      c === 0xfeff
    out += hidden ? ' ' : ch
  }
  return out
}

/** Tags and entities out, control characters out, whitespace collapsed, clipped to `max` characters. */
export function cleanText(raw: string, max: number): string {
  const text = withoutControls(decodeEntities(raw.replace(/<[^>]*>/g, ' ')))
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

const ATTR = /([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g

function attributes(source: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of source.matchAll(ATTR)) {
    const name = m[1].toLowerCase()
    if (!(name in out)) out[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '')
  }
  return out
}

/** An absolute http(s) URL, or null (data:, javascript:, broken). */
export function absoluteUrl(href: string | undefined, base: URL): string | null {
  const v = href?.trim()
  if (!v) return null
  try {
    const u = new URL(v, base)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

const sizeOf = (sizes: string | undefined): number =>
  Math.max(0, ...(sizes ?? '').split(/\s+/).map((s) => Number(/^(\d+)x(\d+)$/i.exec(s)?.[1] ?? 0)))

export function parseMeta(html: string, pageUrl: URL): PageMeta {
  const end = html.search(/<\/head\s*>/i)
  const head = (end >= 0 ? html.slice(0, end) : html.slice(0, SCAN_MAX))
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, '')

  let base = pageUrl
  const props: Record<string, string> = {}
  const links: Record<string, string>[] = []
  // Quoted values may hold «>» (a description with markup in it).
  for (const m of head.matchAll(/<(meta|link|base)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const tag = m[1].toLowerCase()
    const a = attributes(m[2])
    if (tag === 'base') {
      const href = absoluteUrl(a.href, pageUrl)
      if (href) base = new URL(href)
    } else if (tag === 'link') links.push(a)
    else {
      const key = (a.property ?? a.name ?? a.itemprop ?? '').toLowerCase()
      if (key && a.content !== undefined && !(key in props)) props[key] = a.content
    }
  }
  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(head)?.[1] ?? ''
  const first = (...keys: string[]): string => {
    for (const k of keys) if (props[k]?.trim()) return props[k]
    return ''
  }

  const image =
    absoluteUrl(
      first(
        'og:image:secure_url',
        'og:image',
        'og:image:url',
        'twitter:image',
        'twitter:image:src'
      ),
      base
    ) ??
    absoluteUrl(
      links.find((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes('image_src'))?.href,
      base
    )

  const icons: PageIcon[] = []
  for (const l of links) {
    const rel = (l.rel ?? '').toLowerCase().split(/\s+/)
    if (!rel.includes('icon') && !rel.some((r) => r.startsWith('apple-touch-icon'))) continue
    const url = absoluteUrl(l.href, base)
    if (!url) continue
    // An SVG is never stored (it can carry scripts): only a candidate, drawn into a PNG when nothing else is there.
    const svg =
      (l.type ?? '').toLowerCase().includes('svg') || /\.svgz?(?:[?#]|$)/i.test(l.href ?? '')
    const apple = rel.some((r) => r.startsWith('apple-touch-icon'))
    icons.push({ url, size: sizeOf(l.sizes) || (apple ? 180 : 0), apple, svg })
  }

  return {
    title: cleanText(first('og:title', 'twitter:title') || titleTag, PAGE_TEXT_MAX.title),
    description: cleanText(
      first('og:description', 'twitter:description', 'description'),
      PAGE_TEXT_MAX.description
    ),
    siteName: cleanText(first('og:site_name', 'application-name'), PAGE_TEXT_MAX.siteName),
    image,
    icons
  }
}

/**
 * Icons to try, best first: two raster ones (PNG, ICO, apple-touch) by size — near 64–256 px (sharp on a tile
 * without a huge file), then the unknown ones —, then one SVG (drawn into a PNG), then the site's /favicon.ico.
 */
export function iconCandidates(icons: PageIcon[], pageUrl: URL): string[] {
  const score = (i: PageIcon): number =>
    i.size === 0
      ? 1000
      : i.size >= 32 && i.size <= 256
        ? 256 - i.size
        : 2000 + Math.abs(i.size - 64)
  const ordered = [...icons].sort((a, b) => score(a) - score(b))
  const raster = ordered.filter((i) => !i.svg).map((i) => i.url)
  const svg = ordered.filter((i) => i.svg).map((i) => i.url)
  const fallback = new URL('/favicon.ico', pageUrl).toString()
  return [...new Set([...raster.slice(0, 2), ...svg.slice(0, 1), fallback])]
}

/**
 * The bytes are an SVG document: an optional XML declaration, comments and a plain DOCTYPE, then <svg. A DOCTYPE
 * with an internal subset (entities) and a gzip-ed .svgz are not: never drawn.
 */
export function looksLikeSvg(bytes: Uint8Array): boolean {
  // TextDecoder drops a leading BOM itself.
  const head = new TextDecoder('utf-8').decode(bytes.subarray(0, 4096))
  return /^\s*(?:<\?xml[^>]*\?>\s*)?(?:(?:<!--[\s\S]*?-->|<!DOCTYPE[^>[]*>)\s*)*<svg[\s>]/i.test(
    head
  )
}

/** The real kind of a downloaded picture by its first bytes; null — not one we keep (SVG, HTML, anything else). */
export function imageKind(bytes: Uint8Array): { mime: string; ext: string } | null {
  const b = bytes
  if (b.length < 12) return null
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return { mime: 'image/png', ext: '.png' }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg' }
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38)
    return { mime: 'image/gif', ext: '.gif' }
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  )
    return { mime: 'image/webp', ext: '.webp' }
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0)
    return { mime: 'image/x-icon', ext: '.ico' }
  return null
}

/** The page's text encoding: the header, then <meta charset>, then UTF-8. */
export function decodeHtml(body: Buffer, contentType: string): string {
  const declared =
    /charset\s*=\s*["']?([\w.:-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset\s*=\s*["']?([\w.:-]+)/i.exec(body.subarray(0, 4096).toString('latin1'))?.[1]
  try {
    return new TextDecoder(declared ?? 'utf-8').decode(body)
  } catch {
    return new TextDecoder('utf-8').decode(body)
  }
}
