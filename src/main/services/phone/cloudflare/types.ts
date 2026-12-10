/** The Cloudflare API's port, errors and shapes used by the client (client.ts) and the fake (fake.ts). */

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
