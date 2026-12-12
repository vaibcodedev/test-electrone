/**
 * The outbox's types — and the contract for the phone app's forms (outbox.ts does the work).
 *
 * Wiring (src/mobile):
 *  - one PhoneOutbox per pairing: `new PhoneOutbox(storage, fetch, { url, read })`, then `load()`; storage — an
 *    OutboxStorage over the app's IndexedDB «kv» store (key «outbox»), so «Від’єднати» (storage.wipe) drops it too;
 *  - adding is offered only when the newest snapshot has `inbox` and `inbox.sections` lists the section
 *    (PHONE_OP_SECTION says which section an operation belongs to); no `inbox` — Vault or the storage is older:
 *    show «Оновіть Vault і натисніть “Оновити сховище”» instead of the forms;
 *  - forms build a PhoneOpInput (ops-records.ts / ops-finance.ts — the same limits and defaults as the desktop; use
 *    `phoneOpSchema.safeParse` for field errors) and call `add`; choice lists: projects, clients, checklist
 *    templates, debts and plans — from the snapshot's sections (their ids), platforms — `inbox.platforms`,
 *    currencies and categories — the shared enums (CURRENCIES, EXPENSE_INPUT_CATEGORIES with their labels…);
 *  - `flush(snapshot.inbox?.key)` after `add`, when the app opens or comes online, and after each refresh: it
 *    sends, then asks; show `applied` (a toast, e.g. «Додано у Vault»), `rejected` (entry.message — Vault's reason)
 *    and `problem` (OutboxProblem below); `disconnected` — as the reader's 401: the controller disconnects;
 *  - waiting entries (`entries()`, `subscribe`) are shown where they will appear, marked «Чекає на Vault»
 *    (`queued` / `sent`); PHONE_OP_LABEL / phoneOpTitle name them; a refused one offers «Прибрати» (`dismiss`);
 *  - checklists: «Запустити» → `add({ type: 'checklist.start', templateId, title, projectId })`; ticks in a run from
 *    the snapshot → `tick({ run }, item.id, done)`; in a run started here and not in a snapshot yet →
 *    `tick({ startOp: entry.id }, templateItemId, done)` (show it as the template's items with those ticks). Once
 *    applied, `applied[].ref.id` is the run's id in the next snapshot.
 *  - «Редагувати» (only when `inbox.edits`): the record's form with its values; `add` an edit operation (ops-edit.ts)
 *    with the changed fields and the version seen — a change of the same record still queued joins it.
 * The phone never deletes a record.
 */
import type { InboxResult, PhoneOp } from './ops'

/** `queued` — not sent yet; `sent` — in the storage, Vault hasn't answered; `rejected` — Vault refused it. */
export type OutboxState = 'queued' | 'sent' | 'rejected'

export interface OutboxEntry {
  /** The inbox item's id (made here, never changes). */
  id: string
  /** The operation as checked by phoneOpSchema. */
  op: PhoneOp
  createdAt: number
  state: OutboxState
  /** rejected — why (Vault's words, or the storage's); otherwise null. */
  message: string | null
}

/** An entry Vault has applied: gone from the queue. `ref` — what was made (find it in the next snapshot). */
export interface OutboxApplied {
  entry: OutboxEntry
  message: string | null
  ref: InboxResult['ref']
  /**
   * When Vault applied it (Vault's clock, as the snapshot's `createdAt`): a snapshot made since has it. Absent — the
   * answer couldn't be read.
   */
  at?: number
}

export interface OutboxStorage {
  load(): Promise<OutboxEntry[]>
  save(entries: OutboxEntry[]): Promise<void>
  /**
   * Kept entries this app's schema no longer takes (made by another version of the app): added to what the person sees
   * to copy («lost»), never dropped unseen. Called before they leave the queue.
   */
  setAside(entries: OutboxEntry[]): Promise<void>
  /**
   * Runs `fn` while no other copy of the app open on this phone changes the queue (the phone app: Web Locks). Absent —
   * one copy only (tests, stories).
   */
  exclusive?<T>(fn: () => Promise<T>): Promise<T>
}

/**
 * Why sending stopped (entries stay queued, a later flush continues): `unsupported` — no inbox key yet (Vault or the
 * storage is older: «Оновити сховище» on the computer, then a new snapshot); `offline`; `outdated` — the storage has no
 * inbox routes; `full` — too much waits for Vault (switch the computer on); `disconnected` — the phone was disconnected
 * in Vault (401: forget the pairing, as the reader does); `failed` — anything else.
 */
export type OutboxProblem =
  'unsupported' | 'offline' | 'outdated' | 'full' | 'disconnected' | 'failed'

export interface FlushResult {
  sent: number
  applied: OutboxApplied[]
  /** Refused since the last flush. */
  rejected: OutboxEntry[]
  problem: OutboxProblem | null
}

export const OUTBOX_TOO_LARGE = 'Запис завеликий для надсилання — скоротіть текст'
export const OUTBOX_NOT_TAKEN = 'Сховище не прийняло запис'

export class MemoryOutboxStorage implements OutboxStorage {
  entries: OutboxEntry[] = []
  aside: OutboxEntry[] = []
  async load(): Promise<OutboxEntry[]> {
    return structuredClone(this.entries)
  }
  async save(entries: OutboxEntry[]): Promise<void> {
    this.entries = structuredClone(entries)
  }
  async setAside(entries: OutboxEntry[]): Promise<void> {
    this.aside = [...this.aside, ...structuredClone(entries)]
  }
}
