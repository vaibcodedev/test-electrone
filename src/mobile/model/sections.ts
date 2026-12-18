import {
  PHONE_SECTION_LABEL,
  PHONE_SECTIONS,
  type PhoneSection,
  type PhoneSnapshot,
  type SnapshotSections
} from '@shared/domain/phone'
import { clientGroups } from './clients'
import { debtGroups, planGroups } from './debts-plans'
import { expenseGroups, incomeGroups, MONTH_RECORDS, type SectionParts } from './finance'
import {
  bookmarkGroups,
  checklistGroups,
  claudeGroups,
  ideaGroups,
  libraryGroups,
  noteGroups,
  questionGroups,
  templateGroups,
  wordGroups
} from './records'
import { boardGroups } from './boards'
import { calendarGroups } from './calendar'
import { goalGroups, portfolioGroups, proposalGroups, redflagGroups } from './freelance'
import { jobsGroups } from './jobs'
import { problemGroups } from './records-more'
import type { PendingItem } from './pending'
import type { Entry, Group, SectionView } from './types'

const BUILD: {
  [S in PhoneSection]: (data: NonNullable<SnapshotSections[S]>) => Group[] | SectionParts
} = {
  calendar: (data) => calendarGroups(data),
  boards: (data) => boardGroups(data),
  checklists: checklistGroups,
  templates: templateGroups,
  clients: clientGroups,
  proposals: proposalGroups,
  portfolio: portfolioGroups,
  redflags: redflagGroups,
  goals: (data) => goalGroups(data),
  jobs: (data) => jobsGroups(data),
  income: incomeGroups,
  expenses: expenseGroups,
  debts: debtGroups,
  plans: planGroups,
  ideas: ideaGroups,
  notes: noteGroups,
  claude: claudeGroups,
  libraries: libraryGroups,
  problems: problemGroups,
  bookmarks: bookmarkGroups,
  english: wordGroups,
  questions: questionGroups
}

/**
 * Month totals are not records: they don't count; the records of each month are the same records again; nor do a
 * month's limits and the platforms' balances (filters/month.ts).
 */
export const NOT_RECORDS: ReadonlySet<string> = new Set([
  'months',
  MONTH_RECORDS,
  'living',
  'balances'
])

/** Groups only for opening a record (finance.ts): never listed or searched. */
const listed = (g: Group): boolean => g.id !== MONTH_RECORDS

/** One section of the snapshot as the screens draw it; null — the snapshot has no such section. */
export function sectionView<S extends PhoneSection>(
  id: S,
  sections: SnapshotSections
): SectionView | null {
  const data = sections[id]
  if (!data) return null
  const built = BUILD[id](data as NonNullable<SnapshotSections[S]>)
  const parts = Array.isArray(built) ? { groups: built } : built
  const groups = parts.groups.filter((g) => g.entries.length)
  const count = groups
    .filter((g) => !NOT_RECORDS.has(g.id))
    .reduce((n, g) => n + g.entries.length, 0)
  return { ...parts, id, label: PHONE_SECTION_LABEL[id], groups, count }
}

/** The sections of a snapshot in the order of the app's menu. */
export const sectionViews = (snapshot: PhoneSnapshot): SectionView[] =>
  PHONE_SECTIONS.map((id) => sectionView(id, snapshot.sections)).filter((v) => v !== null)

export const findEntry = (section: SectionView, key: string): Entry | null => {
  for (const g of section.groups) for (const e of g.entries) if (e.key === key) return e
  return null
}

export type Row =
  | { type: 'header'; id: string; title: string }
  | { type: 'entry'; id: string; section: PhoneSection; entry: Entry }
  | { type: 'pending'; id: string; item: PendingItem }

const header = (id: string, title: string): Row => ({ type: 'header', id, title })

const entryRow = (section: PhoneSection, entry: Entry): Row => ({
  type: 'entry',
  id: `${section}/${entry.key}`,
  section,
  entry
})

export const sectionRows = (section: SectionView): Row[] =>
  section.groups
    .filter(listed)
    .flatMap((g) => [
      ...(g.title ? [header(`${section.id}:${g.id}`, g.title)] : []),
      ...g.entries.map((e) => entryRow(section.id, e))
    ])

/** What was added on this phone, over the section's records; a run started here opens like a run. */
export const pendingRows = (items: PendingItem[]): Row[] =>
  items.length
    ? [
        header('pending', 'З телефона'),
        ...items.map((item): Row =>
          item.run
            ? entryRow(item.section, item.run)
            : { type: 'pending', id: `pending/${item.id}`, item }
        )
      ]
    : []

/** Entries of every section that contain all the words of the query, under their section's name. */
export function searchRows(sections: SectionView[], query: string): Row[] {
  const words = query.toLocaleLowerCase('uk').split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return sections.flatMap((s) => {
    const found = s.groups
      .filter(listed)
      .flatMap((g) => g.entries)
      .filter((e) => words.every((w) => e.search.includes(w)))
    return found.length
      ? [header(s.id, `${s.label} · ${found.length}`), ...found.map((e) => entryRow(s.id, e))]
      : []
  })
}

const HEX = /^#[0-9a-f]{6}$/i

/** Tag colours of the snapshot: only real hex colours reach a style (older snapshots have none). */
export function tagColors(snapshot: PhoneSnapshot | null): ReadonlyMap<string, string> {
  return new Map(Object.entries(snapshot?.tagColors ?? {}).filter(([, c]) => HEX.test(c)))
}
