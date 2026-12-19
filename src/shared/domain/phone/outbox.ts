/**
 * The phone's side of adding and changing: a queue that works offline. A form calls `add` (checked by the same schema Vault uses,
 * kept on the phone at once); `flush` seals and sends what waits, in order, then asks what became of what was sent.
 * Applied entries leave the queue (flush returns them, with what was made); refused ones stay with Vault's reason
 * until `dismiss`. An entry keeps its id for ever: sending it again never makes a second record (protocol.ts).
 *
 * Storage is a port. How the phone app wires it up and what its forms send — outbox-types.ts. Two copies of the app open
 * on one phone (a tab and the installed app) share it: every change reads the queue again and writes it back under
 * the storage's lock (`exclusive`), an entry is sealed and sent under it too — never one copy's list over the other's.
 */
import { PhoneHttpError, type PhoneFetch } from './client'
import { randomBytes, toBase64Url } from './encoding'
import { PhoneInboxClient } from './inbox-client'
import { importInboxKey, sealInboxItem } from './inbox-crypto'
import {
  INBOX_ITEM_FORMAT,
  phoneOpSchema,
  type InboxItem,
  type InboxResult,
  type PhoneOpInput
} from './ops'
import { joinEdit, openAnswer, problemOf, validEntry, withAnswers } from './outbox-queue'
import {
  INBOX_ITEM_TEXT_MAX,
  INBOX_STATUS_MAX,
  PHONE_PROTOCOL,
  type InboxStatusItem
} from './protocol'
import {
  OUTBOX_NOT_TAKEN,
  OUTBOX_TOO_LARGE,
  type FlushResult,
  type OutboxEntry,
  type OutboxProblem,
  type OutboxStorage
} from './outbox-types'

/** A change of the queue: the new list (the same one — nothing to write) and what the caller gets. */
type Change<T> = { list: OutboxEntry[]; out: T }

export class PhoneOutbox {
  private list: OutboxEntry[] = []
  private readonly listeners = new Set<() => void>()
  private flushing: Promise<FlushResult> | null = null
  /** Changes of this copy, one after another (the storage's lock orders them with the other copies'). */
  private chain: Promise<unknown> = Promise.resolve()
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
    await this.change(async (kept) => {
      // Not even an entry with an operation (junk in the storage): nothing there to show or copy.
      const bad = kept.filter((e) => !validEntry(e) && typeof e?.op === 'object' && e.op !== null)
      if (bad.length) await this.storage.setAside(bad)
      return {
        list: kept.every(validEntry) ? kept : kept.filter(validEntry),
        out: null
      }
    })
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

  /**
   * Reads the queue again, changes it, writes it back — under the storage's lock, so another copy of the app never
   * writes its older list over this change. Entries another version made stay in the storage, not in `entries()`.
   */
  private change<T>(fn: (list: OutboxEntry[]) => Change<T> | Promise<Change<T>>): Promise<T> {
    const run = async (): Promise<T> => {
      const fresh = (await this.storage.load()).filter(Boolean)
      const { list, out } = await fn(fresh)
      if (list !== fresh) await this.storage.save(list)
      this.list = list.filter(validEntry)
      return out
    }
    const { storage } = this
    const next = this.chain.then(() => (storage.exclusive ? storage.exclusive(run) : run()))
    this.chain = next.catch(() => undefined)
    return next.finally(() => this.emit())
  }

  /**
   * Queues an operation; throws ZodError when the form's values don't pass (show its issues; check with
   * `phoneOpSchema.safeParse` first to avoid the throw). Works offline.
   */
  async add(input: PhoneOpInput): Promise<OutboxEntry> {
    const op = phoneOpSchema.parse(input)
    return this.change((list) => {
      const merged = joinEdit(list, op)
      if (merged) return { list: list.map((e) => (e.id === merged.id ? merged : e)), out: merged }
      const entry: OutboxEntry = {
        id: toBase64Url(randomBytes(16)),
        op,
        createdAt: this.now(),
        state: 'queued',
        message: null
      }
      return { list: [...list, entry], out: entry }
    })
  }

  /**
   * A tick in a checklist run. `run` — the run's id (from the snapshot), or `startOp` — the id of the entry that starts
   * it, with the template's item id. While that start waits (not sent) the tick joins it, otherwise it is its own entry.
   * `card` — a sub-task of a card: a tick of the same one not sent yet is replaced, not followed.
   */
  async tick(
    target: { run: string } | { startOp: string } | { card: string },
    item: string,
    done: boolean
  ): Promise<OutboxEntry> {
    if ('card' in target) return this.tickCard(target.card, item, done)
    const at = this.now()
    if ('startOp' in target) {
      const joined = await this.change((list): Change<OutboxEntry | null> => {
        const start = list.find((e) => e.id === target.startOp)
        if (start?.state !== 'queued' || start.op.type !== 'checklist.start')
          return { list, out: null }
        const ticks = [...start.op.ticks.filter((t) => t.item !== item), { item, done, at }]
        const entry = { ...start, op: phoneOpSchema.parse({ ...start.op, ticks }) }
        return { list: list.map((e) => (e.id === start.id ? entry : e)), out: entry }
      })
      if (joined) return joined
      return this.add({ type: 'checklist.tick', startOp: target.startOp, item, done, at })
    }
    return this.add({ type: 'checklist.tick', run: target.run, item, done, at })
  }

  private async tickCard(card: string, check: string, done: boolean): Promise<OutboxEntry> {
    const op = { type: 'card.tick' as const, id: card, check, done }
    const replaced = await this.change((list): Change<OutboxEntry | null> => {
      const queued = list.find(
        (e) =>
          e.state === 'queued' &&
          e.op.type === 'card.tick' &&
          e.op.id === card &&
          e.op.check === check
      )
      if (!queued) return { list, out: null }
      const entry = { ...queued, op: phoneOpSchema.parse(op) }
      return { list: list.map((e) => (e.id === queued.id ? entry : e)), out: entry }
    })
    return replaced ?? this.add(op)
  }

  /** Removes a refused entry (or cancels one not sent yet); a sent one stays — Vault may be applying it. */
  async dismiss(id: string): Promise<void> {
    await this.change((list) => ({
      list: list.filter((e) => e.id !== id || e.state === 'sent'),
      out: null
    }))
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
    // Only what still waits needs the key: refused entries alone are no reason to ask for an update.
    const waits = this.list.some((e) => e.state !== 'rejected')
    if (!inboxKey) return { ...out, problem: waits ? 'unsupported' : null }
    const key = await this.cryptoKey(inboxKey)
    out.problem = await this.send(key, out)
    if (!out.problem || out.problem === 'offline' || out.problem === 'full')
      out.problem = (await this.ask(key, out)) ?? out.problem
    return out
  }

  /** Sends the queued entries one by one: each is read, sealed, sent and marked under the lock (`change`). */
  private async send(key: CryptoKey, out: FlushResult): Promise<OutboxProblem | null> {
    const tried = new Set<string>()
    for (;;) {
      const step = await this.change(
        async (list): Promise<Change<OutboxProblem | 'done' | null>> => {
          const entry = list.find((e) => e.state === 'queued' && !tried.has(e.id))
          if (!entry) return { list, out: 'done' }
          tried.add(entry.id)
          const next = await this.sendOne(entry, key, out)
          if ('problem' in next) return { list, out: next.problem }
          return { list: list.map((x) => (x.id === entry.id ? { ...x, ...next } : x)), out: null }
        }
      )
      if (step === 'done') return null
      if (step) return step
    }
  }

  private async sendOne(
    entry: OutboxEntry,
    key: CryptoKey,
    out: FlushResult
  ): Promise<Pick<OutboxEntry, 'state' | 'message'> | { problem: OutboxProblem }> {
    const item: InboxItem = {
      format: INBOX_ITEM_FORMAT,
      protocol: PHONE_PROTOCOL,
      id: entry.id,
      createdAt: entry.createdAt,
      op: entry.op
    }
    const sealed = await sealInboxItem(entry.id, JSON.stringify(item), key)
    let next: Pick<OutboxEntry, 'state' | 'message'>
    if (sealed.length > INBOX_ITEM_TEXT_MAX) next = { state: 'rejected', message: OUTBOX_TOO_LARGE }
    else {
      try {
        await this.client.put(entry.id, sealed)
        next = { state: 'sent', message: null }
        out.sent++
      } catch (e) {
        if (!(e instanceof PhoneHttpError && (e.status === 413 || e.status === 400)))
          return { problem: await this.problemOf(e) }
        next = {
          state: 'rejected',
          message: e.status === 413 ? OUTBOX_TOO_LARGE : OUTBOX_NOT_TAKEN
        }
      }
    }
    if (next.state === 'rejected') out.rejected.push({ ...entry, ...next })
    return next
  }

  /** Vault's answers to the sent entries (asked outside the lock, applied to the queue as it is then). */
  private async ask(key: CryptoKey, out: FlushResult): Promise<OutboxProblem | null> {
    const sent = this.list.filter((e) => e.state === 'sent').map((e) => e.id)
    for (let i = 0; i < sent.length; i += INBOX_STATUS_MAX) {
      let states: InboxStatusItem[]
      try {
        states = await this.client.status(sent.slice(i, i + INBOX_STATUS_MAX))
      } catch (e) {
        return this.problemOf(e)
      }
      const results = new Map<string, InboxResult | null>()
      for (const s of states)
        if (s.state === 'applied' || s.state === 'rejected')
          results.set(s.id, await openAnswer(s.id, s.result, key))
      await this.change((list) => ({ list: withAnswers(list, states, results, out), out: null }))
    }
    return null
  }
}
