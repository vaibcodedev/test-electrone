/**
 * The real transport: Electron's net.fetch (the system proxy applies, like the AI requests) to api.telegram.org
 * only. No cookies are sent: the bot API needs none, and `credentials: 'omit'` keeps the session's out.
 */
import {
  fileUrl,
  methodUrl,
  TelegramFileTooLarge,
  TelegramNetworkError,
  type TelegramReply,
  type TelegramTransport
} from './transport'

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>

/** The reason without the address: fetch errors may quote the URL, and it holds the token. */
function reasonOf(e: unknown): string {
  if (e instanceof Error && e.name === 'AbortError') return 'aborted'
  return e instanceof Error ? e.message : String(e)
}

async function readCapped(res: Response, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const declared = Number(res.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > maxBytes) throw new TelegramFileTooLarge()
  if (!res.body) return new Uint8Array(0)
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      throw new TelegramFileTooLarge()
    }
    parts.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.byteLength
  }
  return out
}

export function netTransport(fetchFn: FetchFn): TelegramTransport {
  return {
    async call(token, method, params, signal): Promise<TelegramReply> {
      let res: Response
      try {
        res = await fetchFn(methodUrl(token, method), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(params),
          credentials: 'omit',
          redirect: 'error',
          signal
        })
      } catch (e) {
        if (signal.aborted) throw e
        throw new TelegramNetworkError(reasonOf(e))
      }
      try {
        // An envelope is a few kilobytes; 100 updates with long texts stay well under 2 MB.
        const bytes = await readCapped(res, 2 * 1024 * 1024)
        return { status: res.status, body: JSON.parse(new TextDecoder().decode(bytes)) }
      } catch (e) {
        if (signal.aborted) throw e
        throw new TelegramNetworkError(`HTTP ${res.status}: ${reasonOf(e)}`)
      }
    },

    async download(token, filePath, maxBytes, signal): Promise<Uint8Array<ArrayBuffer>> {
      let res: Response
      try {
        res = await fetchFn(fileUrl(token, filePath), {
          credentials: 'omit',
          redirect: 'error',
          signal
        })
      } catch (e) {
        if (signal.aborted) throw e
        throw new TelegramNetworkError(reasonOf(e))
      }
      if (!res.ok) throw new TelegramNetworkError(`file HTTP ${res.status}`)
      try {
        return await readCapped(res, maxBytes)
      } catch (e) {
        if (e instanceof TelegramFileTooLarge || signal.aborted) throw e
        throw new TelegramNetworkError(reasonOf(e))
      }
    }
  }
}
