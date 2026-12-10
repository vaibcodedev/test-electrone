/**
 * A pretend Cloudflare API for automated runs of an unpackaged build and for unit tests: not a single request leaves
 * the computer. It keeps what was made (accounts, Workers, databases, files) in memory and checks the token, so the
 * deploy steps can be followed and broken on purpose (`failOn`).
 */
import { CLOUDFLARE_API, type Account, type CloudflareFetch, type CloudflareInit } from './client'

export interface FakeWorker {
  account: string
  metadata: Record<string, unknown>
  code: string
  workersDev: boolean
}

export interface FakeDatabase {
  account: string
  name: string
  /** Every SQL text run on it. */
  sql: string[]
  migrations: string[]
}

type Reply = { status: number; body: unknown }
type Failure = { status: number; codes?: number[] } | 'offline'

const ok = (result: unknown, status = 200): Reply => ({
  status,
  body: { success: true, errors: [], result }
})
const err = (status: number, codes: number[] = []): Reply => ({
  status,
  body: { success: false, errors: codes.map((code) => ({ code, message: 'x' })), result: null }
})

const SESSION_JWT = `h.${Buffer.from(JSON.stringify({ exp: 4102444800 })).toString('base64url')}.s`

export class FakeCloudflare {
  /** The token it accepts; null — any (automated runs). */
  token: string | null
  accounts: Account[] = [{ id: 'a'.repeat(32), name: 'Мій акаунт' }]
  readonly workers = new Map<string, FakeWorker>()
  readonly databases = new Map<string, FakeDatabase>()
  readonly subdomains = new Map<string, string>()
  /** Hashes of files Cloudflare already has. */
  readonly files = new Set<string>()
  /** Every request: «METHOD /path» (no query). */
  readonly log: string[] = []
  /** Fails a request whose «METHOD /path» matches, `times` times (default once). */
  private failures: { match: RegExp; failure: Failure; times: number }[] = []
  private seq = 0

  constructor(token: string | null = 'T'.repeat(40)) {
    this.token = token
  }

  failOn(match: RegExp, failure: Failure, times = 1): void {
    this.failures.push({ match, failure, times })
  }

  readonly fetch: CloudflareFetch = async (url, init) => {
    if (!url.startsWith(`${CLOUDFLARE_API}/`)) throw new Error('not the cloudflare api')
    const u = new URL(url)
    const path = u.pathname.slice(new URL(CLOUDFLARE_API).pathname.length)
    const line = `${init.method} ${path}`
    this.log.push(line)
    const f = this.failures.find((x) => x.times > 0 && x.match.test(line))
    if (f) {
      f.times--
      if (f.failure === 'offline') throw new TypeError('fetch failed')
      const r = err(f.failure.status, f.failure.codes)
      return { status: r.status, text: async () => JSON.stringify(r.body) }
    }
    const r = await this.route(init, path, u.searchParams)
    return { status: r.status, text: async () => JSON.stringify(r.body) }
  }

  private auth(init: CloudflareInit, token = this.token): boolean {
    const given = init.headers.authorization ?? ''
    return token === null ? /^Bearer \S+$/.test(given) : given === `Bearer ${token}`
  }

  private async form(init: CloudflareInit): Promise<FormData> {
    return new Response(init.body, {
      headers: { 'content-type': init.headers['content-type'] ?? '' }
    }).formData()
  }

  private async route(init: CloudflareInit, path: string, q: URLSearchParams): Promise<Reply> {
    const m = init.method
    const seg = path.split('/').filter(Boolean)
    if (seg[0] !== 'accounts') return err(404, [7003])
    const upload = seg[2] === 'workers' && seg[3] === 'assets' && seg[4] === 'upload'
    if (!upload && !this.auth(init)) return err(401, [9109])
    if (seg.length === 1 && m === 'GET') return ok(this.accounts)
    const account = seg[1]
    if (!this.accounts.some((a) => a.id === account)) return err(403, [10000])
    const rest = seg.slice(2).join('/')

    if (upload) {
      if (!this.auth(init, SESSION_JWT)) return err(401, [10001])
      const form = await this.form(init)
      for (const key of form.keys()) this.files.add(key)
      if (seg[5]) this.files.add(seg[5])
      return ok({ jwt: 'completion-token' }, 201)
    }
    if (rest === 'workers/scripts' && m === 'GET')
      return ok(
        [...this.workers].filter(([, w]) => w.account === account).map(([id]) => ({ id }))
      )
    if (rest === 'workers/subdomain') {
      if (m === 'GET') {
        const sub = this.subdomains.get(account)
        return sub ? ok({ subdomain: sub }) : err(404, [10007])
      }
      const { subdomain } = JSON.parse(String(init.body)) as { subdomain: string }
      if ([...this.subdomains.values()].includes(subdomain)) return err(409, [10031])
      this.subdomains.set(account, subdomain)
      return ok({ subdomain })
    }
    const script = /^workers\/scripts\/([^/]+)(\/.*)?$/.exec(rest)
    if (script) {
      const [, name, tail = ''] = script
      if (tail === '/assets-upload-session' && m === 'POST') {
        const { manifest } = JSON.parse(String(init.body)) as {
          manifest: Record<string, { hash: string }>
        }
        const missing = Object.values(manifest)
          .map((e) => e.hash)
          .filter((h) => !this.files.has(h))
        return ok({ jwt: missing.length ? SESSION_JWT : 'completion-token', buckets: [missing] })
      }
      if (tail === '/subdomain' && m === 'POST') {
        const w = this.workers.get(name)
        if (!w) return err(404, [10007])
        w.workersDev = true
        return ok({ enabled: true, previews_enabled: false })
      }
      if (tail === '' && m === 'PUT') {
        const form = await this.form(init)
        const metadata = JSON.parse(String(form.get('metadata'))) as Record<string, unknown>
        const file = form.get(String(metadata.main_module))
        const code = file instanceof Blob ? await file.text() : ''
        const prev = this.workers.get(name)
        this.workers.set(name, { account, metadata, code, workersDev: prev?.workersDev ?? false })
        return ok({ id: name })
      }
      if (tail === '' && m === 'DELETE') {
        return this.workers.delete(name) ? ok(null) : err(404, [10007])
      }
    }
    if (rest === 'd1/database') {
      if (m === 'GET')
        return ok(
          [...this.databases]
            .filter(([, d]) => d.account === account && d.name.includes(q.get('name') ?? ''))
            .map(([uuid, d]) => ({ uuid, name: d.name }))
        )
      const { name } = JSON.parse(String(init.body)) as { name: string }
      const uuid = `00000000-0000-4000-8000-${String(++this.seq).padStart(12, '0')}`
      this.databases.set(uuid, { account, name, sql: [], migrations: [] })
      return ok({ uuid, name })
    }
    const db = /^d1\/database\/([^/]+)(\/query)?$/.exec(rest)
    if (db) {
      const d = this.databases.get(db[1])
      if (!d || d.account !== account) return err(404, [7404])
      if (db[2] && m === 'POST') return ok(this.query(d, String(init.body)))
      if (m === 'GET') return ok({ uuid: db[1], name: d.name })
      if (m === 'DELETE') {
        this.databases.delete(db[1])
        return ok(null)
      }
    }
    return err(404, [7003])
  }

  private query(d: FakeDatabase, body: string): { results: Record<string, unknown>[] }[] {
    const { sql } = JSON.parse(body) as { sql: string }
    d.sql.push(sql)
    const added = /INSERT INTO d1_migrations \(name\) VALUES \('([^']+)'\)/.exec(sql)
    if (added) d.migrations.push(added[1])
    if (/^SELECT name FROM d1_migrations/.test(sql))
      return [{ results: d.migrations.map((name) => ({ name })) }]
    return [{ results: [] }]
  }
}
