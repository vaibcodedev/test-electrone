/**
 * Vault «Телефон» Worker: stores the encrypted snapshot Vault publishes and hands it to the paired phone; serves the
 * phone app from the assets folder. One owner per deployment: every write needs the owner key (the OWNER_KEY secret,
 * set by `npm run phone:setup`); reading needs the read token whose hash Vault registered. The Worker never sees a
 * data key or a plain record. Contract — src/shared/domain/phone/protocol.ts.
 */
import { sha256 } from '../../src/shared/domain/phone/crypto'
import {
  API_PREFIX,
  CHUNK_TEXT_MAX,
  INSTALL_ID_RE,
  MAX_CHUNKS,
  PHONE_PROTOCOL,
  ROUTES,
  SNAPSHOT_ID_RE,
  TOKEN_RE,
  type OwnerStatus
} from '../../src/shared/domain/phone/protocol'
import { fail, ok, secured, text } from './http'
import { PhoneStore, type D1Like } from './store'

export interface Env {
  DB: D1Like
  /** Static assets (the phone app); absent in unit tests. */
  ASSETS?: { fetch(request: Request): Promise<Response> }
  OWNER_KEY?: string
}

const JSON_MAX = 4096
const CHUNK_PATH = /^\/api\/v1\/snapshots\/([A-Za-z0-9_-]{22})\/chunks\/(\d{1,3})$/
const COMMIT_PATH = /^\/api\/v1\/snapshots\/([A-Za-z0-9_-]{22})\/commit$/
const B64URL = /^[A-Za-z0-9_-]+$/

/** Equal-length strings compared without an early exit. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function bearer(request: Request): string | null {
  const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') ?? '')
  return m ? m[1] : null
}

/** A body of at most `max` characters; null — bigger (or a declared length above it). */
async function body(request: Request, max: number): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? '0')
  if (declared > max * 4) return null
  const t = await request.text()
  return t.length > max ? null : t
}

async function jsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const t = await body(request, JSON_MAX)
  if (t === null) return null
  try {
    const v: unknown = JSON.parse(t)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const installIdOf = (b: Record<string, unknown> | null): string | null =>
  typeof b?.installId === 'string' && INSTALL_ID_RE.test(b.installId) ? b.installId : null

class Api {
  private readonly store: PhoneStore

  constructor(
    private readonly env: Env,
    now?: () => number
  ) {
    this.store = new PhoneStore(env.DB, now)
  }

  /** null — the owner; otherwise the error to answer with. */
  private async owner(request: Request): Promise<Response | null> {
    const key = this.env.OWNER_KEY
    if (!key || !TOKEN_RE.test(key)) return fail('not-configured')
    const given = bearer(request)
    if (!given) return fail('unauthorized')
    return same(await sha256(given), await sha256(key)) ? null : fail('unauthorized')
  }

  private async reader(request: Request): Promise<Response | null> {
    // A missing or malformed header is refused before any D1 query (the free plan counts them).
    const given = bearer(request)
    if (!given) return fail('unauthorized')
    const hash = await this.store.meta('reader')
    if (!hash) return fail('unauthorized')
    return same(await sha256(given), hash) ? null : fail('unauthorized')
  }

  /** The request's install id is the writer's; otherwise the error. */
  private async writer(b: Record<string, unknown> | null): Promise<Response | null> {
    const id = installIdOf(b)
    if (!id) return fail('bad-request')
    return (await this.store.meta('writer')) === id ? null : fail('other-writer')
  }

  private async status(): Promise<OwnerStatus> {
    return {
      protocol: PHONE_PROTOCOL,
      writer: await this.store.meta('writer'),
      reader: (await this.store.meta('reader')) !== null,
      current: await this.store.current()
    }
  }

  async handle(request: Request, path: string): Promise<Response> {
    const m = request.method
    if (path === ROUTES.current || (CHUNK_PATH.test(path) && m === 'GET')) {
      if (m !== 'GET') return fail('method-not-allowed')
      const denied = await this.reader(request)
      if (denied) return denied
      if (path === ROUTES.current) {
        const current = await this.store.current()
        return current ? ok(current) : fail('not-found')
      }
      const [, id, index] = CHUNK_PATH.exec(path) ?? []
      const data = await this.store.chunk(id, Number(index))
      return data === null ? fail('not-found') : text(data)
    }

    const denied = await this.owner(request)
    if (denied) return denied

    if (path === ROUTES.status)
      return m === 'GET' ? ok(await this.status()) : fail('method-not-allowed')

    if (path === ROUTES.claim) {
      if (m !== 'POST') return fail('method-not-allowed')
      const b = await jsonBody(request)
      const id = installIdOf(b)
      if (!id) return fail('bad-request')
      const writer = await this.store.meta('writer')
      if (writer !== id) {
        if (writer && b?.takeover !== true) return fail('other-writer')
        // The other copy's snapshots are under its key and its phone's token: neither is good for this one.
        if (writer) await this.store.wipe(true)
        await this.store.setMeta('writer', id)
      }
      return ok(await this.status())
    }

    if (path === ROUTES.reader) {
      if (m !== 'PUT') return fail('method-not-allowed')
      const b = await jsonBody(request)
      const wrong = await this.writer(b)
      if (wrong) return wrong
      const hash = b?.hash
      if (hash !== null && (typeof hash !== 'string' || !TOKEN_RE.test(hash)))
        return fail('bad-request')
      await this.store.setMeta('reader', hash)
      return ok()
    }

    if (path === ROUTES.snapshots) {
      if (m !== 'POST') return fail('method-not-allowed')
      const b = await jsonBody(request)
      const wrong = await this.writer(b)
      if (wrong) return wrong
      const { id, chunks } = b ?? {}
      if (typeof id !== 'string' || !SNAPSHOT_ID_RE.test(id)) return fail('bad-request')
      if (typeof chunks !== 'number' || !Number.isInteger(chunks) || chunks < 1)
        return fail('bad-request')
      if (chunks > MAX_CHUNKS) return fail('too-large')
      return (await this.store.begin(id, chunks)) ? ok() : fail('bad-request')
    }

    const chunk = CHUNK_PATH.exec(path)
    if (chunk) {
      if (m !== 'PUT') return fail('method-not-allowed')
      const [, id, raw] = chunk
      const index = Number(raw)
      const count = await this.store.pendingChunks(id)
      if (count === null) return fail('not-found')
      if (index >= count) return fail('bad-request')
      const data = await body(request, CHUNK_TEXT_MAX)
      if (data === null) return fail('too-large')
      if (!B64URL.test(data)) return fail('bad-request')
      await this.store.putChunk(id, index, data)
      return ok()
    }

    const commit = COMMIT_PATH.exec(path)
    if (commit) {
      if (m !== 'POST') return fail('method-not-allowed')
      const wrong = await this.writer(await jsonBody(request))
      if (wrong) return wrong
      const count = await this.store.pendingChunks(commit[1])
      if (count === null) return fail('not-found')
      return (await this.store.commit(commit[1], count)) ? ok() : fail('incomplete')
    }

    if (path === ROUTES.data) {
      if (m !== 'DELETE') return fail('method-not-allowed')
      await this.store.wipe(true)
      return ok()
    }

    return fail('not-found')
  }
}

/** The Worker's fetch handler; `now` — tests only. */
export async function handle(request: Request, env: Env, now?: () => number): Promise<Response> {
  const path = new URL(request.url).pathname
  if (path === API_PREFIX || path.startsWith(`${API_PREFIX}/`) || path.startsWith('/api/')) {
    try {
      return await new Api(env, now).handle(request, path)
    } catch (e) {
      console.error('[phone] api', e instanceof Error ? e.message : String(e))
      return secured(Response.json({ error: 'internal' }, { status: 500 }), true)
    }
  }
  if (!env.ASSETS) return fail('not-found')
  return secured(await env.ASSETS.fetch(request), false)
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => handle(request, env)
}
