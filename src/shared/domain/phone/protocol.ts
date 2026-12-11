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
 * Stage 2 — adding from the phone (additive: a new D1 migration and the routes below; nothing above changes):
 *  reader PUT    /api/v1/inbox/:id                 text/plain sealed item → InboxPutResult (the same id again — the
 *                                                  stored state, never a second item)
 *  reader POST   /api/v1/inbox/status InboxStatusRequest → InboxStatusResult (only items the phone names by id)
 *  owner  POST   /api/v1/inbox/pull   InboxPullRequest   → InboxPullResult (pending items, oldest first)
 *  owner  POST   /api/v1/inbox/ack    InboxAckRequest    → { ok } (an item leaves the queue only here)
 * The read token is the phone's only credential: it may also append to the inbox and ask about the items it names,
 * never write a snapshot. Paired phones need no new code: the key the items are sealed with (inbox-crypto.ts) comes
 * inside the encrypted snapshot. A Worker without these routes answers 404 not-found: «Оновити сховище».
 */

export const PHONE_PROTOCOL = 1

export const API_PREFIX = '/api/v1'

export const ROUTES = {
  status: `${API_PREFIX}/status`,
  claim: `${API_PREFIX}/claim`,
  reader: `${API_PREFIX}/reader`,
  snapshots: `${API_PREFIX}/snapshots`,
  data: `${API_PREFIX}/data`,
  current: `${API_PREFIX}/current`,
  inboxStatus: `${API_PREFIX}/inbox/status`,
  inboxPull: `${API_PREFIX}/inbox/pull`,
  inboxAck: `${API_PREFIX}/inbox/ack`
} as const

export const chunkRoute = (id: string, index: number): string =>
  `${ROUTES.snapshots}/${id}/chunks/${index}`

export const commitRoute = (id: string): string => `${ROUTES.snapshots}/${id}/commit`

export const inboxItemRoute = (id: string): string => `${API_PREFIX}/inbox/${id}`

/** An inbox item's id: made by the phone (16 random bytes, base64url) — a retry sends the same id. */
export const INBOX_ID_RE = /^[A-Za-z0-9_-]{22}$/

/** The longest sealed item the Worker takes, characters of base64url (a 50 000-character note fits). */
export const INBOX_ITEM_TEXT_MAX = 200_000

/** Items waiting for Vault at most: the phone is told `inbox-full` and keeps the rest until there is room. */
export const INBOX_PENDING_MAX = 500

/** A sealed answer of Vault (why it was refused), characters. */
export const INBOX_RESULT_TEXT_MAX = 4_000

/** Ids per status request (D1 binds at most 100 values per query). */
export const INBOX_STATUS_MAX = 50

/** Items per pull at most, and roughly the characters a pull hands out (at least one item always). */
export const INBOX_PULL_MAX = 25
export const INBOX_PULL_TEXT_MAX = 2_000_000

/** Answered items are kept this long for the phone to see what became of them, then removed. */
export const INBOX_DONE_TTL_MS = 30 * 24 * 60 * 60_000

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

/**
 * Where an inbox item is: `pending` — waiting for Vault; `applied` — added; `rejected` — Vault refused it (the sealed
 * `result` says why); `unknown` — the Worker has no such item (never sent, or answered long ago and removed).
 */
export type InboxState = 'pending' | 'applied' | 'rejected' | 'unknown'

export interface InboxPutResult {
  id: string
  state: InboxState
}

export interface InboxStatusRequest {
  ids: string[]
}

export interface InboxStatusItem {
  id: string
  state: InboxState
  /** Vault's sealed answer (applied or rejected); null while pending. */
  result: string | null
}

export interface InboxStatusResult {
  items: InboxStatusItem[]
}

export interface InboxPullRequest {
  installId: string
}

export interface InboxPulledItem {
  id: string
  /** The sealed item as the phone sent it. */
  data: string
  /** When the Worker got it (ms). */
  receivedAt: number
}

export interface InboxPullResult {
  items: InboxPulledItem[]
  /** More are waiting after these. */
  more: boolean
}

export interface InboxAck {
  id: string
  state: 'applied' | 'rejected'
  /** Sealed for the phone (inbox-crypto.ts), at most INBOX_RESULT_TEXT_MAX characters. */
  result: string
}

export interface InboxAckRequest {
  installId: string
  items: InboxAck[]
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
  /** INBOX_PENDING_MAX items wait already. */
  | 'inbox-full'
