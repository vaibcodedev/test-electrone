/**
 * Changes made on this phone, over the snapshot: a record shows the change waiting for Vault (and the one Vault has
 * just applied, until a newer snapshot has it), marked as such; which records «Редагувати» is offered for and where it
 * leads.
 */
import {
  editPatch,
  isEditOp,
  PHONE_OP_SECTION,
  type PhoneEditOpType,
  type PhoneOp,
  type PhoneOpOf,
  type PhoneSection,
  type PhoneSnapshot,
  type SnapshotSections
} from '@shared/domain/phone'
import type { OutboxSnapshotView } from './pending'
import type { Mark, SectionView } from './types'

type Rec = { id: string; updatedAt?: number } & Record<string, unknown>

type List = readonly Rec[]
type Sections = Record<string, unknown>

/** Where an edit operation's records are in the snapshot's sections: a section, or a list inside it. */
const PLACE: Record<PhoneEditOpType, [section: keyof SnapshotSections, list?: string]> = {
  'checklist.update': ['checklists'],
  'template.update': ['templates'],
  'client.update': ['clients', 'clients'],
  'project.update': ['clients', 'projects'],
  'income.update': ['income', 'other'],
  'regular-income.update': ['income', 'regular'],
  'expense.update': ['expenses', 'items'],
  'subscription.update': ['expenses', 'regular'],
  'debt.update': ['debts', 'items'],
  'plan.update': ['plans', 'items'],
  'idea.update': ['ideas'],
  'note.update': ['notes'],
  'claude.update': ['claude'],
  'library.update': ['libraries'],
  'bookmark.update': ['bookmarks'],
  'word.update': ['english'],
  'question.update': ['questions'],
  'problem.update': ['problems'],
  'event.update': ['calendar', 'events'],
  'card.update': ['boards', 'cards'],
  'application.update': ['jobs', 'applications'],
  'stage.update': ['jobs', 'stages'],
  'proposal.update': ['proposals', 'items']
}

function listOf(sections: SnapshotSections, op: PhoneEditOpType): List | undefined {
  const [section, list] = PLACE[op]
  const data = (sections as Sections)[section]
  return (list ? (data as Sections | undefined)?.[list] : data) as List | undefined
}

/** The sections with that list replaced (only the containers on its way are copied). */
function withList(sections: SnapshotSections, op: PhoneEditOpType, next: List): SnapshotSections {
  const [section, list] = PLACE[op]
  const data = (sections as Sections)[section] as Sections
  return { ...sections, [section]: list ? { ...data, [list]: next } : next }
}

/** How a section addresses its records where it isn't by the id alone (sections.ts builders). */
const KEY_PREFIX: Partial<Record<PhoneEditOpType, string>> = {
  'client.update': 'c-',
  'project.update': 'p-',
  'income.update': 'o-',
  'regular-income.update': 'ri-',
  'expense.update': 'e-',
  'subscription.update': 'r-',
  'event.update': 'ev-',
  'application.update': 'a-',
  'stage.update': 's-'
}

/** The record's address in its section. */
export const editKey = (op: PhoneEditOpType, id: string): string => `${KEY_PREFIX[op] ?? ''}${id}`

export type EditOp = Extract<PhoneOp, { type: PhoneEditOpType }>

export const asEdit = (op: PhoneOp): EditOp | null => (isEditOp(op.type) ? (op as EditOp) : null)

/** The record an edit changes, as the snapshot has it. */
export function editedRecord(sections: SnapshotSections, op: EditOp): Rec | undefined {
  return listOf(sections, op.type)?.find((r) => r.id === op.id)
}

/** How a record is called: its title, name, word, question or job. */
export function recordName(r: Rec | undefined): string {
  const name = r?.title ?? r?.name ?? r?.term ?? r?.question ?? r?.jobTitle
  return typeof name === 'string' ? name : ''
}

/** Which change «Редагувати» makes for a record of a section; null — none on the phone. */
export function editTarget(
  section: PhoneSection,
  key: string,
  snapshot: PhoneSnapshot
): { op: PhoneEditOpType; id: string } | null {
  if (!snapshot.inbox?.edits) return null
  for (const op of Object.keys(PLACE) as PhoneEditOpType[]) {
    if (PHONE_OP_SECTION[op] !== section) continue
    const prefix = KEY_PREFIX[op] ?? ''
    if (prefix && !key.startsWith(prefix)) continue
    // A regular income or payment of a month (`ri-<id>@<yyyy-mm>`) changes as its template does.
    const id = key.slice(prefix.length).split('@')[0]
    const rec = listOf(snapshot.sections, op)?.find((r) => r.id === id)
    if (!rec) continue
    if (op === 'checklist.update' && rec.kind !== 'template') return null
    if (op === 'expense.update' && (rec.regular || rec.debt)) return null
    // An older Vault's copy has no version of it to check a change against.
    if (op === 'subscription.update' && rec.updatedAt === undefined) return null
    return { op, id }
  }
  return null
}

/** The record with a change laid over it (only fields it has; a few are kept elsewhere). */
function laid(rec: Rec, op: EditOp): Rec {
  const patch = editPatch(op)
  const out: Rec = { ...rec }
  for (const [k, v] of Object.entries(patch)) if (k in rec) out[k] = v
  switch (op.type) {
    case 'template.update': {
      const versions = rec.versions as { name: string; body: string }[]
      if (op.body !== undefined && versions.length)
        out.versions = [{ ...versions[0], body: op.body }, ...versions.slice(1)]
      break
    }
    case 'project.update': {
      const billing = op.billing ?? rec.billing
      if (op.amount !== undefined && billing !== 'none')
        out[billing === 'hourly' ? 'rate' : 'fixedPrice'] = op.amount
      break
    }
    case 'plan.update':
      if (rec.own) out.own = { ...(rec.own as object), ...patch }
      break
    case 'card.update':
      if (op.repeat !== undefined) out.repeats = op.repeat !== null
      break
    case 'checklist.update': {
      const texts = new Map((op.items ?? []).map((i) => [i.id, i.text]))
      out.items = (rec.items as { id?: string; text: string }[]).map((i) =>
        i.id && texts.has(i.id) ? { ...i, text: texts.get(i.id) } : i
      )
      break
    }
  }
  return out
}

/** The changes still with the phone or just applied (not refused), oldest first. */
function editsOf(view: OutboxSnapshotView): { op: EditOp; applied: boolean }[] {
  const out: { op: EditOp; applied: boolean }[] = []
  for (const a of view.recent) {
    const op = asEdit(a.entry.op)
    if (op) out.push({ op, applied: true })
  }
  for (const e of view.entries) {
    const op = e.state === 'rejected' ? null : asEdit(e.op)
    if (op) out.push({ op, applied: false })
  }
  return out
}

/** The snapshot with the changes made here laid over its records. */
export function withPhoneEdits(snapshot: PhoneSnapshot, view: OutboxSnapshotView): PhoneSnapshot {
  const edits = editsOf(view)
  if (!edits.length) return snapshot
  let sections = snapshot.sections
  for (const { op } of edits) {
    const list = listOf(sections, op.type)
    if (list?.some((r) => r.id === op.id))
      sections = withList(
        sections,
        op.type,
        list.map((r) => (r.id === op.id ? laid(r, op) : r))
      )
  }
  return { ...snapshot, sections }
}

export const EDIT_MARK: Record<'waiting' | 'applied', Mark> = {
  waiting: { text: 'Зміна чекає на Vault', tone: 'info' },
  applied: { text: 'Зміну збережено у Vault', tone: 'success' }
}

/** The sections with a mark on each record changed here («Зміна чекає на Vault»). */
export function markEdited(sections: SectionView[], view: OutboxSnapshotView): SectionView[] {
  const marks = new Map<string, Mark>()
  for (const { op, applied } of editsOf(view))
    marks.set(
      `${PHONE_OP_SECTION[op.type]}/${editKey(op.type, op.id)}`,
      EDIT_MARK[applied ? 'applied' : 'waiting']
    )
  if (!marks.size) return sections
  return sections.map((s) => ({
    ...s,
    groups: s.groups.map((g) => ({
      ...g,
      entries: g.entries.map((e) => {
        // A record of a month or a day (`ri-<id>@<yyyy-mm>`, an event's occurrence) is marked as its record.
        const mark = marks.get(`${s.id}/${e.key}`) ?? marks.get(`${s.id}/${e.key.split('@')[0]}`)
        return mark ? { ...e, marks: [mark, ...(e.marks ?? [])] } : e
      })
    }))
  }))
}

/** A change Vault has applied is in a snapshot once its record there is a newer version (or gone). */
export function editShown(snapshot: PhoneSnapshot, op: PhoneOpOf<PhoneEditOpType>): boolean | null {
  const rec = editedRecord(snapshot.sections, op)
  if (!rec) return true
  if ('baseUpdatedAt' in op) return rec.updatedAt !== op.baseUpdatedAt
  return null
}
