/**
 * The slice of the Cloudflare REST API (https://api.cloudflare.com/client/v4) that sets up «Телефон»: accounts, D1,
 * the workers.dev address, static assets (direct upload) and the Worker itself. Requests go through a port — Electron's
 * net in the app, a fake in tests and automated runs — and only to the API's own host. Errors carry the HTTP status and
 * Cloudflare's numeric codes, never the token or a response body.
 */
import { multipart, type FormPart } from './multipart'

export const CLOUDFLARE_API = 'https://api.cloudflare.com/client/v4'

export interface CloudflareInit {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  headers: Record<string, string>
  body?: string | Uint8Array<ArrayBuffer>
  signal?: AbortSignal
}

/** The slice of `fetch` the client uses. */
export type CloudflareFetch = (
  url: string,
  init: CloudflareInit
) => Promise<{ status: number; text(): Promise<string> }>

/** Cloudflare answered with an error. */
export class CloudflareError extends Error {
  constructor(
    readonly status: number,
    readonly codes: number[]
  ) {
    super(`cloudflare answered ${status}${codes.length ? ` (${codes.join(', ')})` : ''}`)
    this.name = 'CloudflareError'
  }

  has(code: number): boolean {
    return this.codes.includes(code)
  }
}

/** No answer: offline, DNS, timeout. */
export class CloudflareNetworkError extends Error {
  constructor(reason: string) {
    super(reason)
    this.name = 'CloudflareNetworkError'
  }
}

/** Codes from Cloudflare's answers that change what Vault does. */
export const CF = {
  /** GET /workers/subdomain: the account has no workers.dev subdomain yet. */
  noSubdomain: 10007,
  /** PUT /workers/subdomain: the name is taken. */
  subdomainTaken: 10031,
  /** The account reached its D1 database limit. */
  d1Limit: 7406
} as const

export interface Account {
  id: string
  name: string
}

export interface Database {
  uuid: string
  name: string
}

export interface AssetEntry {
  hash: string
  size: number
}

export interface UploadSession {
  jwt: string
  /** Hashes to upload, grouped; empty — every file is there already and `jwt` completes the upload. */
  buckets: string[][]
}

/** The Worker upload: metadata (bindings, assets, compatibility) and the module. */
export interface WorkerUpload {
  metadata: Record<string, unknown>
  module: { name: string; code: string }
}

interface Envelope<T> {
  success?: boolean
  errors?: { code?: unknown }[]
  result?: T
}

const ID = /^[A-Za-z0-9_-]{1,64}$/

/** Path segments are Vault's own (ids, names, hashes): anything else is refused before a request is made. */
function seg(value: string): string {
  if (!ID.test(value)) throw new Error('bad cloudflare path segment')
  return value
}

export class CloudflareClient {
  constructor(
    private readonly fetchFn: CloudflareFetch,
    private readonly token: string
  ) {}

  private async call<T>(
    method: CloudflareInit['method'],
    path: string,
    opts: {
      json?: unknown
      form?: FormPart[]
      raw?: { body: Uint8Array<ArrayBuffer>; type: string }
      bearer?: string
      headers?: Record<string, string>
    } = {}
  ): Promise<T> {
    const headers: Record<string, string> = {
      authorization: `Bearer ${opts.bearer ?? this.token}`,
      ...opts.headers
    }
    let body: string | Uint8Array<ArrayBuffer> | undefined
    if (opts.json !== undefined) {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(opts.json)
    } else if (opts.form) {
      const m = multipart(opts.form)
      headers['content-type'] = m.contentType
      body = m.body
    } else if (opts.raw) {
      headers['content-type'] = opts.raw.type
      body = opts.raw.body
    }
    let res: Awaited<ReturnType<CloudflareFetch>>
    try {
      res = await this.fetchFn(`${CLOUDFLARE_API}${path}`, { method, headers, body })
    } catch (e) {
      throw new CloudflareNetworkError(e instanceof Error ? e.name : 'fetch failed')
    }
    const text = await res.text().catch(() => '')
    let parsed: Envelope<T> = {}
    try {
      parsed = JSON.parse(text) as Envelope<T>
    } catch {
      // Not JSON (a proxy page): the status says enough.
    }
    const ok = res.status >= 200 && res.status < 300 && parsed.success !== false
    if (!ok) {
      const codes = (parsed.errors ?? [])
        .map((e) => e.code)
        .filter((c): c is number => typeof c === 'number')
      throw new CloudflareError(res.status, codes)
    }
    return parsed.result as T
  }

  async accounts(): Promise<Account[]> {
    const list = await this.call<Account[] | null>('GET', '/accounts?per_page=50')
    return (list ?? []).map((a) => ({ id: a.id, name: a.name }))
  }

  /** Names of the account's Workers. */
  async scripts(account: string): Promise<string[]> {
    const list = await this.call<{ id: string }[] | null>(
      'GET',
      `/accounts/${seg(account)}/workers/scripts`
    )
    return (list ?? []).map((s) => s.id)
  }

  async databasesNamed(account: string, name: string): Promise<Database[]> {
    const list = await this.call<Database[] | null>(
      'GET',
      `/accounts/${seg(account)}/d1/database?name=${encodeURIComponent(name)}&per_page=100`
    )
    // The filter is a search: only the exact name counts.
    return (list ?? []).filter((d) => d.name === name)
  }

  /** null — no such database (deleted in the dashboard). */
  async database(account: string, uuid: string): Promise<Database | null> {
    try {
      return await this.call<Database>('GET', `/accounts/${seg(account)}/d1/database/${seg(uuid)}`)
    } catch (e) {
      if (e instanceof CloudflareError && e.status === 404) return null
      throw e
    }
  }

  createDatabase(account: string, name: string): Promise<Database> {
    return this.call<Database>('POST', `/accounts/${seg(account)}/d1/database`, {
      json: { name }
    })
  }

  /** Runs SQL (several statements allowed); the rows of each statement. */
  async query(account: string, uuid: string, sql: string): Promise<Record<string, unknown>[][]> {
    const result = await this.call<{ results?: Record<string, unknown>[] }[] | null>(
      'POST',
      `/accounts/${seg(account)}/d1/database/${seg(uuid)}/query`,
      { json: { sql } }
    )
    return (result ?? []).map((r) => r.results ?? [])
  }

  /** false — it was not there. */
  deleteDatabase(account: string, uuid: string): Promise<boolean> {
    return this.gone(() =>
      this.call('DELETE', `/accounts/${seg(account)}/d1/database/${seg(uuid)}`)
    )
  }

  /** The account's workers.dev subdomain; null — none registered yet. */
  async subdomain(account: string): Promise<string | null> {
    try {
      const r = await this.call<{ subdomain?: string }>(
        'GET',
        `/accounts/${seg(account)}/workers/subdomain`
      )
      return r?.subdomain || null
    } catch (e) {
      if (e instanceof CloudflareError && e.has(CF.noSubdomain)) return null
      throw e
    }
  }

  async createSubdomain(account: string, name: string): Promise<string> {
    const r = await this.call<{ subdomain?: string }>(
      'PUT',
      `/accounts/${seg(account)}/workers/subdomain`,
      { json: { subdomain: name } }
    )
    return r?.subdomain || name
  }

  /** Static assets, step 1: the manifest of every file; Cloudflare answers which ones it still needs. */
  async uploadSession(
    account: string,
    script: string,
    manifest: Record<string, AssetEntry>
  ): Promise<UploadSession> {
    const r = await this.call<{ jwt?: string; buckets?: string[][] }>(
      'POST',
      `/accounts/${seg(account)}/workers/scripts/${seg(script)}/assets-upload-session`,
      { json: { manifest } }
    )
    if (!r?.jwt) throw new CloudflareError(200, [])
    return { jwt: r.jwt, buckets: r.buckets ?? [] }
  }

  /** Step 2: one bucket of files, base64, under the session's token; the last one answers with the completion token. */
  async uploadBucket(
    account: string,
    jwt: string,
    files: { hash: string; base64: string; type: string }[]
  ): Promise<string | null> {
    const r = await this.call<{ jwt?: string } | null>(
      'POST',
      `/accounts/${seg(account)}/workers/assets/upload?base64=true`,
      {
        bearer: jwt,
        form: files.map((f) => ({ name: f.hash, filename: f.hash, type: f.type, data: f.base64 }))
      }
    )
    return r?.jwt ?? null
  }

  /** Step 2 when the session asks for one file per request (its token says so). */
  async uploadOne(
    account: string,
    jwt: string,
    file: { hash: string; data: Uint8Array; type: string }
  ): Promise<string | null> {
    const r = await this.call<{ jwt?: string } | null>(
      'POST',
      `/accounts/${seg(account)}/workers/assets/upload/${seg(file.hash)}`,
      { bearer: jwt, raw: { body: Uint8Array.from(file.data), type: file.type } }
    )
    return r?.jwt ?? null
  }

  /** Uploads and deploys the Worker (creates it, or replaces Vault's own one). */
  async putWorker(account: string, script: string, upload: WorkerUpload): Promise<void> {
    await this.call('PUT', `/accounts/${seg(account)}/workers/scripts/${seg(script)}`, {
      form: [
        { name: 'metadata', type: 'application/json', data: JSON.stringify(upload.metadata) },
        {
          name: upload.module.name,
          filename: upload.module.name,
          type: 'application/javascript+module',
          data: upload.module.code
        }
      ]
    })
  }

  /** The Worker answers at <script>.<subdomain>.workers.dev; preview addresses stay off. */
  async enableWorkersDev(account: string, script: string): Promise<void> {
    await this.call('POST', `/accounts/${seg(account)}/workers/scripts/${seg(script)}/subdomain`, {
      json: { enabled: true, previews_enabled: false },
      headers: { 'cloudflare-workers-script-api-date': '2025-08-01' }
    })
  }

  /** false — it was not there. */
  deleteWorker(account: string, script: string): Promise<boolean> {
    return this.gone(() =>
      this.call('DELETE', `/accounts/${seg(account)}/workers/scripts/${seg(script)}?force=true`)
    )
  }

  private async gone(fn: () => Promise<unknown>): Promise<boolean> {
    try {
      await fn()
      return true
    } catch (e) {
      if (e instanceof CloudflareError && e.status === 404) return false
      throw e
    }
  }
}
