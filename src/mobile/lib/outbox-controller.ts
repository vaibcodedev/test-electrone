/**
 * Adding on the phone: the outbox of one pairing (PhoneOutbox over the phone's storage) and what the screens show of
 * it — the waiting entries, the ones Vault has just applied (until the snapshot on screen has them), the reason
 * sending stopped and a short notice. No DOM and no React; the pairing's controller owns one (controller.ts).
 */
import {
  PHONE_OP_LABEL,
  phoneOpTitle,
  PhoneOutbox,
  type FlushResult,
  type OutboxApplied,
  type OutboxEntry,
  type OutboxProblem,
  type PhoneFetch,
  type PhoneOp,
  type PhoneOpInput,
  type PhoneSnapshot
} from '@shared/domain/phone'
import { asEdit, editedRecord, editShown, recordName } from '../model/edits'
import type { StartedRun } from '../model/pending'
import { plural } from '@/lib/format/format'
import { outboxStorage, type PhoneStorage } from './storage'

const RECORDS: [string, string, string] = ['запис', 'записи', 'записів']

export const PROBLEM_TEXT: Record<Exclude<OutboxProblem, 'disconnected'>, string> = {
  unsupported:
    'Vault ще не приймає записи з телефона. На комп’ютері оновіть Vault і натисніть Налаштування › Телефон › «Оновити сховище».',
  outdated:
    'Сховище старіше за Vault. На комп’ютері натисніть Налаштування › Телефон › «Оновити сховище» — записи чекають на телефоні.',
  offline: 'Немає зв’язку. Записи чекають на телефоні й підуть, щойно з’явиться мережа.',
  full: 'У сховищі забагато записів, що чекають на Vault. Увімкніть Vault на комп’ютері — він їх забере.',
  failed: 'Не вдалося надіслати записи. Спробую ще раз під час наступного оновлення.'
}

/** How long a notice («Додано у Vault: …») stays. */
const NOTICE_MS = 5000

export interface OutboxView {
  /** Waiting (`queued`, `sent`) and refused entries, in the order they were made. */
  entries: readonly OutboxEntry[]
  /** Applied by Vault, not in the snapshot on screen yet: shown as added, ticks keep their state. */
  recent: readonly OutboxApplied[]
  /**
   * Runs Vault started from entries made here (by the start entry's id): a tick made on such a run before its record
   * reached the phone goes by the start (`startOp`), and shows on Vault's run once that is on screen.
   */
  runs: Readonly<Record<string, StartedRun>>
  problem: Exclude<OutboxProblem, 'disconnected'> | null
  /** For a moment: what Vault has just added, or refused (`refused`). */
  notice: OutboxNotice | null
}

export interface OutboxNotice {
  text: string
  refused: boolean
}

interface Recent {
  applied: OutboxApplied
  /** Snapshots seen since it was applied without the record in them. */
  seen: number
}

/** Longest title a notice repeats: the whole of it is on the entry's card under the notice. */
const NOTICE_TITLE_MAX = 40

/**
 * «Нова ідея «Плагін для Shopify: швидкі…»»: a long title is cut at a word with «…». A change is named by its record
 * (`snapshot`), its new title when it has one.
 */
export const nameOf = (op: PhoneOpInput, snapshot?: PhoneSnapshot | null): string => {
  const edit = snapshot ? asEdit(op as PhoneOp) : null
  const own =
    phoneOpTitle(op) || (edit && snapshot ? recordName(editedRecord(snapshot.sections, edit)) : '')
  const title = own.replace(/\s+/g, ' ').trim()
  if (!title) return PHONE_OP_LABEL[op.type]
  let short = title
  if ([...title].length > NOTICE_TITLE_MAX) {
    const cut = [...title].slice(0, NOTICE_TITLE_MAX).join('')
    const space = cut.lastIndexOf(' ')
    short = `${(space > NOTICE_TITLE_MAX / 2 ? cut.slice(0, space) : cut).replace(/[\s,.:;—–-]+$/, '')}…`
  }
  return `${PHONE_OP_LABEL[op.type]} «${short}»`
}

/** Every record id in a snapshot (any `id` string inside its sections). */
function idsOf(snapshot: PhoneSnapshot): Set<string> {
  const out = new Set<string>()
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) for (const x of v) walk(x)
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v))
        if (k === 'id' && typeof x === 'string') out.add(x)
        else walk(x)
  }
  walk(snapshot.sections)
  return out
}

export class OutboxController {
  private readonly outbox: PhoneOutbox
  private view: OutboxView = { entries: [], recent: [], runs: {}, problem: null, notice: null }
  private recent: Recent[] = []
  private readonly listeners = new Set<() => void>()
  private closed = false
  private noticeTimer: ReturnType<typeof setTimeout> | undefined

  constructor(
    storage: PhoneStorage,
    fetchFn: PhoneFetch,
    pairing: { url: string; read: string },
    private readonly hooks: {
      /** The storage answered 401: the phone was disconnected in Vault. */
      disconnected: () => void
      /** Vault applied something: its record comes with a newer snapshot. */
      applied: () => void
    }
  ) {
    this.outbox = new PhoneOutbox(
      outboxStorage(storage, () => !this.closed),
      fetchFn,
      pairing
    )
    this.outbox.subscribe(() => this.patch({ entries: this.outbox.entries() }))
  }

  load(): Promise<void> {
    return this.outbox.load()
  }

  getView = (): OutboxView => this.view

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  private patch(patch: Partial<OutboxView>): void {
    if (this.closed) return
    this.view = { ...this.view, ...patch }
    for (const l of this.listeners) l()
  }

  private say(text: string, refused = false): void {
    const notice = { text, refused }
    clearTimeout(this.noticeTimer)
    this.patch({ notice })
    this.noticeTimer = setTimeout(() => this.patch({ notice: null }), NOTICE_MS)
  }

  /** A word over the screen for a moment, where the adding notices show («Менше хвилини — час не записано»). */
  notify(text: string): void {
    this.say(text)
  }

  /** Queues an operation (checked by the shared schema; throws when it doesn't pass) and tries to send it. */
  async add(input: PhoneOpInput, snapshot: PhoneSnapshot | null): Promise<OutboxEntry> {
    const entry = await this.outbox.add(input)
    void this.flush(snapshot)
    return entry
  }

  async tick(
    target: { run: string } | { startOp: string },
    item: string,
    done: boolean,
    snapshot: PhoneSnapshot | null
  ): Promise<void> {
    await this.outbox.tick(target, item, done)
    void this.flush(snapshot)
  }

  dismiss(id: string): Promise<void> {
    return this.outbox.dismiss(id)
  }

  /** Entries that never reached Vault's database: what disconnecting would lose. */
  unsent(): OutboxEntry[] {
    return this.outbox.entries().filter((e) => e.state !== 'rejected')
  }

  /** Sends what waits with the inbox key of `snapshot` (the newest on screen) and asks what became of it. */
  async flush(snapshot: PhoneSnapshot | null): Promise<void> {
    if (this.closed) return
    let result: FlushResult
    try {
      result = await this.outbox.flush(snapshot?.inbox?.key)
    } catch {
      return this.patch({ problem: 'failed' })
    }
    if (this.closed) return
    if (result.problem === 'disconnected') return this.hooks.disconnected()
    if (result.applied.length) {
      // A record already in the snapshot on screen (published before the answer was read) is simply there.
      const ids = snapshot ? idsOf(snapshot) : new Set<string>()
      // A change is of a record already there: it stays until a newer snapshot shows it (seen).
      const fresh = result.applied.filter((a) => asEdit(a.entry.op) || !a.ref || !ids.has(a.ref.id))
      this.recent = [...this.recent, ...fresh.map((applied) => ({ applied, seen: 0 }))]
      const runs = { ...this.view.runs }
      for (const a of result.applied)
        if (a.entry.op.type === 'checklist.start' && a.ref?.type === 'checklist')
          runs[a.entry.id] = { run: a.ref.id, template: a.entry.op.templateId }
      this.patch({ recent: this.recent.map((r) => r.applied), runs })
      const shown = result.applied.filter((a) => a.entry.op.type !== 'checklist.tick')
      const [first] = shown
      const verb = shown.every((a) => asEdit(a.entry.op)) ? 'Збережено' : 'Додано'
      if (first)
        this.say(
          shown.length > 1
            ? `${verb} у Vault: ${shown.length} ${plural(shown.length, RECORDS)}`
            : `${verb} у Vault: ${nameOf(first.entry.op, snapshot)}${first.message ? `. ${first.message}` : ''}`
        )
      this.hooks.applied()
    }
    const refused = result.rejected.length
    if (refused)
      this.say(
        refused > 1
          ? `Vault не додав ${refused} ${plural(refused, RECORDS)} — причини в їхніх розділах`
          : `Vault не ${asEdit(result.rejected[0].op) ? 'зберіг' : 'додав'}: ${nameOf(result.rejected[0].op, snapshot)} — причина в розділі`,
        true
      )
    this.patch({ problem: result.problem })
  }

  /**
   * A newer snapshot is on screen: what Vault applied leaves the «just added» list once its record is there (ticks and
   * records without a ref — with the first newer snapshot, a record not found — with the second; a change — once its
   * record is a newer version, or with the first newer snapshot when that can't be told).
   */
  seen(snapshot: PhoneSnapshot): void {
    if (!this.recent.length) return
    const ids = idsOf(snapshot)
    this.recent = this.recent
      .map((r) => ({ ...r, seen: r.seen + 1 }))
      .filter((r) => {
        const ref = r.applied.ref
        const edit = asEdit(r.applied.entry.op)
        if (edit) return editShown(snapshot, edit) === false && r.seen < 2
        if (!ref || r.applied.entry.op.type === 'checklist.tick') return false
        return !ids.has(ref.id) && r.seen < 2
      })
    this.patch({ recent: this.recent.map((r) => r.applied) })
  }

  /** The pairing is gone: nothing is written or announced any more. */
  close(): void {
    clearTimeout(this.noticeTimer)
    this.closed = true
    this.listeners.clear()
  }
}
