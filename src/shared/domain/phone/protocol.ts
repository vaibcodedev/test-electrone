/**
 * «Телефон»: the wire contract between Vault (writer), the Cloudflare Worker (storage that sees only ciphertext) and the
 * phone app (reader). Plain constants and types without dependencies — the Worker imports this file as is.
 *
 * Credentials (all 32 random bytes, base64url):
 *  - owner key — the Worker secret OWNER_KEY, made by Vault when it deploys the Worker to the person's Cloudflare; only
 *    Vault has it.
 *    Every write needs it: nobody else can create or fill storage on the public address.
 *  - read token — made by Vault, the Worker keeps only its SHA-256; the phone has it (in the pairing code). It reads
 *    the current snapshot and nothing else: the phone can never overwrite it.
 *  - data key — AES-256-GCM, made by Vault; only Vault and the phone have it. The Worker never sees it.
 *
 * Endpoints (JSON unless said otherwise; `Authorization: Bearer <token>`; every answer `Cache-Control: no-store`):
 *  owner  GET    /api/v1/status                    → OwnerStatus
 *  owner  POST   /api/v1/claim     ClaimRequest    → OwnerStatus  (409 other-writer unless takeover)
 *  owner  PUT    /api/v1/reader    ReaderRequest   → { ok }       (null hash — no phone can read)
 *  owner  POST   /api/v1/snapshots BeginRequest    → { ok }
 *  owner  PUT    /api/v1/snapshots/:id/chunks/:i   text/plain chunk → { ok }
 *  owner  POST   /api/v1/snapshots/:id/commit CommitRequest → { ok } (switches `current` in one transaction)
 *  owner  DELETE /api/v1/data                      → { ok }       (everything: snapshots, reader, writer)
 *  reader GET    /api/v1/current                   → CurrentSnapshot (404 none yet)
 *  reader GET    /api/v1/snapshots/:id/chunks/:i   → text/plain chunk (committed snapshots only)
 *
 * Stage 2 (adding from the phone) is additive: an `inbox` capability in the pairing code, its own token hash and
 * routes under /api/v1/inbox, a new D1 table in a new migration. Nothing above changes.
 */

export const PHONE_PROTOCOL = 1

export const API_PREFIX = '/api/v1'

export const ROUTES = {
  status: `${API_PREFIX}/status`,
  claim: `${API_PREFIX}/claim`,
  reader: `${API_PREFIX}/reader`,
  snapshots: `${API_PREFIX}/snapshots`,
  data: `${API_PREFIX}/data`,
  current: `${API_PREFIX}/current`
} as const

export const chunkRoute = (id: string, index: number): string =>
  `${ROUTES.snapshots}/${id}/chunks/${index}`

export const commitRoute = (id: string): string => `${ROUTES.snapshots}/${id}/commit`

/**
 * Plain bytes per chunk before encryption. A D1 row holds at most 2 MB: 1 000 000 bytes + 28 (IV, tag) is
 * 1 333 371 characters of base64url.
 */
export const CHUNK_PLAIN_BYTES = 1_000_000

/** The longest chunk text the Worker takes (the bound above with room to spare). */
export const CHUNK_TEXT_MAX = 1_400_000

/** Chunks per snapshot: 40 MB of compressed text is far beyond any real base. */
export const MAX_CHUNKS = 40

/** A snapshot id: 16 random bytes, base64url. */
export const SNAPSHOT_ID_RE = /^[A-Za-z0-9_-]{22}$/

/** An installation of Vault (the dev build and the installed one differ): 16 random bytes, base64url. */
export const INSTALL_ID_RE = /^[A-Za-z0-9_-]{22}$/

/** A token, a key or a SHA-256: 32 bytes, base64url. */
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

/** Uploads left unfinished longer than this are removed by the next upload. */
export const PENDING_TTL_MS = 60 * 60_000

export interface ClaimRequest {
  installId: string
  /** Take the address over from the other copy of Vault that publishes there now. */
  takeover: boolean
}

export interface ReaderRequest {
  installId: string
  /** SHA-256 of the read token (base64url); null — no phone may read. */
  hash: string | null
}

export interface BeginRequest {
  installId: string
  id: string
  chunks: number
}

export interface CommitRequest {
  installId: string
}

export interface OwnerStatus {
  protocol: number
  /** The copy of Vault that publishes here (its install id); null — none yet. */
  writer: string | null
  reader: boolean
  current: CurrentSnapshot | null
}

export interface CurrentSnapshot {
  protocol: number
  id: string
  chunks: number
  /** Characters of all chunks together. */
  size: number
  committedAt: number
}

/** Error answers: `{ error: PhoneErrorCode }`. */
export type PhoneErrorCode =
  | 'unauthorized'
  | 'not-configured'
  | 'other-writer'
  | 'bad-request'
  | 'not-found'
  | 'too-large'
  | 'incomplete'
  | 'method-not-allowed'
