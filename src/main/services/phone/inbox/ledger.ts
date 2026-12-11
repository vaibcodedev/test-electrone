/**
 * The `phone_inbox` table (migration 0027): every inbox item Vault has taken, by the phone's id. An item is claimed
 * (`applying`) right before its module's create runs and finished right after, so the same item pulled again — the
 * Worker never got the answer, the Worker handed it out twice — is answered from here and never applied twice. One
 * found still `applying` (Vault stopped in between) is refused, never repeated: a duplicate is worse than a retry by
 * hand. Rows are kept: they are small, and an id must never be applied again.
 */
import type Database from 'better-sqlite3'
import type { RecordRef } from './types'

export type LedgerState = 'applying' | 'applied' | 'rejected'

export interface LedgerRow {
  id: string
  op: string
  state: LedgerState
  message: string | null
  ref: RecordRef | null
  receivedAt: number
  doneAt: number | null
  acked: boolean
}

type Raw = {
  id: string
  op: string
  state: LedgerState
  reason: string | null
  ref_type: string | null
  ref_id: string | null
  received_at: number
  done_at: number | null
  acked: number
}

const row = (r: Raw): LedgerRow => ({
  id: r.id,
  op: r.op,
  state: r.state,
  message: r.reason,
  ref: r.ref_type && r.ref_id ? { type: r.ref_type as RecordRef['type'], id: r.ref_id } : null,
  receivedAt: r.received_at,
  doneAt: r.done_at,
  acked: r.acked === 1
})

export interface InboxCounts {
  applied: number
  rejected: number
  /** When the last record from the phone was added (ms); null — never. */
  lastAt: number | null
}

export class InboxLedger {
  /** `db.sqlite` is read on every call: a restored backup swaps the connection. */
  constructor(private readonly db: { readonly sqlite: Database.Database }) {}

  get(id: string): LedgerRow | null {
    const r = this.db.sqlite.prepare('SELECT * FROM phone_inbox WHERE id = ?').get(id) as
      Raw | undefined
    return r ? row(r) : null
  }

  /** Taken for applying; false — the id is known already. */
  claim(id: string, op: string, at: number): boolean {
    const res = this.db.sqlite
      .prepare(
        "INSERT INTO phone_inbox (id, op, state, received_at) VALUES (?, ?, 'applying', ?) ON CONFLICT(id) DO NOTHING"
      )
      .run(id, op, at)
    return res.changes === 1
  }

  /** The outcome of a new item (or of one that can't even be read: then it is recorded here at once). */
  finish(
    id: string,
    op: string,
    state: Exclude<LedgerState, 'applying'>,
    message: string | null,
    ref: RecordRef | null,
    at: number
  ): void {
    this.db.sqlite
      .prepare(
        `INSERT INTO phone_inbox (id, op, state, reason, ref_type, ref_id, received_at, done_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET state = excluded.state, reason = excluded.reason, ref_type = excluded.ref_type,
         ref_id = excluded.ref_id, done_at = excluded.done_at`
      )
      .run(id, op, state, message, ref?.type ?? null, ref?.id ?? null, at, at)
  }

  /** Answers the Worker does not have yet, oldest first. */
  unacked(limit: number): LedgerRow[] {
    return (
      this.db.sqlite
        .prepare(
          "SELECT * FROM phone_inbox WHERE acked = 0 AND state != 'applying' ORDER BY done_at, rowid LIMIT ?"
        )
        .all(limit) as Raw[]
    ).map(row)
  }

  /** The Worker handed an answered item out again: its answer goes once more. */
  reopen(id: string): void {
    this.db.sqlite
      .prepare("UPDATE phone_inbox SET acked = 0 WHERE id = ? AND state != 'applying'")
      .run(id)
  }

  markAcked(ids: string[]): void {
    const stmt = this.db.sqlite.prepare('UPDATE phone_inbox SET acked = 1 WHERE id = ?')
    this.db.sqlite.transaction(() => {
      for (const id of ids) stmt.run(id)
    })()
  }

  /**
   * Answered items that could not even be opened (another key, not JSON) are forgotten: they made nothing, a second
   * delivery is refused the same way, and junk sent with a leaked read token must not pile up here.
   */
  dropUnreadable(): void {
    this.db.sqlite.prepare("DELETE FROM phone_inbox WHERE acked = 1 AND op = 'unknown'").run()
  }

  counts(): InboxCounts {
    const r = this.db.sqlite
      .prepare(
        `SELECT SUM(state = 'applied') AS applied, SUM(state = 'rejected') AS rejected,
         MAX(CASE WHEN state = 'applied' THEN done_at END) AS lastAt FROM phone_inbox`
      )
      .get() as { applied: number | null; rejected: number | null; lastAt: number | null }
    return { applied: r.applied ?? 0, rejected: r.rejected ?? 0, lastAt: r.lastAt ?? null }
  }
}
