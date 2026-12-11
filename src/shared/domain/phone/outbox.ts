/**
 * The phone's side of adding and changing: a queue that works offline. A form calls `add` (checked by the same schema Vault uses,
 * kept on the phone at once); `flush` seals and sends what waits, in order, then asks what became of what was sent.
 * Applied entries leave the queue (flush returns them, with what was made); refused ones stay with Vault's reason
 * until `dismiss`. An entry keeps its id for ever: sending it again never makes a second record (protocol.ts).
 *
 * Storage is a port. How the phone app wires it up and what its forms send — outbox-types.ts.
 */
import { PhoneDataError, PhoneHttpError, PhoneNetworkError, type PhoneFetch } from './client'
import { PhoneCryptoError } from './crypto'
import { randomBytes, toBase64Url } from './encoding'
import { PhoneInboxClient } from './inbox-client'
import { importInboxKey, openInboxResult, sealInboxItem } from './inbox-crypto'
import {
  INBOX_ITEM_FORMAT,
  inboxResultSchema,
  phoneOpSchema,
  type InboxItem,
  type InboxResult,
  type PhoneOp,
  type PhoneOpInput
} from './ops'
import { editPatch, isEditOp } from './ops-edit'
import { INBOX_ITEM_TEXT_MAX, INBOX_STATUS_MAX, PHONE_PROTOCOL } from './protocol'
import {
  OUTBOX_NOT_TAKEN,
  OUTBOX_TOO_LARGE,
  type FlushResult,
  type OutboxEntry,
  type OutboxProblem,
  type OutboxStorage
} from './outbox-types'

const problemOf = (e: unknown): OutboxProblem => {
  if (e instanceof PhoneNetworkError) return 'offline'
  if (e instanceof PhoneHttpError) {
    if (e.status === 404 && e.code === 'not-found') return 'outdated'
    if (e.code === 'inbox-full') return 'full'
    if (e.status === 404 || e.status >= 500 || e.status === 429) return 'offline'
  }
  return 'failed'
}

export class PhoneOutbox {
  private list: OutboxEntry[] = []
  private readonly listeners = new Set<() => void>()
  private flushing: Promise<FlushResult> | null = null
  private key: { text: string; key: Promise<CryptoKey> } | null = null
  private readonly client: PhoneInboxClient

  constructor(
    private readonly storage: OutboxStorage,
    fetchFn: PhoneFetch,
    pairing: { url: string; read: string },
    private readonly now: () => number = Date.now
  ) {
    this.client = new PhoneInboxClient(fetchFn, pairing)
  }

  /**
   * Reads what was kept (call once at start, before anything else). An entry this version's schema no longer takes is
   * set aside for the person to copy (storage.setAside), never dropped unseen nor sent.
   */
  async load(): Promise<void> {
    const kept = await this.storage.load()
    const ok = (e: OutboxEntry): boolean => phoneOpSchema.safeParse(e?.op).success
    // Not even an entry with an operation (junk in the storage): nothing there to show or copy.
    const bad = kept.filter((e) => !ok(e) && typeof e?.op === 'object' && e.op !== null)
    this.list = kept.filter(ok)
    if (bad.length) await this.storage.setAside(bad)
    if (this.list.length !== kept.length) await this.storage.save(this.list)
    this.emit()
  }

  /** Every entry in the order they were made: waiting, sent, refused. */
  entries = (): readonly OutboxEntry[] => this.list

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  private emit(): void {
    for (const l of this.listeners) l()
  }

  private async save(): Promise<void> {
    await this.storage.save(this.list)
    this.emit()
  }

  /**
   * Queues an operation; throws ZodError when the form's values don't pass (show its issues; check with
   * `phoneOpSchema.safeParse` first to avoid the throw). Works offline.
   */
  async add(input: PhoneOpInput): Promise<OutboxEntry> {
    const op = phoneOpSchema.parse(input)
    const joined = await this.join(op)
    if (joined) return joined
    const entry: OutboxEntry = {
      id: toBase64Url(randomBytes(16)),
      op,
      createdAt: this.now(),
      state: 'queued',
      message: null
    }
    this.list = [...this.list, entry]
    await this.save()
    return entry
  }

  /**
   * A change of a record joins the change of the same record still waiting here (not sent, no flush running): its
   * fields over the older ones (checklist items by id), the version first seen kept — Vault checks the record against
   * what the phone saw before either change. Null — nothing to join.
   */
  private async join(op: PhoneOp): Promise<OutboxEntry | null> {
    if (!isEditOp(op.type) || this.flushing) return null
    const id = (op as { id: string }).id
    const older = this.list.find(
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
    const merged = { ...older, op: phoneOpSchema.parse({ ...was, ...patch }) }
    this.list = this.list.map((e) => (e.id === older.id ? merged : e))
    await this.save()
    return merged
  }

  /**
   * A tick in a checklist run. `run` — the run's id (from the snapshot), or `startOp` — the id of the entry that starts
   * it, with the template's item id. While that start waits (not sent, no flush running) the tick joins it, otherwise
   * it is its own entry.
   */
  async tick(
    target: { run: string } | { startOp: string },
    item: string,
    done: boolean
  ): Promise<OutboxEntry> {
    const at = this.now()
    if ('startOp' in target) {
      const start = this.list.find((e) => e.id === target.startOp)
      // Not while a flush may be sealing it: the tick would be lost with the older copy.
      if (!this.flushing && start?.state === 'queued' && start.op.type === 'checklist.start') {
        const ticks = [...start.op.ticks.filter((t) => t.item !== item), { item, done, at }]
        const op = phoneOpSchema.parse({ ...start.op, ticks })
        this.list = this.list.map((e) => (e.id === start.id ? { ...e, op } : e))
        await this.save()
        return { ...start, op }
      }
      return this.add({ type: 'checklist.tick', startOp: target.startOp, item, done, at })
    }
    return this.add({ type: 'checklist.tick', run: target.run, item, done, at })
  }

  /** Removes a refused entry (or cancels one not sent yet); a sent one stays — Vault may be applying it. */
  async dismiss(id: string): Promise<void> {
    this.list = this.list.filter((e) => e.id !== id || e.state === 'sent')
    await this.save()
  }

  /**
   * Sends what waits and asks about what was sent. `inboxKey` — `snapshot.inbox.key` of the newest snapshot
   * (undefined — Vault doesn't take additions yet: nothing is sent). One flush at a time.
   */
  flush(inboxKey: string | undefined): Promise<FlushResult> {
    this.flushing ??= this.run(inboxKey).finally(() => (this.flushing = null))
    return this.flushing
  }

  /**
   * A 401 on the inbox is not proof of a disconnected phone: a Worker without the inbox (older, rolled back) answers
   * its routes as owner routes — 401 too. The snapshot route tells them apart.
   */
  private async problemOf(e: unknown): Promise<OutboxProblem> {
    if (!(e instanceof PhoneHttpError && e.status === 401)) return problemOf(e)
    const reads = await this.client.reads().catch(() => null)
    return reads === false ? 'disconnected' : reads ? 'outdated' : 'offline'
  }

  private cryptoKey(text: string): Promise<CryptoKey> {
    if (this.key?.text !== text) this.key = { text, key: importInboxKey(text) }
    return this.key.key
  }

  private async run(inboxKey: string | undefined): Promise<FlushResult> {
    const out: FlushResult = { sent: 0, applied: [], rejected: [], problem: null }
    if (!inboxKey) return { ...out, problem: this.list.length ? 'unsupported' : null }
    const key = await this.cryptoKey(inboxKey)
    out.problem = await this.send(key, out)
    if (!out.problem || out.problem === 'offline' || out.problem === 'full')
      out.problem = (await this.ask(key, out)) ?? out.problem
    return out
  }

  private async send(key: CryptoKey, out: FlushResult): Promise<OutboxProblem | null> {
    for (const entry of this.list.filter((e) => e.state === 'queued')) {
      const item: InboxItem = {
        format: INBOX_ITEM_FORMAT,
        protocol: PHONE_PROTOCOL,
        id: entry.id,
        createdAt: entry.createdAt,
        op: entry.op
      }
      const sealed = await sealInboxItem(entry.id, JSON.stringify(item), key)
      let next: Pick<OutboxEntry, 'state' | 'message'>
      if (sealed.length > INBOX_ITEM_TEXT_MAX)
        next = { state: 'rejected', message: OUTBOX_TOO_LARGE }
      else {
        try {
          await this.client.put(entry.id, sealed)
          next = { state: 'sent', message: null }
          out.sent++
        } catch (e) {
          if (e instanceof PhoneHttpError && (e.status === 413 || e.status === 400))
            next = {
              state: 'rejected',
              message: e.status === 413 ? OUTBOX_TOO_LARGE : OUTBOX_NOT_TAKEN
            }
          else return this.problemOf(e)
        }
      }
      this.list = this.list.map((x) => (x.id === entry.id ? { ...x, ...next } : x))
      if (next.state === 'rejected') out.rejected.push({ ...entry, ...next })
      await this.save()
    }
    return null
  }

  /** Vault's answers to the sent entries. */
  private async ask(key: CryptoKey, out: FlushResult): Promise<OutboxProblem | null> {
    const sent = this.list.filter((e) => e.state === 'sent').map((e) => e.id)
    for (let i = 0; i < sent.length; i += INBOX_STATUS_MAX) {
      let states
      try {
        states = await this.client.status(sent.slice(i, i + INBOX_STATUS_MAX))
      } catch (e) {
        return this.problemOf(e)
      }
      for (const s of states) {
        const entry = this.list.find((e) => e.id === s.id)
        if (!entry || entry.state !== 'sent' || s.state === 'pending') continue
        // Unknown: the storage lost it (wiped): sent again — Vault never applies an id twice.
        if (s.state === 'unknown') {
          this.list = this.list.map((e) => (e.id === s.id ? { ...e, state: 'queued' } : e))
          continue
        }
        const result = await this.answer(s.id, s.result, key)
        if (s.state === 'applied') {
          this.list = this.list.filter((e) => e.id !== s.id)
          out.applied.push({ entry, message: result?.message ?? null, ref: result?.ref ?? null })
        } else {
          const refused = { ...entry, state: 'rejected' as const, message: result?.message ?? null }
          this.list = this.list.map((e) => (e.id === s.id ? refused : e))
          out.rejected.push(refused)
        }
      }
      await this.save()
    }
    return null
  }

  private async answer(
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
}
