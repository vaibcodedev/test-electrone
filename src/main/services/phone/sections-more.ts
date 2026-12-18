/**
 * The sections the phone got later (shared/domain/phone/sections-more.ts), field by field — an allowlist, as in
 * sections-records.ts. Text only: no covers, pictures or attachments; a local project is never named.
 */
import type { CalendarItem } from '@shared/domain/calendar'
import { CALENDAR_DAYS } from '@shared/domain/phone/sections-more'
import type { PhoneSection, SectionData } from '@shared/domain/phone/snapshot'
import { pageAll, type Favorites, type PhoneSources, type TagNames } from './sources'

type S = PhoneSources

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
const ITEM_SECTION: Partial<Record<CalendarItem['source'], string>> = {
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
  return !!section && want.has(section as PhoneSection)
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
