/**
 * The HTTP clients of the phone protocol over a fetch-like port: Vault passes Electron's net (or a fake), the phone
 * app passes the browser's `fetch`, tests pass the Worker's handler. Errors never carry a token or a key.
 */
import { openSnapshot, type SealedSnapshot } from './crypto'
import type { PairingPayload } from './pairing'
import {
  chunkRoute,
  commitRoute,
  ROUTES,
  type BeginRequest,
  type ClaimRequest,
  type CurrentSnapshot,
  type OwnerStatus,
  type PhoneErrorCode,
  type ReaderRequest
} from './protocol'
import { parseSnapshot, type PhoneSnapshot } from './snapshot'

export interface PhoneFetchInit {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  headers: Record<string, string>
  body?: string
  signal?: AbortSignal
}

/** The slice of `fetch` the clients use. */
export type PhoneFetch = (
  url: string,
  init: PhoneFetchInit
) => Promise<{ status: number; text(): Promise<string> }>

/** The Worker answered with an error (`code` from its JSON, or null when the body was not ours). */
export class PhoneHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: PhoneErrorCode | null
  ) {
    super(`phone storage answered ${status}${code ? ` (${code})` : ''}`)
    this.name = 'PhoneHttpError'
  }
}

/** No answer at all: offline, DNS, timeout. */
export class PhoneNetworkError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'PhoneNetworkError'
  }
}

/** The answer came but makes no sense (not JSON, a damaged or foreign snapshot). */
export class PhoneDataError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'PhoneDataError'
  }
}

async function call(
  fetchFn: PhoneFetch,
  origin: string,
  path: string,
  token: string,
  init: { method: PhoneFetchInit['method']; json?: unknown; text?: string; signal?: AbortSignal }
): Promise<string> {
  const headers: Record<string, string> = { authorization: `Bearer ${token}` }
  let body: string | undefined
  if (init.json !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(init.json)
  } else if (init.text !== undefined) {
    headers['content-type'] = 'text/plain'
    body = init.text
  }
  let res: Awaited<ReturnType<PhoneFetch>>
  try {
    res = await fetchFn(`${origin}${path}`, {
      method: init.method,
      headers,
      body,
      signal: init.signal
    })
  } catch (e) {
    throw new PhoneNetworkError(e instanceof Error ? e.name : 'fetch failed')
  }
  const text = await res.text().catch(() => '')
  if (res.status >= 200 && res.status < 300) return text
  let code: PhoneErrorCode | null = null
  try {
    const parsed = JSON.parse(text) as { error?: unknown }
    if (typeof parsed.error === 'string') code = parsed.error as PhoneErrorCode
  } catch {
    // Not ours (a proxy page, Cloudflare's own error): the status says enough.
  }
  throw new PhoneHttpError(res.status, code)
}

function json<T>(text: string): T {
  try {
    return JSON.parse(text) as T
  } catch {
    throw new PhoneDataError('not json')
  }
}

/** Vault's side: everything the owner key may do. */
export class PhoneWriter {
  constructor(
    private readonly fetchFn: PhoneFetch,
    private readonly origin: string,
    private readonly ownerKey: string,
    private readonly installId: string,
    private readonly signal?: AbortSignal
  ) {}

  private req(
    path: string,
    init: { method: PhoneFetchInit['method']; json?: unknown; text?: string }
  ): Promise<string> {
    return call(this.fetchFn, this.origin, path, this.ownerKey, { ...init, signal: this.signal })
  }

  async status(): Promise<OwnerStatus> {
    return json<OwnerStatus>(await this.req(ROUTES.status, { method: 'GET' }))
  }

  /** Makes this installation the writer; another one there already — PhoneHttpError 409 unless `takeover`. */
  async claim(takeover: boolean): Promise<OwnerStatus> {
    const body: ClaimRequest = { installId: this.installId, takeover }
    return json<OwnerStatus>(await this.req(ROUTES.claim, { method: 'POST', json: body }))
  }

  async setReader(hash: string | null): Promise<void> {
    const body: ReaderRequest = { installId: this.installId, hash }
    await this.req(ROUTES.reader, { method: 'PUT', json: body })
  }

  /** Uploads every chunk, then commits: readers switch to it at once and never see a half. */
  async publish(sealed: SealedSnapshot): Promise<void> {
    const begin: BeginRequest = {
      installId: this.installId,
      id: sealed.id,
      chunks: sealed.chunks.length
    }
    await this.req(ROUTES.snapshots, { method: 'POST', json: begin })
    for (let i = 0; i < sealed.chunks.length; i++)
      await this.req(chunkRoute(sealed.id, i), { method: 'PUT', text: sealed.chunks[i] })
    await this.req(commitRoute(sealed.id), {
      method: 'POST',
      json: { installId: this.installId }
    })
  }

  /** Removes everything stored at the address: snapshots, the reader, the writer. */
  async wipe(): Promise<void> {
    await this.req(ROUTES.data, { method: 'DELETE' })
  }
}

export interface LoadedSnapshot {
  meta: CurrentSnapshot
  snapshot: PhoneSnapshot
  /** The ciphertext as downloaded: what the phone caches. */
  chunks: string[]
}

/** The data key as text (from the pairing code) or already imported (importDataKey). */
export type ReaderPairing = Pick<PairingPayload, 'url' | 'read'> & { key: string | CryptoKey }

/** Decrypts and checks downloaded or cached chunks. */
export async function readSnapshot(
  id: string,
  chunks: string[],
  key: string | CryptoKey
): Promise<PhoneSnapshot> {
  const snapshot = parseSnapshot(await openSnapshot(id, chunks, key))
  if (!snapshot) throw new PhoneDataError('unknown snapshot format')
  return snapshot
}

/** The phone's side: the read token and the data key from the pairing code. */
export class PhoneReader {
  constructor(
    private readonly fetchFn: PhoneFetch,
    private readonly pairing: ReaderPairing
  ) {}

  private req(path: string, signal?: AbortSignal): Promise<string> {
    return call(this.fetchFn, this.pairing.url, path, this.pairing.read, { method: 'GET', signal })
  }

  /** What is published now; null — nothing yet. 401 — the phone was disconnected (PhoneHttpError). */
  async current(signal?: AbortSignal): Promise<CurrentSnapshot | null> {
    try {
      return json<CurrentSnapshot>(await this.req(ROUTES.current, signal))
    } catch (e) {
      if (e instanceof PhoneHttpError && e.status === 404) return null
      throw e
    }
  }

  /**
   * Downloads, decrypts and checks the current snapshot. `known` — the id the phone already has: null comes back
   * when nothing changed. A snapshot replaced while downloading (404 on a chunk) is fetched again once.
   */
  async load(known: string | null = null, signal?: AbortSignal): Promise<LoadedSnapshot | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const meta = await this.current(signal)
      if (!meta || meta.id === known) return null
      const chunks: string[] = []
      try {
        for (let i = 0; i < meta.chunks; i++)
          chunks.push(await this.req(chunkRoute(meta.id, i), signal))
      } catch (e) {
        if (attempt === 0 && e instanceof PhoneHttpError && e.status === 404) continue
        throw e
      }
      const snapshot = await readSnapshot(meta.id, chunks, this.pairing.key)
      return { meta, snapshot, chunks }
    }
    throw new PhoneDataError('snapshot keeps changing')
  }
}
