/**
 * The outbox's pure parts (outbox.ts does the sending and the storage): which entries this version takes, how a change
 * of a record joins the one still waiting, what a network failure means, and Vault's answers applied to the queue.
 */
import { PhoneDataError, PhoneHttpError, PhoneNetworkError } from './client'
import { PhoneCryptoError } from './crypto'
import { openInboxResult } from './inbox-crypto'
import { inboxResultSchema, phoneOpSchema, type InboxResult, type PhoneOp } from './ops'
import { editPatch, isEditOp } from './ops-edit'
import type { InboxStatusItem } from './protocol'
import type { FlushResult, OutboxEntry, OutboxProblem } from './outbox-types'

/** An entry this version's schema takes. */
export const validEntry = (e: OutboxEntry): boolean => phoneOpSchema.safeParse(e?.op).success

export const problemOf = (e: unknown): OutboxProblem => {
  if (e instanceof PhoneNetworkError) return 'offline'
  if (e instanceof PhoneHttpError) {
    if (e.status === 404 && e.code === 'not-found') return 'outdated'
    if (e.code === 'inbox-full') return 'full'
    if (e.status === 404 || e.status >= 500 || e.status === 429) return 'offline'
  }
  return 'failed'
}

/**
 * A change of a record joins the change of the same record still waiting here (not sent: sending holds the lock):
 * its fields over the older ones (checklist items by id), the version first seen kept — Vault checks the record
 * against what the phone saw before either change. Null — nothing to join.
 */
export function joinEdit(list: readonly OutboxEntry[], op: PhoneOp): OutboxEntry | null {
  if (!isEditOp(op.type)) return null
  const id = (op as { id: string }).id
  const older = list.find(
    (e) => e.state === 'queued' && e.op.type === op.type && (e.op as { id?: string }).id === id
  )
  if (!older) return null
  const patch = editPatch(op)
  const was = older.op as Record<string, unknown>
  if (Array.isArray(patch.items) && Array.isArray(was.items)) {
    const items = new Map<string, unknown>(
      [...was.items, ...patch.items].map((i: { id: string }) => [i.id, i])
    )
    patch.items = [...items.values()]
  }
  return { ...older, op: phoneOpSchema.parse({ ...was, ...patch }) }
}

/** Vault's sealed answer to an entry; null — none, or not one this phone can read. */
export async function openAnswer(
  id: string,
  sealed: string | null,
  key: CryptoKey
): Promise<InboxResult | null> {
  if (!sealed) return null
  try {
    const parsed = inboxResultSchema.safeParse(JSON.parse(await openInboxResult(id, sealed, key)))
    return parsed.success ? parsed.data : null
  } catch (e) {
    if (e instanceof PhoneCryptoError || e instanceof SyntaxError || e instanceof PhoneDataError)
      return null
    throw e
  }
}

/**
 * The queue with the Worker's answers: applied entries leave it (into `out.applied`), refused ones stay with the reason
 * (`out.rejected`), unknown ones (the storage was wiped) are queued again — Vault never applies an id twice. Only
 * entries still `sent` in this list: another copy of the app may have taken the answer first.
 */
export function withAnswers(
  list: OutboxEntry[],
  states: readonly InboxStatusItem[],
  results: ReadonlyMap<string, InboxResult | null>,
  out: FlushResult
): OutboxEntry[] {
  let next = list
  for (const s of states) {
    const entry = next.find((e) => e.id === s.id)
    if (!entry || entry.state !== 'sent' || s.state === 'pending') continue
    if (s.state === 'unknown') {
      next = next.map((e) => (e.id === s.id ? { ...e, state: 'queued' } : e))
      continue
    }
    const result = results.get(s.id) ?? null
    if (s.state === 'applied') {
      next = next.filter((e) => e.id !== s.id)
      out.applied.push({
        entry,
        message: result?.message ?? null,
        ref: result?.ref ?? null,
        at: result?.at
      })
    } else {
      const refused = { ...entry, state: 'rejected' as const, message: result?.message ?? null }
      next = next.map((e) => (e.id === s.id ? refused : e))
      out.rejected.push(refused)
    }
  }
  return next
}
