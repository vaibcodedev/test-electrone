/**
 * What the snapshot builder may read: the same API methods the app's pages call (live records only — the trash,
 * credentials, local projects, files and every secret are simply not here). The container passes the real Api.
 */
import type {
  BoardsApi,
  CardsApi,
  CasesApi,
  GoalsApi,
  ProposalsApi,
  RedFlagsApi,
  BookmarksApi,
  ChecklistsApi,
  ClaudeApi,
  ClientsApi,
  DebtsApi,
  EnglishApi,
  EventsApi,
  FinanceApi,
  IdeasApi,
  JobsApi,
  LibrariesApi,
  MentionsApi,
  NotesApi,
  PinsApi,
  PlansApi,
  PlatformsApi,
  ProblemsApi,
  ProjectsApi,
  RatesApi,
  TemplatesApi,
  TimerApi
} from '@shared/api'
import type { EntityRef, Tag } from '@shared/domain/common'
import type { EntityType } from '@shared/entity-types'

export interface PhoneSources {
  checklists: Pick<ChecklistsApi, 'list' | 'get'>
  templates: Pick<TemplatesApi, 'list'>
  clients: Pick<ClientsApi, 'list'>
  projects: Pick<ProjectsApi, 'list'>
  finance: Pick<
    FinanceApi,
    | 'month'
    | 'incomes'
    | 'income'
    | 'regularIncomes'
    | 'regularIncomeMonth'
    | 'expenses'
    | 'subscriptions'
    | 'subscriptionMonth'
    | 'withdrawals'
    | 'overview'
    | 'livingLimits'
    | 'living'
  >
  debts: Pick<DebtsApi, 'list' | 'summary' | 'history'>
  plans: Pick<PlansApi, 'list' | 'context'>
  /** The bank's latest rates for the withdrawal form (optional: a test may have none). */
  rates?: Pick<RatesApi, 'state'>
  ideas: Pick<IdeasApi, 'list'>
  notes: Pick<NotesApi, 'list'>
  claude: Pick<ClaudeApi, 'list'>
  libraries: Pick<LibrariesApi, 'list'>
  problems: Pick<ProblemsApi, 'list'>
  /** «Календар»: the page's items of the next days and the events of its own among them. */
  events: Pick<EventsApi, 'feed' | 'get'>
  /** «Дошки»: live boards with their columns and cards. */
  boards: Pick<BoardsApi, 'list' | 'details'>
  /** A card's sub-tasks (only for cards that have any). */
  cards: Pick<CardsApi, 'get'>
  bookmarks: Pick<BookmarksApi, 'list'>
  english: Pick<EnglishApi, 'list'>
  /** «До співбесід»; «Вакансії»: the newest vacancies with their stages, the company names for the form. */
  jobs: Pick<JobsApi, 'questions' | 'list' | 'get' | 'companies'>
  /** «Фриланс»: proposals, red flags, goals' progress, the portfolio cases (text only). */
  proposals: Pick<ProposalsApi, 'list'>
  redflags: Pick<RedFlagsApi, 'list'>
  goals: Pick<GoalsApi, 'progress'>
  cases: Pick<CasesApi, 'list'>
  /** The choice list of the client and project forms on the phone (snapshot `inbox`). */
  platforms: Pick<PlatformsApi, 'list'>
  /** The computer's running timer and the time recorded on runs (a CRM project's comes with the project). */
  timer: Pick<TimerApi, 'running' | 'summary'>
  /** Which records are in «Обране» (the phone's «Обране» filter): type and id only. */
  pins: Pick<PinsApi, 'refs'>
  /** Whether the records free text links to are live: a link to one in the trash loses its name (safe-text.ts). */
  mentions: Pick<MentionsApi, 'resolve'>
}

const PAGE = 500
/** Records per section at most: a phone copy, not an archive. */
export const SECTION_MAX = 20_000

/** Every page of a paged list method, up to SECTION_MAX records. */
export async function pageAll<T>(
  page: (q: { limit: number; offset: number }) => Promise<T[]>
): Promise<T[]> {
  const out: T[] = []
  for (let offset = 0; offset < SECTION_MAX; offset += PAGE) {
    const rows = await page({ limit: PAGE, offset })
    out.push(...rows)
    if (rows.length < PAGE) break
  }
  return out.slice(0, SECTION_MAX)
}

/** Records in «Обране», read once per snapshot (ids only; the trash is not among them). */
export class Favorites {
  private constructor(private readonly keys: ReadonlySet<string>) {}

  static async load(src: Pick<PhoneSources, 'pins'>): Promise<Favorites> {
    const refs: EntityRef[] = await src.pins.refs('favorite')
    return new Favorites(new Set(refs.map((r) => `${r.type}:${r.id}`)))
  }

  has = (type: EntityType, id: string): boolean => this.keys.has(`${type}:${id}`)
}

/** A colour the phone may draw: a hex colour of the tag palette, nothing else. */
const HEX = /^#[0-9a-f]{6}$/i

/**
 * Tag names of the records, field by field; on the way it notes each tag's colour, so the phone draws the tags the
 * way Vault does (one map for the whole snapshot, only for the tags it uses).
 */
export class TagNames {
  private readonly seen = new Map<string, string>()

  of = (tags: Tag[] | undefined): string[] =>
    (tags ?? []).map((t) => {
      if (t.color && HEX.test(t.color)) this.seen.set(t.name, t.color.toLowerCase())
      return t.name
    })

  /** Name → colour, in name order (equal data gives equal JSON). */
  colors(): Record<string, string> {
    return Object.fromEntries([...this.seen].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
  }
}
