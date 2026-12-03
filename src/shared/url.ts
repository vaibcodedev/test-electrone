const HAS_SCHEME = /^[a-z][\w+.-]*:\/\//i

/**
 * «github.com» from «https://www.github.com/x» or «www.github.com/x» (an address saved without a scheme
 * is read as https); undefined for anything that isn't a URL.
 */
export function hostOf(url: string): string | undefined {
  const text = url.trim()
  if (!text) return undefined
  try {
    return (
      new URL(HAS_SCHEME.test(text) ? text : `https://${text}`).hostname.replace(/^www\./, '') ||
      undefined
    )
  } catch {
    return undefined
  }
}

/** Query parameters that only say where a click came from: dropped from saved links (the hash stays). */
const TRACKING_PARAM = /^(utm_[a-z0-9_]+|fbclid|gclid)$/i

/**
 * A link as a bookmark keeps it: trimmed, http(s) only (an address typed without a scheme is read as https), the
 * host lower-cased, tracking parameters (utm_*, fbclid, gclid) removed, the hash kept. null — not a web link.
 */
export function normalizeLinkUrl(raw: string): string | null {
  const text = raw.trim()
  if (!text || /\s/.test(text)) return null
  let u: URL
  try {
    u = new URL(HAS_SCHEME.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  // A real host: a dot and a 2+ letter TLD (any script), localhost or an IP — «https://lol» is not a link.
  const host = u.hostname
  if (
    !/^([\p{L}\p{N}_-]+\.)+(\p{L}{2,}|xn--[a-z0-9-]+)$/u.test(host) &&
    host !== 'localhost' &&
    !/^\d{1,3}(\.\d{1,3}){3}$/.test(host) &&
    !host.startsWith('[')
  )
    return null
  if (u.username || u.password) return null
  // Raw segments, not URLSearchParams: re-encoding the rest («%20» → «+», «,» → «%2C») could break the page.
  if (u.search) {
    const kept = u.search
      .slice(1)
      .split('&')
      .filter((p) => p && !TRACKING_PARAM.test(p.split('=')[0]))
    u.search = kept.length ? `?${kept.join('&')}` : ''
  }
  return u.toString()
}

/**
 * The key two saved links are compared by (duplicates): http and https, «www.», a trailing slash and the order of
 * the query parameters don't make a different page. The hash does (an anchor in long docs).
 */
export function linkKey(url: string): string | null {
  const norm = normalizeLinkUrl(url)
  if (!norm) return null
  const u = new URL(norm)
  const host = u.hostname.replace(/^www\./, '')
  const port = u.port && !['80', '443'].includes(u.port) ? `:${u.port}` : ''
  const params = [...u.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b))
  const query = params.length ? `?${new URLSearchParams(params).toString()}` : ''
  const path = u.pathname.replace(/\/+$/, '') || ''
  return `${host}${port}${path}${query}${u.hash}`
}
