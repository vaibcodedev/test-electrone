/**
 * What was added on this phone, where it will appear: waiting entries, refused ones and those Vault has just applied
 * (until the snapshot on screen has them) as cards at the top of their section; a run started here as a run that can
 * be ticked; ticks in runs over the snapshot's own.
 */
import { fmtMinutes, fmtMoney } from '@/lib/format/format'
import {
  PHONE_OP_LABEL,
  PHONE_OP_SECTION,
  phoneOpTitle,
  type OutboxApplied,
  type OutboxEntry,
  type PhoneOp,
  type PhoneOpOf,
  type PhoneSection,
  type PhoneSnapshot
} from '@shared/domain/phone'
import { asEdit, editedRecord, recordName } from './edits'
import { checklistEntry, type Checklist } from './records'
import { markCard } from './regular-marks'
import type { Entry, Mark } from './types'

export type PendingState = 'waiting' | 'rejected' | 'added'

export interface PendingItem {
  /** The outbox entry's id. */
  id: string
  section: PhoneSection
  state: PendingState
  title: string
  /** What kind of addition it is («Нова ідея»), when the title doesn't say it. */
  hint: string
  /** A sum. */
  aside?: string
  /** Vault's reason (refused) or its remark (added). */
  message: string | null
  op: PhoneOp
  /** A run started here: opens as a run with its items. */
  run?: Entry
  /** A change of a record (not a new one). */
  edit?: boolean
}

export interface OutboxSnapshotView {
  entries: readonly OutboxEntry[]
  recent: readonly OutboxApplied[]
  /** Runs Vault started from entries made here, by the start entry's id. */
  runs?: Readonly<Record<string, StartedRun>>
}

/** A run Vault started from an entry made here, and the template it copies. */
export interface StartedRun {
  run: string
  template: string
}

export const PENDING_MARK: Record<PendingState, Mark> = {
  waiting: { text: 'Чекає на Vault', tone: 'info' },
  rejected: { text: 'Не додано', tone: 'destructive' },
  added: { text: 'Додано у Vault', tone: 'success' }
}

/** The same for a change of a record. */
export const EDIT_PENDING_MARK: Record<PendingState, Mark> = {
  ...PENDING_MARK,
  rejected: { text: 'Не збережено', tone: 'destructive' },
  added: { text: 'Збережено у Vault', tone: 'success' }
}

export const pendingMark = (item: Pick<PendingItem, 'state' | 'edit'>): Mark =>
  (item.edit ? EDIT_PENDING_MARK : PENDING_MARK)[item.state]

/** A key of a run started here among a section's records. */
export const PENDING_KEY = 'outbox:'

/** A tick (in a run, or of a card's sub-task): a tap, not a record — no card of its own unless refused. */
export const isTickOp = (type: PhoneOp['type']): boolean =>
  type === 'checklist.tick' || type === 'card.tick'

type Tick = PhoneOpOf<'checklist.tick'>

const ticksOf = (view: OutboxSnapshotView): Tick[] =>
  [
    ...view.entries.filter((e) => e.state !== 'rejected').map((e) => e.op),
    ...view.recent.map((a) => a.entry.op)
  ]
    .filter((op): op is Tick => op.type === 'checklist.tick')
    .sort((a, b) => a.at - b.at)

/**
 * The snapshot with the ticks made here that Vault hasn't shown back yet, the last one of an item winning. A tick made
 * by the start of a run (before Vault's run reached the phone) names the template's item: it lands on the run's copy.
 */
export function withPhoneTicks(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const lists = snapshot.sections.checklists
  if (!lists) return snapshot
  const runs = new Map<string, Map<string, boolean>>()
  const set = (run: string, item: string, done: boolean): void =>
    void runs.set(run, (runs.get(run) ?? new Map<string, boolean>()).set(item, done))
  const copies = new Map<string, Map<string, string>>()
  for (const t of ticksOf(view)) {
    if (t.run) set(t.run, t.item, t.done)
    const started = t.startOp !== undefined ? view.runs?.[t.startOp] : undefined
    if (!started || t.startOp === undefined) continue
    let copy = copies.get(t.startOp)
    if (!copy) copies.set(t.startOp, (copy = runCopy(lists, started)))
    const own = copy.get(t.item)
    if (own) set(started.run, own, t.done)
  }
  if (!runs.size) return snapshot
  const checklists = lists.map((c) => {
    const ticks = runs.get(c.id)
    if (!ticks) return c
    const items = c.items.map((i) =>
      i.id && ticks.has(i.id) ? { ...i, done: !!ticks.get(i.id) } : i
    )
    return { ...c, items, done: items.filter((i) => i.done).length }
  })
  return { ...snapshot, sections: { ...snapshot.sections, checklists } }
}

/**
 * The run's own item for each item of its template: a run copies its template's items in order (Vault matches them
 * the same way, apply-checklists.ts). Empty until the run is in the snapshot.
 */
function runCopy(lists: readonly Checklist[], started: StartedRun): Map<string, string> {
  const run = lists.find((c) => c.id === started.run)
  const template = lists.find((c) => c.id === started.template)
  const out = new Map<string, string>()
  if (!run || !template) return out
  template.items.forEach((item, i) => {
    const own = run.items[i]
    if (item.id && own?.id && own.text === item.text) out.set(item.id, own.id)
  })
  return out
}

/** A run started here, drawn from its template with the ticks made since. */
function pendingRun(
  entry: OutboxEntry,
  state: PendingState,
  snapshot: PhoneSnapshot,
  view: OutboxSnapshotView
): Entry | undefined {
  const op = entry.op
  if (op.type !== 'checklist.start') return undefined
  const template = snapshot.sections.checklists?.find((c) => c.id === op.templateId)
  if (!template) return undefined
  const done = new Map(op.ticks.map((t) => [t.item, t.done]))
  for (const t of ticksOf(view)) if (t.startOp === entry.id) done.set(t.item, t.done)
  const items = template.items.map((i) => ({ ...i, done: !!(i.id && done.get(i.id)) }))
  const run: Checklist = {
    ...template,
    id: `${PENDING_KEY}${entry.id}`,
    kind: 'run',
    title: op.title,
    tags: [],
    items,
    done: items.filter((i) => i.done).length,
    updatedAt: entry.createdAt
  }
  return checklistEntry(run, {
    key: run.id,
    tick: { startOp: entry.id },
    marks: [PENDING_MARK[state]]
  })
}

/** A stretch of the phone's timer as the computer will round it. */
const timeOpMinutes = (op: { startedAt: number; endedAt: number }): string =>
  fmtMinutes(Math.round((op.endedAt - op.startedAt) / 60_000))

/** The card's lines: the record's own name, the target's name for a repayment, the sum. */
function describe(
  op: PhoneOp,
  snapshot: PhoneSnapshot
): Pick<PendingItem, 'title' | 'hint' | 'aside'> {
  const label = PHONE_OP_LABEL[op.type]
  switch (op.type) {
    case 'debt.repay': {
      const debt = snapshot.sections.debts?.items.find((d) => d.id === op.debtId)
      return {
        title: debt?.title ?? label,
        hint: label,
        aside: debt ? fmtMoney(op.amount, debt.currency) : String(op.amount)
      }
    }
    case 'debt.entry': {
      const debt = snapshot.sections.debts?.items.find((d) => d.id === op.debtId)
      return {
        title: debt?.title ?? label,
        hint: op.kind === 'interest' ? 'Нараховано відсотки' : 'Ще позичено',
        aside: debt ? fmtMoney(op.amount, debt.currency) : String(op.amount)
      }
    }
    case 'withdrawal.create': {
      const from = snapshot.sections.income?.platforms?.find((p) => p.platformId === op.platformId)
      return {
        title: from?.name ?? (op.platformId ? label : 'Інше'),
        hint: label,
        aside: fmtMoney(op.amount, op.currency)
      }
    }
    case 'subscription.create':
      return { title: op.title, hint: label, aside: fmtMoney(op.amount, op.currency) }
    case 'plan.contribute': {
      const plan = snapshot.sections.plans?.items.find((p) => p.id === op.planId)
      return { title: plan?.title ?? label, hint: label, aside: fmtMoney(op.amount, op.currency) }
    }
    case 'income.create':
    case 'expense.create':
      return { title: op.title, hint: label, aside: fmtMoney(op.amount, op.currency) }
    case 'debt.create':
      return { title: op.title, hint: label, aside: fmtMoney(op.startBalance, op.currency) }
    case 'regular-income.receive':
    case 'subscription.pay':
      return markCard(op, snapshot) ?? { title: label, hint: '' }
    case 'card.tick':
    case 'card.subtask': {
      const title = snapshot.sections.boards?.cards.find((c) => c.id === op.id)?.title
      const what = op.type === 'card.tick' ? label : `${label}: ${op.text}`
      return title ? { title, hint: what } : { title: what, hint: '' }
    }
    case 'card.move': {
      const b = snapshot.sections.boards
      const to = b?.columns.find((c) => c.id === op.columnId)?.title
      const title = b?.cards.find((c) => c.id === op.id)?.title
      return { title: title ?? label, hint: to ? `${label} у «${to}»` : label }
    }
    case 'project.time':
    case 'checklist.time': {
      const title =
        op.type === 'project.time'
          ? snapshot.sections.clients?.projects.find((p) => p.id === op.id)?.title
          : snapshot.sections.checklists?.find((c) => c.id === op.id)?.title
      return { title: title ?? label, hint: label, aside: timeOpMinutes(op) }
    }
    default: {
      const edit = asEdit(op)
      const title =
        phoneOpTitle(op) || (edit ? recordName(editedRecord(snapshot.sections, edit)) : '')
      return title ? { title, hint: label } : { title: label, hint: '' }
    }
  }
}

function item(
  entry: OutboxEntry,
  state: PendingState,
  message: string | null,
  snapshot: PhoneSnapshot,
  view: OutboxSnapshotView
): PendingItem {
  return {
    id: entry.id,
    section: PHONE_OP_SECTION[entry.op.type],
    state,
    message,
    op: entry.op,
    ...describe(entry.op, snapshot),
    edit: !!asEdit(entry.op),
    run: state === 'rejected' ? undefined : pendingRun(entry, state, snapshot, view)
  }
}

/** Everything added here that a section shows at its top: refused first, then waiting, then just added. */
export function pendingItems(
  section: PhoneSection,
  snapshot: PhoneSnapshot,
  view: OutboxSnapshotView
): PendingItem[] {
  const mine = (op: PhoneOp): boolean => PHONE_OP_SECTION[op.type] === section
  const listed = view.entries
    .filter((e) => mine(e.op) && (!isTickOp(e.op.type) || e.state === 'rejected'))
    .map((e) => item(e, e.state === 'rejected' ? 'rejected' : 'waiting', e.message, snapshot, view))
  const added = view.recent
    .filter((a) => mine(a.entry.op) && !isTickOp(a.entry.op.type))
    .map((a) => item(a.entry, 'added', a.message, snapshot, view))
  return [
    ...listed.filter((i) => i.state === 'rejected'),
    ...listed.filter((i) => i.state === 'waiting'),
    ...added
  ]
}

/** How many entries wait for Vault (the home screen says so). */
export const waitingCount = (view: OutboxSnapshotView): number =>
  view.entries.filter((e) => e.state !== 'rejected' && !isTickOp(e.op.type)).length
