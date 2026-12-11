/**
 * What was added on this phone, where it will appear: waiting entries, refused ones and those Vault has just applied
 * (until the snapshot on screen has them) as cards at the top of their section; a run started here as a run that can
 * be ticked; ticks in runs over the snapshot's own.
 */
import { fmtMoney } from '@/lib/format/format'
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
import { checklistEntry, type Checklist } from './records'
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
}

export interface OutboxSnapshotView {
  entries: readonly OutboxEntry[]
  recent: readonly OutboxApplied[]
}

export const PENDING_MARK: Record<PendingState, Mark> = {
  waiting: { text: 'Чекає на Vault', tone: 'info' },
  rejected: { text: 'Не додано', tone: 'destructive' },
  added: { text: 'Додано у Vault', tone: 'success' }
}

/** A key of a run started here among a section's records. */
export const PENDING_KEY = 'outbox:'

type Tick = PhoneOpOf<'checklist.tick'>

const ticksOf = (view: OutboxSnapshotView): Tick[] =>
  [
    ...view.entries.filter((e) => e.state !== 'rejected').map((e) => e.op),
    ...view.recent.map((a) => a.entry.op)
  ]
    .filter((op): op is Tick => op.type === 'checklist.tick')
    .sort((a, b) => a.at - b.at)

/** The snapshot with the ticks made here that Vault hasn't shown back yet. */
export function withPhoneTicks(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const runs = new Map<string, Map<string, boolean>>()
  for (const t of ticksOf(view))
    if (t.run) runs.set(t.run, (runs.get(t.run) ?? new Map()).set(t.item, t.done))
  const lists = snapshot.sections.checklists
  if (!runs.size || !lists) return snapshot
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
    case 'plan.contribute': {
      const plan = snapshot.sections.plans?.items.find((p) => p.id === op.planId)
      return { title: plan?.title ?? label, hint: label, aside: fmtMoney(op.amount, op.currency) }
    }
    case 'income.create':
    case 'expense.create':
      return { title: op.title, hint: label, aside: fmtMoney(op.amount, op.currency) }
    case 'debt.create':
      return { title: op.title, hint: label, aside: fmtMoney(op.startBalance, op.currency) }
    default: {
      const title = phoneOpTitle(op)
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
    .filter((e) => mine(e.op) && (e.op.type !== 'checklist.tick' || e.state === 'rejected'))
    .map((e) => item(e, e.state === 'rejected' ? 'rejected' : 'waiting', e.message, snapshot, view))
  const added = view.recent
    .filter((a) => mine(a.entry.op) && a.entry.op.type !== 'checklist.tick')
    .map((a) => item(a.entry, 'added', a.message, snapshot, view))
  return [
    ...listed.filter((i) => i.state === 'rejected'),
    ...listed.filter((i) => i.state === 'waiting'),
    ...added
  ]
}

/** How many entries wait for Vault (the home screen says so). */
export const waitingCount = (view: OutboxSnapshotView): number =>
  view.entries.filter((e) => e.state !== 'rejected' && e.op.type !== 'checklist.tick').length
