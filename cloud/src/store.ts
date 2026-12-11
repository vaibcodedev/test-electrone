/**
 * What the Worker keeps in D1 (cloud/migrations): `meta` (writer, reader hash, current and previous snapshot), `snapshots`
 * and their `chunks` (ciphertext as base64url text — a row holds at most 2 MB). Every request makes a handful of
 * queries (the free plan allows 50 per invocation).
 *
 * Readers always follow `meta.current`, switched by `commit` in one batch (a D1 batch is a transaction): they see the
 * old snapshot or the new one, never a half. The previous one is kept until the next commit, so a phone that read
 * `current` a moment before the switch can still download it.
 */
import {
  PENDING_TTL_MS,
  PHONE_PROTOCOL,
  type CurrentSnapshot
} from '../../src/shared/domain/phone/protocol'

/** The slice of Cloudflare's D1Database the Worker uses (the real binding and the unit tests' fake both fit). */
export interface D1Statement {
  bind(...values: (string | number | null)[]): D1Statement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<unknown>
}

export interface D1Like {
  prepare(sql: string): D1Statement
  batch(statements: D1Statement[]): Promise<unknown[]>
}

type MetaKey = 'writer' | 'reader' | 'current' | 'previous'

const UPSERT_META =
  'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'

/** Committed snapshots that are neither current nor previous, and pending ones older than the TTL. */
const STALE = `SELECT id FROM snapshots WHERE
  (committed_at IS NOT NULL AND id NOT IN (SELECT value FROM meta WHERE key IN ('current', 'previous')))
  OR (committed_at IS NULL AND created_at < ?)`

export class PhoneStore {
  constructor(
    private readonly db: D1Like,
    private readonly now: () => number = Date.now
  ) {}

  async meta(key: MetaKey): Promise<string | null> {
    const row = await this.db
      .prepare('SELECT value FROM meta WHERE key = ?')
      .bind(key)
      .first<{ value: string }>()
    return row?.value ?? null
  }

  async setMeta(key: MetaKey, value: string | null): Promise<void> {
    if (value === null) await this.db.prepare('DELETE FROM meta WHERE key = ?').bind(key).run()
    else await this.db.prepare(UPSERT_META).bind(key, value).run()
  }

  async current(): Promise<CurrentSnapshot | null> {
    const row = await this.db
      .prepare(
        `SELECT s.id AS id, s.chunks AS chunks, s.size AS size, s.committed_at AS committedAt
         FROM meta m JOIN snapshots s ON s.id = m.value
         WHERE m.key = 'current' AND s.committed_at IS NOT NULL`
      )
      .first<{ id: string; chunks: number; size: number; committedAt: number }>()
    return row ? { protocol: PHONE_PROTOCOL, ...row } : null
  }

  /** Removes stale snapshots, then starts a new pending one; false — the id is taken. */
  async begin(id: string, chunks: number): Promise<boolean> {
    await this.dropStale()
    const taken = await this.db
      .prepare('SELECT 1 AS x FROM snapshots WHERE id = ?')
      .bind(id)
      .first()
    if (taken) return false
    await this.db
      .prepare(
        'INSERT INTO snapshots (id, chunks, created_at, committed_at, size) VALUES (?, ?, ?, NULL, 0)'
      )
      .bind(id, chunks, this.now())
      .run()
    return true
  }

  /** A pending snapshot's chunk count; null — no such pending snapshot (unknown or committed already). */
  async pendingChunks(id: string): Promise<number | null> {
    const row = await this.db
      .prepare('SELECT chunks FROM snapshots WHERE id = ? AND committed_at IS NULL')
      .bind(id)
      .first<{ chunks: number }>()
    return row?.chunks ?? null
  }

  async putChunk(id: string, index: number, data: string): Promise<void> {
    await this.db
      .prepare(
        'INSERT INTO chunks (snapshot_id, idx, data) VALUES (?, ?, ?) ON CONFLICT(snapshot_id, idx) DO UPDATE SET data = excluded.data'
      )
      .bind(id, index, data)
      .run()
  }

  /** Commits a pending snapshot with every chunk in place; false — chunks are missing. */
  async commit(id: string, chunks: number): Promise<boolean> {
    const have = await this.db
      .prepare(
        'SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(data)), 0) AS size FROM chunks WHERE snapshot_id = ? AND idx < ?'
      )
      .bind(id, chunks)
      .first<{ n: number; size: number }>()
    if (!have || have.n !== chunks) return false
    await this.db.batch([
      this.db
        .prepare('UPDATE snapshots SET committed_at = ?, size = ? WHERE id = ?')
        .bind(this.now(), have.size, id),
      this.db
        .prepare(
          `INSERT INTO meta (key, value) SELECT 'previous', value FROM meta WHERE key = 'current'
           ON CONFLICT(key) DO UPDATE SET value = excluded.value`
        )
        .bind(),
      this.db.prepare(UPSERT_META).bind('current', id),
      ...this.dropStaleStatements()
    ])
    return true
  }

  /** The text of a chunk of a committed snapshot; null — none. */
  async chunk(id: string, index: number): Promise<string | null> {
    const row = await this.db
      .prepare(
        `SELECT c.data AS data FROM chunks c JOIN snapshots s ON s.id = c.snapshot_id
         WHERE c.snapshot_id = ? AND c.idx = ? AND s.committed_at IS NOT NULL`
      )
      .bind(id, index)
      .first<{ data: string }>()
    return row?.data ?? null
  }

  private dropStaleStatements(): D1Statement[] {
    const cutoff = this.now() - PENDING_TTL_MS
    return [
      this.db.prepare(`DELETE FROM chunks WHERE snapshot_id IN (${STALE})`).bind(cutoff),
      this.db.prepare(`DELETE FROM snapshots WHERE id IN (${STALE})`).bind(cutoff)
    ]
  }

  private async dropStale(): Promise<void> {
    await this.db.batch(this.dropStaleStatements())
  }

  /** Every snapshot and chunk; `all` — the writer, the reader and the inbox too. */
  async wipe(all: boolean): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM chunks').bind(),
      this.db.prepare('DELETE FROM snapshots').bind(),
      ...(all
        ? [this.db.prepare('DELETE FROM meta').bind(), this.db.prepare('DELETE FROM inbox').bind()]
        : [this.db.prepare("DELETE FROM meta WHERE key IN ('current', 'previous')").bind()])
    ])
  }
}
