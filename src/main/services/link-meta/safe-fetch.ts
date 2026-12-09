/**
 * One GET of a public web page or picture for «Підтягувати дані сайтів», on a transport that can be swapped
 * (Node http in the app, a stub in tests and e2e). Every hop — the first request and each redirect — is checked by
 * url-guard against the address the connection really goes to: the host is resolved here, every address must be
 * public, and the transport connects to that very address (no second DNS answer can point it at the local network).
 */
import { isIP } from 'net'
import { isBlockedAddress, urlRefusal } from './url-guard'

export interface LinkResponse {
  status: number
  /** Lower-case header names. */
  headers: Record<string, string | undefined>
  /** Decompressed, at most `maxBytes`. Empty for a redirect. */
  body: Buffer
}

export interface LinkTransport {
  /** Every address of a host name. */
  resolve(hostname: string, signal: AbortSignal): Promise<string[]>
  /**
   * One request for `url`, connected to `address` (TLS still checks the certificate against the URL's host).
   * Rejects with `FetchRefused('size')` past `maxBytes`; never follows redirects, never sends or keeps cookies.
   */
  get(
    url: URL,
    address: string,
    opts: { signal: AbortSignal; maxBytes: number; headers: Record<string, string> }
  ): Promise<LinkResponse>
}

/** A request that was not made or not finished on purpose; `reason` is short and has no URL in it (the log). */
export class FetchRefused extends Error {
  constructor(readonly reason: string) {
    super(`refused: ${reason}`)
  }
}

/** A short reason without the address for the log (Node's messages may carry the whole URL). */
export function reasonOf(e: unknown): string {
  if (e instanceof FetchRefused) return e.reason
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : e instanceof Error ? e.name : 'error'
}

export interface SafeFetchOptions {
  maxBytes: number
  /** The media type (lower case, no parameters) is acceptable. */
  accept: (type: string) => boolean
  acceptHeader: string
  timeoutMs?: number
  maxRedirects?: number
  /** Cancels from outside (the setting was switched off, the app quits). */
  signal?: AbortSignal
}

export interface SafeFetchResult {
  /** Where the body came from after the redirects (relative links resolve against it). */
  url: URL
  contentType: string
  body: Buffer
}

/** No app, project or person in it: a generic link-preview client. */
export const USER_AGENT = 'Mozilla/5.0 (compatible; LinkPreview/1.0)'
export const TIMEOUT_MS = 8000
export const MAX_REDIRECTS = 5
const REDIRECT = new Set([301, 302, 303, 307, 308])

/** Rejects as soon as `signal` aborts, even when `p` itself ignores it. */
function untilAbort<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new FetchRefused('timeout'))
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(new FetchRefused('timeout'))
    signal.addEventListener('abort', onAbort, { once: true })
    p.then(
      (v) => {
        signal.removeEventListener('abort', onAbort)
        resolve(v)
      },
      (e: unknown) => {
        signal.removeEventListener('abort', onAbort)
        reject(e instanceof Error ? e : new Error(String(e)))
      }
    )
  })
}

export async function safeFetch(
  transport: LinkTransport,
  rawUrl: string,
  o: SafeFetchOptions
): Promise<SafeFetchResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), o.timeoutMs ?? TIMEOUT_MS)
  const outer = (): void => controller.abort()
  o.signal?.addEventListener('abort', outer, { once: true })
  const signal = controller.signal
  try {
    let url: URL
    try {
      url = new URL(rawUrl)
    } catch {
      throw new FetchRefused('url')
    }
    for (let hop = 0; ; hop++) {
      const refusal = urlRefusal(url)
      if (refusal) throw new FetchRefused(refusal)
      const host = url.hostname.replace(/^\[|\]$/g, '')
      let address = host
      if (!isIP(host)) {
        const all = await untilAbort(transport.resolve(host, signal), signal)
        if (!all.length) throw new FetchRefused('dns')
        // One private answer is enough to refuse: a name that points at both is not to be trusted.
        if (all.some(isBlockedAddress)) throw new FetchRefused('address')
        address = all[0]
      }
      const res = await untilAbort(
        transport.get(url, address, {
          signal,
          maxBytes: o.maxBytes,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: o.acceptHeader,
            'Accept-Encoding': 'gzip, deflate, br'
          }
        }),
        signal
      )
      if (REDIRECT.has(res.status)) {
        const location = res.headers.location
        if (!location) throw new FetchRefused('redirect')
        if (hop >= (o.maxRedirects ?? MAX_REDIRECTS)) throw new FetchRefused('redirects')
        try {
          url = new URL(location, url)
        } catch {
          throw new FetchRefused('redirect')
        }
        continue
      }
      if (res.status < 200 || res.status >= 300) throw new FetchRefused(`status ${res.status}`)
      const contentType = res.headers['content-type'] ?? ''
      const type = contentType.split(';')[0].trim().toLowerCase()
      if (!o.accept(type)) throw new FetchRefused('type')
      if (res.body.byteLength > o.maxBytes) throw new FetchRefused('size')
      return { url, contentType, body: res.body }
    }
  } finally {
    clearTimeout(timer)
    o.signal?.removeEventListener('abort', outer)
  }
}
