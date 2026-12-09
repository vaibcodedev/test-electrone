import { log } from '../../core/logger'
import { FetchRefused, safeFetch, type LinkTransport, type SafeFetchResult } from './safe-fetch'

/** A page's HTML cap. */
export const PAGE_MAX_BYTES = 1.5 * 1024 * 1024

/**
 * A site that answers «try later» (429, 503), «accepted, come back» (202) is asked again, twice, with a growing pause:
 * the same polite client, never a hammer. Everything else (403, 404, 5xx…) is a final answer.
 */
export const RETRY_DELAYS_MS = [1500, 4000]
const RETRY_REASONS = new Set(['status 429', 'status 503', 'status 202'])
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const HTML_TYPES = new Set(['text/html', 'application/xhtml+xml'])

/** The page, asked again a limited number of times when the site says «later» (host only in the log). */
export async function fetchPage(
  deps: { transport: LinkTransport; enabled: () => boolean; sleep?: (ms: number) => Promise<void> },
  url: string,
  host: string
): Promise<SafeFetchResult> {
  const sleep = deps.sleep ?? wait
  for (let attempt = 0; ; attempt++) {
    try {
      return await safeFetch(deps.transport, url, {
        maxBytes: PAGE_MAX_BYTES,
        accept: (t) => HTML_TYPES.has(t),
        acceptHeader: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1'
      })
    } catch (e) {
      const delay = RETRY_DELAYS_MS[attempt]
      if (delay === undefined || !(e instanceof FetchRefused) || !RETRY_REASONS.has(e.reason))
        throw e
      log.info(`[link-meta] ${host}: ${e.reason}, again in ${delay} ms`)
      await sleep(delay)
      if (!deps.enabled()) throw new FetchRefused('disabled')
    }
  }
}
