/**
 * The sections the phone got later (shared/domain/phone/sections-more.ts), field by field — an allowlist, as in
 * sections-records.ts. Text only: no covers, pictures or attachments; a local project is never named.
 */
import type { CardRepeat } from '@shared/domain/boards'
import type { CalendarItem } from '@shared/domain/calendar'
import { CALENDAR_DAYS, DONE_CARDS_MAX } from '@shared/domain/phone/sections-more'
import type { PhoneSection, SectionData } from '@shared/domain/phone/snapshot'
import { pageAll, type Favorites, type PhoneSources, type TagNames } from './sources'

type S = PhoneSources
type Card = SectionData<'boards'>['cards'][number]

/** Problems and their solutions; the local project a problem belongs to stays on the computer. */
export async function problemsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'problems'>> {
  return (await pageAll((q) => src.problems.list(q))).map((p) => ({
    id: p.id,
    updatedAt: p.updatedAt,
    tags: tags.of(p.tags),
    favorite: fav.has('problem', p.id),
    title: p.title,
    solution: p.solution,
    cause: p.cause,
    errorText: p.errorText,
    context: p.context,
    resolved: p.resolved
  }))
}

/**
 * Which items of the calendar's feed go with which section: an item goes only with its section (a card's deadline
 * with Дошки, a debt's payment with Борги…). Terms of accesses never do, nor a kind this list doesn't know.
 */
const ITEM_SECTION: Partial<Record<CalendarItem['source'], PhoneSection>> = {
  event: 'calendar',
  card: 'boards',
  interview: 'jobs',
  followup: 'jobs',
  payment: 'clients',
  project: 'clients',
  subscription: 'expenses'
}

function itemShown(item: CalendarItem, want: ReadonlySet<PhoneSection>): boolean {
  if (item.source === 'finance')
    return item.ref.type === 'debt'
      ? want.has('debts')
      : item.ref.type === 'finplan' && want.has('plans')
  const section = ITEM_SECTION[item.source]
  return !!section && want.has(section)
}

/**
 * «Календар» of the next CALENDAR_DAYS days from the start of today: its own events (each occurrence of a repeating
 * one, as the page places them) and the dated records of the sections the phone is sent. Events another section keeps
 * in sync (an interview's) come as items only: they change there.
 */
export async function calendarSection(
  src: S,
  now: number,
  want: ReadonlySet<PhoneSection>,
  tags: TagNames
): Promise<SectionData<'calendar'>> {
  const day = new Date(now)
  day.setHours(0, 0, 0, 0)
  const from = day.getTime()
  day.setDate(day.getDate() + CALENDAR_DAYS)
  const to = day.getTime() - 1
  const items = (await src.events.feed({ from, to })).filter((i) => itemShown(i, want))
  const own = [...new Set(items.filter((i) => i.ref.type === 'event').map((i) => i.ref.id))]
  const events: SectionData<'calendar'>['events'] = []
  for (const id of own) {
    const e = await src.events.get(id)
    if (!e || e.sourceType) continue
    events.push({
      id: e.id,
      updatedAt: e.updatedAt,
      tags: tags.of(e.tags),
      title: e.title,
      description: e.description,
      startAt: e.startAt,
      endAt: e.endAt,
      allDay: e.allDay,
      remindMinutes: e.remindMinutes,
      remind2Minutes: e.remind2Minutes,
      recurrence: e.recurrence
    })
  }
  return {
    from,
    to,
    items: items.map((i) => ({
      key: i.key,
      source: i.source,
      refType: i.ref.type,
      refId: i.ref.id,
      title: i.title,
      startAt: i.startAt,
      endAt: i.endAt,
      allDay: i.allDay,
      done: i.done,
      color: i.color
    })),
    events
  }
}

/** A card's repeat rule, field by field. */
function repeatOf(rule: CardRepeat | null): Card['repeat'] {
  if (!rule) return null
  if (rule.freq === 'weekly') return { freq: rule.freq, days: [...rule.days] }
  if (rule.freq === 'monthly')
    return rule.day ? { freq: rule.freq, day: rule.day } : { freq: rule.freq }
  return { freq: rule.freq }
}

/**
 * «Дошки»: live boards (an archived one is put aside, as on the computer) in the page's order, each with its columns
 * and cards (with their sub-tasks and repeat rule). A «Готово» column brings its latest DONE_CARDS_MAX closed cards: the
 * phone is for the work in progress.
 */
export async function boardsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'boards'>> {
  const out: SectionData<'boards'> = { boards: [], columns: [], cards: [] }
  for (const b of await pageAll((q) => src.boards.list(q))) {
    if (b.archived) continue
    const details = await src.boards.details(b.id)
    if (!details) continue
    out.boards.push({
      id: b.id,
      updatedAt: b.updatedAt,
      tags: tags.of(b.tags),
      favorite: fav.has('board', b.id),
      title: b.title,
      description: b.description
    })
    const done = new Set(details.columns.filter((c) => c.isDone).map((c) => c.id))
    for (const c of details.columns)
      out.columns.push({ id: c.id, boardId: b.id, title: c.title, isDone: c.isDone })
    const latestDone = (columnId: string): Set<string> =>
      new Set(
        details.cards
          .filter((c) => c.columnId === columnId)
          .sort((x, y) => (y.completedAt ?? y.updatedAt) - (x.completedAt ?? x.updatedAt))
          .slice(0, DONE_CARDS_MAX)
          .map((c) => c.id)
      )
    const kept = new Set([...done].flatMap((id) => [...latestDone(id)]))
    for (const c of details.cards) {
      if (done.has(c.columnId) && !kept.has(c.id)) continue
      const checks = c.checklistTotal ? ((await src.cards.get(c.id))?.checklist ?? []) : []
      out.cards.push({
        id: c.id,
        updatedAt: c.updatedAt,
        tags: tags.of(c.tags),
        boardId: b.id,
        columnId: c.columnId,
        title: c.title,
        description: c.description,
        priority: c.priority,
        dueAt: c.dueAt,
        completedAt: c.completedAt,
        checklistTotal: c.checklistTotal,
        checklistDone: c.checklistDone,
        repeats: c.repeat !== null,
        checks: checks.map((k) => ({ id: k.id, text: k.text, done: k.done })),
        repeat: repeatOf(c.repeat)
      })
    }
  }
  return out
}
