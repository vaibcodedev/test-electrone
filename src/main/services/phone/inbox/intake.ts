/**
 * Taking what the phone added: answers the Worker hasn't got yet go first, then pull → open → check → apply → answer,
 * a batch at a time. Everything from the phone is untrusted here: sealed with the inbox key (else refused), checked by
 * the shared schemas, applied only through the modules' create and update paths. Each item is applied at most once (ledger.ts).
 */
import { ZodError } from 'zod'
import type { EntityType } from '@shared/entity-types'
import { PhoneHttpError, type PhoneWriter } from '@shared/domain/phone/client'
import { openInboxItem, sealInboxResult } from '@shared/domain/phone/inbox-crypto'
import {
  inboxItemSchema,
  PHONE_OP_SECTION,
  type InboxResult,
  type PhoneOp
} from '@shared/domain/phone/ops'
import {
  INBOX_ID_RE,
  INBOX_PENDING_MAX,
  INBOX_PULL_MAX,
  INBOX_RESULT_TEXT_MAX,
  PHONE_PROTOCOL,
  type InboxAck,
  type InboxPulledItem
} from '@shared/domain/phone/protocol'
import type { PhoneSection } from '@shared/domain/phone/snapshot'
import { describeZodError } from '@shared/zod-locale'
import { log } from '../../../core/logger'
import { NotFoundError, UserError } from '../../../core/util'
import { applyOp, CHANGED } from './apply'
import type { InboxLedger, LedgerRow } from './ledger'
import type { Applied, InboxApi } from './types'

export const UNREADABLE =
  'Vault не зміг розшифрувати запис — його зроблено до «Від’єднати телефон» або іншим кодом'
export const NEWER_PHONE = 'Цей запис потребує новішого Vault — оновіть Vault на комп’ютері'
/** Vault stopped while adding it, or added it and could not note that: whether it is there is unknown. */
export const INTERRUPTED =
  'Vault не встиг підтвердити, що додав цей запис, — перевірте, чи він з’явився, і за потреби додайте ще раз'
export const INTERNAL = 'Не вдалося додати — подробиці в журналі Vault'

/** The Worker refused the request itself (not offline, not its own trouble): retrying it as is won't help. */
const refused = (e: unknown): boolean =>
  e instanceof PhoneHttpError && (e.status === 400 || e.status === 413)

/** Pulls per cycle at most: a long queue is taken over the next cycles, the main thread is not held. */
const ROUNDS = 8
/** Pulls to empty the inbox before a wipe: the Worker holds INBOX_PENDING_MAX items at most, with room to spare. */
export const DRAIN_ROUNDS = Math.ceil(INBOX_PENDING_MAX / INBOX_PULL_MAX) + 4

export interface IntakeDeps {
  ledger: InboxLedger
  api: () => InboxApi
  /** The sections sent to the phone now: operations of others are refused. */
  sections: () => readonly PhoneSection[]
  now: () => number
}

export interface IntakeOutcome {
  applied: number
  rejected: number
  changed: EntityType[]
  /** The cycle stopped with items still waiting in the Worker (taken by the next one). */
  more?: boolean
}

const reasonOf = (e: unknown): string => {
  if (e instanceof UserError || e instanceof NotFoundError) return e.message.slice(0, 500)
  if (e instanceof ZodError) return `Vault не прийняв запис: ${describeZodError(e)}`.slice(0, 500)
  return INTERNAL
}

/** The item's operation, or why it can't be one. */
function parse(id: string, json: string): { op: PhoneOp } | { reason: string; type: string } {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return { reason: INTERNAL, type: 'unknown' }
  }
  const parsed = inboxItemSchema.safeParse(raw)
  if (parsed.success && parsed.data.id === id) return { op: parsed.data.op }
  const type = (raw as { op?: { type?: unknown } } | null)?.op?.type
  const name = typeof type === 'string' ? type.slice(0, 40) : 'unknown'
  if (typeof type === 'string' && !Object.hasOwn(PHONE_OP_SECTION, type))
    return { reason: NEWER_PHONE, type: name }
  // A phone app of a newer protocol: the person needs a newer Vault, not a list of fields.
  const protocol = (raw as { protocol?: unknown } | null)?.protocol
  if (typeof protocol === 'number' && protocol > PHONE_PROTOCOL)
    return { reason: NEWER_PHONE, type: name }
  return { reason: parsed.success ? INTERNAL : reasonOf(parsed.error), type: name }
}

export class InboxIntake {
  constructor(private readonly deps: IntakeDeps) {}

  /**
   * Pulls and applies what waits; `inboxKey` — derived from the data key (inbox-crypto.ts). `out` is filled as items
   * are applied, so a cycle broken off (offline half-way) still tells what it added.
   */
  async cycle(
    writer: PhoneWriter,
    inboxKey: string,
    out: IntakeOutcome = { applied: 0, rejected: 0, changed: [] },
    rounds = ROUNDS
  ): Promise<IntakeOutcome> {
    await this.answer(writer, inboxKey)
    out.more = false
    for (let round = 0; round < rounds; round++) {
      const { items, more } = await writer.pullInbox()
      for (const item of Array.isArray(items) ? items : []) await this.take(item, inboxKey, out)
      await this.answer(writer, inboxKey)
      out.more = !!more && Array.isArray(items) && items.length > 0
      if (!out.more) break
    }
    return out
  }

  private async take(item: InboxPulledItem, key: string, out: IntakeOutcome): Promise<void> {
    const { ledger, now } = this.deps
    if (typeof item?.id !== 'string' || !INBOX_ID_RE.test(item.id)) return
    const known = ledger.get(item.id)
    if (known) {
      // Handed out again (the answer was lost): answered from the ledger, never applied twice.
      if (known.state === 'applying')
        ledger.finish(item.id, known.op, 'rejected', INTERRUPTED, null, now())
      else ledger.reopen(item.id)
      return
    }
    let json: string
    try {
      json = await openInboxItem(item.id, typeof item.data === 'string' ? item.data : '', key)
    } catch {
      ledger.finish(item.id, 'unknown', 'rejected', UNREADABLE, null, now())
      out.rejected++
      return
    }
    const parsed = parse(item.id, json)
    if ('reason' in parsed) {
      ledger.finish(item.id, parsed.type, 'rejected', parsed.reason, null, now())
      out.rejected++
      return
    }
    const { op } = parsed
    if (!ledger.claim(item.id, op.type, now())) return
    let done: Applied
    try {
      const sections = this.deps.sections()
      const ctx = { api: this.deps.api(), now, madeBy: (id: string) => this.madeBy(id), sections }
      done = await applyOp(ctx, op, sections)
    } catch (e) {
      if (!(e instanceof UserError || e instanceof NotFoundError || e instanceof ZodError))
        log.warn('[phone] inbox item failed', op.type, e instanceof Error ? e.name : typeof e)
      ledger.finish(item.id, op.type, 'rejected', reasonOf(e), null, now())
      out.rejected++
      return
    }
    out.applied++
    for (const t of CHANGED[op.type]) if (!out.changed.includes(t)) out.changed.push(t)
    // The record is made: a ledger that can't be written now never turns it into «Не вдалося додати». The row stays
    // `applying` — handed out again, the item is answered INTERRUPTED («перевірте, чи він з’явився»), never applied twice.
    try {
      ledger.finish(item.id, op.type, 'applied', done.message, done.ref, now())
    } catch (e) {
      log.warn('[phone] inbox ledger', op.type, e instanceof Error ? e.message : String(e))
    }
  }

  private madeBy(id: string): LedgerRow['ref'] {
    const row = this.deps.ledger.get(id)
    return row?.state === 'applied' ? row.ref : null
  }

  /** One sealed answer; too long for the Worker (it never should be) — the state alone. */
  private async ack(row: LedgerRow, key: string, bare = false): Promise<InboxAck> {
    const state = row.state === 'applied' ? 'applied' : 'rejected'
    const result: InboxResult = {
      state,
      message: bare ? null : row.message,
      at: row.doneAt ?? row.receivedAt,
      ref: state === 'applied' && !bare ? row.ref : null
    }
    const sealed = await sealInboxResult(row.id, JSON.stringify(result), key)
    if (sealed.length > INBOX_RESULT_TEXT_MAX && !bare) return this.ack(row, key, true)
    return { id: row.id, state, result: sealed }
  }

  /**
   * Sends the answers the Worker hasn't got yet (sealed for the phone). An answer the Worker refuses never holds up
   * the rest: the batch goes one by one, a refused one once more bare, then it is given up (logged).
   */
  private async answer(writer: PhoneWriter, key: string): Promise<void> {
    const { ledger } = this.deps
    for (;;) {
      const rows = ledger.unacked(INBOX_PULL_MAX)
      if (!rows.length) return
      try {
        await writer.ackInbox(await Promise.all(rows.map((r) => this.ack(r, key))))
      } catch (e) {
        if (!refused(e)) throw e
        for (const r of rows) await this.ackAlone(writer, r, key)
      }
      ledger.markAcked(rows.map((r) => r.id))
      ledger.dropUnreadable()
      if (rows.length < INBOX_PULL_MAX) return
    }
  }

  private async ackAlone(writer: PhoneWriter, row: LedgerRow, key: string): Promise<void> {
    for (const bare of [false, true]) {
      try {
        return await writer.ackInbox([await this.ack(row, key, bare)])
      } catch (e) {
        if (!refused(e)) throw e
      }
    }
    log.warn('[phone] inbox answer refused', row.op)
  }
}
