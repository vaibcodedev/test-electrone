/**
 * The real transport: Electron's net (the system proxy applies) to the two fixed addresses only (the NBU's with a date
 * for a past day). No cookies, no redirects, no header about the person — a plain GET of a public list; at most
 * `RATES_MAX_BYTES` read.
 */
import { nbuDayUrl, RATES_URL } from './sources'
import { RatesNetworkError, type RatesTransport } from './transport'

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>

/** Both lists are a few kilobytes (about a hundred pairs): 512 KB is room many times over. */
export const RATES_MAX_BYTES = 512 * 1024

/** A request never hangs longer than this. */
export const RATES_TIMEOUT_MS = 15_000

async function readCapped(res: Response): Promise<string> {
  const declared = Number(res.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > RATES_MAX_BYTES)
    throw new RatesNetworkError('answer too large')
  if (!res.body) return ''
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > RATES_MAX_BYTES) {
      await reader.cancel()
      throw new RatesNetworkError('answer too large')
    }
    parts.push(value)
  }
  return Buffer.concat(parts).toString('utf8')
}

export function netRatesTransport(fetchFn: FetchFn): RatesTransport {
  return async (source, signal, day) => {
    // A past day is asked of the NBU only (monobank keeps no history).
    if (day !== undefined && source !== 'nbu')
      throw new RatesNetworkError('no history at this source')
    const url = day === undefined ? RATES_URL[source] : nbuDayUrl(day)
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(RATES_TIMEOUT_MS)])
    let res: Response
    try {
      res = await fetchFn(url, {
        headers: { accept: 'application/json' },
        credentials: 'omit',
        redirect: 'error',
        signal: timeout
      })
    } catch (e) {
      throw new RatesNetworkError(e instanceof Error ? e.message : String(e))
    }
    if (!res.ok) {
      void res.body?.cancel()
      return { status: res.status, body: null }
    }
    try {
      return { status: res.status, body: JSON.parse(await readCapped(res)) as unknown }
    } catch (e) {
      if (e instanceof RatesNetworkError) throw e
      throw new RatesNetworkError(e instanceof Error ? e.message : String(e))
    }
  }
}
