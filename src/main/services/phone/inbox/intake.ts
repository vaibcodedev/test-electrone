/**
 * Taking what the phone added: answers the Worker hasn't got yet go first, then pull → open → check → apply → answer,
 * a batch at a time. Everything from the phone is untrusted here: sealed with the inbox key (else refused), checked by
 * the shared schemas, applied only through the modules' create paths. Each item is applied at most once (ledger.ts).
 */
import { ZodError } from 'zod'
import type { EntityType } from '@shared/entity-types'
import type { PhoneWriter } from '@shared/domain/phone/client'
import { openInboxItem, sealInboxResult } from '@shared/domain/phone/inbox-crypto'
import {
  inboxItemSchema,
  PHONE_OP_SECTION,
  type InboxResult,
  type PhoneOp
} from '@shared/domain/phone/ops'
import {
  INBOX_ID_RE,
  INBOX_PULL_MAX,
  type InboxAck,
  type InboxPulledItem
} from '@shared/domain/phone/protocol'
import type { PhoneSection } from '@shared/domain/phone/snapshot'
import { describeZodError } from '@shared/zod-locale'
import { log } from '../../../core/logger'
import { NotFoundError, UserError } from '../../../core/util'
import { applyOp, CHANGED } from './apply'
import type { InboxLedger, LedgerRow } from './ledger'
import type { InboxApi } from './types'

export const UNREADABLE =
  'Vault не зміг розшифрувати запис — його зроблено до «Від’єднати телефон» або іншим кодом'
export const NEWER_PHONE = 'Цей запис потребує новішого Vault — оновіть Vault на комп’ютері'
export const INTERRUPTED =
  'Vault закрився, поки додавав цей запис — перевірте, чи він з’явився, і за потреби додайте ще раз'
export const INTERNAL = 'Не вдалося додати — подробиці в журналі Vault'

/** Pulls per cycle at most: a long queue is taken over the next cycles, the main thread is not held. */
const ROUNDS = 8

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
    out: IntakeOutcome = { applied: 0, rejected: 0, changed: [] }
  ): Promise<IntakeOutcome> {
    await this.answer(writer, inboxKey)
    for (let round = 0; round < ROUNDS; round++) {
      const { items, more } = await writer.pullInbox()
      for (const item of Array.isArray(items) ? items : []) await this.take(item, inboxKey, out)
      await this.answer(writer, inboxKey)
      if (!more || !Array.isArray(items) || !items.length) break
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
    try {
      const ctx = { api: this.deps.api(), now, madeBy: (id: string) => this.madeBy(id) }
      const done = await applyOp(ctx, op, this.deps.sections())
      ledger.finish(item.id, op.type, 'applied', done.message, done.ref, now())
      out.applied++
      for (const t of CHANGED[op.type]) if (!out.changed.includes(t)) out.changed.push(t)
    } catch (e) {
      if (!(e instanceof UserError || e instanceof NotFoundError || e instanceof ZodError))
        log.warn('[phone] inbox item failed', op.type, e instanceof Error ? e.name : typeof e)
      ledger.finish(item.id, op.type, 'rejected', reasonOf(e), null, now())
      out.rejected++
    }
  }

  private madeBy(id: string): LedgerRow['ref'] {
    const row = this.deps.ledger.get(id)
    return row?.state === 'applied' ? row.ref : null
  }

  /** Sends the answers the Worker hasn't got yet (sealed for the phone). */
  private async answer(writer: PhoneWriter, key: string): Promise<void> {
    const { ledger } = this.deps
    for (;;) {
      const rows = ledger.unacked(INBOX_PULL_MAX)
      if (!rows.length) return
      const items = await Promise.all(
        rows.map(async (r): Promise<InboxAck> => {
          const state = r.state === 'applied' ? 'applied' : 'rejected'
          const result: InboxResult = {
            state,
            message: r.message,
            at: r.doneAt ?? r.receivedAt,
            ref: state === 'applied' ? r.ref : null
          }
          return {
            id: r.id,
            state,
            result: await sealInboxResult(r.id, JSON.stringify(result), key)
          }
        })
      )
      await writer.ackInbox(items)
      ledger.markAcked(rows.map((r) => r.id))
      if (rows.length < INBOX_PULL_MAX) return
    }
  }
}
