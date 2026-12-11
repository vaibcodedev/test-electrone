/**
 * The inbox in D1 (migration 0002): items the phone added, sealed — the Worker sees ids, sizes and states, never what
 * an item says. An item stays until Vault answers it; answered ones are removed INBOX_DONE_TTL_MS later.
 */
import {
  INBOX_DONE_TTL_MS,
  INBOX_PULL_MAX,
  INBOX_PULL_TEXT_MAX,
  type InboxAck,
  type InboxPulledItem,
  type InboxState,
  type InboxStatusItem
} from '../../src/shared/domain/phone/protocol'
import type { D1Like } from './store'

type Row = { id: string; state: string; result: string | null }

const known = (state: string): InboxState =>
  state === 'pending' || state === 'applied' || state === 'rejected' ? state : 'unknown'

export class InboxStore {
  constructor(
    private readonly db: D1Like,
    private readonly now: () => number = Date.now
  ) {}

  /** The item's state; null — no such item. */
  async state(id: string): Promise<InboxState | null> {
    const row = await this.db
      .prepare('SELECT state FROM inbox WHERE id = ?')
      .bind(id)
      .first<{ state: string }>()
    return row ? known(row.state) : null
  }

  async pendingCount(): Promise<number> {
    const row = await this.db
      .prepare("SELECT COUNT(*) AS n FROM inbox WHERE state = 'pending'")
      .first<{ n: number }>()
    return row?.n ?? 0
  }

  /** Adds a pending item (an id that is there already — nothing changes) and drops long-answered ones. */
  async put(id: string, data: string): Promise<void> {
    await this.db.batch([
      this.db
        .prepare(
          "INSERT INTO inbox (id, received_at, state, data, size) VALUES (?, ?, 'pending', ?, ?) ON CONFLICT(id) DO NOTHING"
        )
        .bind(id, this.now(), data, data.length),
      this.db
        .prepare("DELETE FROM inbox WHERE state != 'pending' AND done_at < ?")
        .bind(this.now() - INBOX_DONE_TTL_MS)
    ])
  }

  async status(ids: string[]): Promise<InboxStatusItem[]> {
    if (!ids.length) return []
    const { results } = await this.db
      .prepare(`SELECT id, state, result FROM inbox WHERE id IN (${ids.map(() => '?').join(',')})`)
      .bind(...ids)
      .all<Row>()
    const byId = new Map(results.map((r) => [r.id, r]))
    return ids.map((id) => {
      const row = byId.get(id)
      if (!row) return { id, state: 'unknown', result: null }
      const state = known(row.state)
      return { id, state, result: state === 'pending' ? null : row.result }
    })
  }

  /** Pending items, oldest first: at most INBOX_PULL_MAX and about INBOX_PULL_TEXT_MAX characters (one at least). */
  async pull(): Promise<{ items: InboxPulledItem[]; more: boolean }> {
    const { results } = await this.db
      .prepare(
        `SELECT id, size FROM inbox WHERE state = 'pending' ORDER BY received_at, rowid LIMIT ${INBOX_PULL_MAX + 1}`
      )
      .all<{ id: string; size: number }>()
    const ids: string[] = []
    let total = 0
    for (const r of results.slice(0, INBOX_PULL_MAX)) {
      if (ids.length && total + r.size > INBOX_PULL_TEXT_MAX) break
      ids.push(r.id)
      total += r.size
    }
    if (!ids.length) return { items: [], more: false }
    const { results: rows } = await this.db
      .prepare(
        `SELECT id, data, received_at AS receivedAt FROM inbox
         WHERE state = 'pending' AND id IN (${ids.map(() => '?').join(',')}) ORDER BY received_at, rowid`
      )
      .bind(...ids)
      .all<{ id: string; data: string; receivedAt: number }>()
    return { items: rows, more: results.length > ids.length }
  }

  /** Vault's answers: pending items become applied / rejected; an answered item keeps its first answer. */
  async ack(items: InboxAck[]): Promise<void> {
    const at = this.now()
    await this.db.batch(
      items.map((a) =>
        this.db
          .prepare(
            "UPDATE inbox SET state = ?, result = ?, data = NULL, size = 0, done_at = ? WHERE id = ? AND state = 'pending'"
          )
          .bind(a.state, a.result, at, a.id)
      )
    )
  }

  async wipe(): Promise<void> {
    await this.db.prepare('DELETE FROM inbox').run()
  }
}
