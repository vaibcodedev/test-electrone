/**
 * The single contract between renderer and main.
 * Main implements it (src/main/container, served by src/main/ipc/rpc.ts), renderer consumes it through a typed proxy.
 * Every method takes at most ONE argument so that the transport stays trivial: rpc(path, arg).
 */

import type { EntityType } from '../entity-types'
import type { TextMenuRequest } from '../domain/text-menu'
import type { PairRequestView, LogChunk, RunningScript } from '../domain/dev'
import type { Settings, UpdateStatus } from '../domain/system'
import type { AiApi, AiChatApi, PlanAiApi } from './ai'
import type { ClientsApi, CredentialsApi, PaymentsApi, ProjectsApi, TimeApi } from './crm'
import type { DevProjectsApi, GithubApi } from './dev'
import type { DebtsApi, FinanceApi, PlansApi } from './finance'
import type {
  CasesApi,
  CreditsApi,
  FreelanceApi,
  GoalsApi,
  PlatformsApi,
  ProposalsApi,
  RedFlagsApi,
  TemplatesApi
} from './freelance'
import type { JobsApi } from './jobs'
import type {
  BookmarksApi,
  ClaudeApi,
  ComponentsApi,
  DesignsApi,
  EnglishApi,
  ProblemsApi,
  KnowledgeApi,
  LibrariesApi,
  MoodboardsApi,
  SnippetsApi
} from './knowledge'
import type {
  FilesApi,
  LinksApi,
  MentionsApi,
  PinsApi,
  RecordsApi,
  SearchApi,
  TagsApi,
  TrashApi
} from './records'
import type {
  AppApi,
  BackupApi,
  CaptureApi,
  ImporterApi,
  ReviewApi,
  SandboxApi,
  SettingsApi,
  StorageApi,
  TextMenuApi,
  UpdatesApi
} from './system'
import type { PhoneApi } from './phone'
import type { RatesApi } from './rates'
import type { WhatsNewApi } from './whats-new'
import type { WhatsNewState } from '../domain/whats-new'
import type { TelegramApi } from './telegram'
import type { TimerApi } from './time'
import type { BoardsApi, CardsApi, ChecklistsApi, EventsApi, IdeasApi, NotesApi } from './workspace'
import type { ActiveTimer, PendingIdle } from '../domain/time'
import type { TelegramStatus } from '../domain/telegram'
import type { PhoneStatus } from '../domain/phone/status'

export interface Api {
  ideas: IdeasApi
  boards: BoardsApi
  cards: CardsApi
  claude: ClaudeApi
  libraries: LibrariesApi
  components: ComponentsApi
  designs: DesignsApi
  moodboards: MoodboardsApi
  snippets: SnippetsApi
  clients: ClientsApi
  projects: ProjectsApi
  credentials: CredentialsApi
  time: TimeApi
  timer: TimerApi
  payments: PaymentsApi
  checklists: ChecklistsApi
  problems: ProblemsApi
  bookmarks: BookmarksApi
  knowledge: KnowledgeApi
  english: EnglishApi
  events: EventsApi
  notes: NotesApi
  platforms: PlatformsApi
  proposals: ProposalsApi
  credits: CreditsApi
  templates: TemplatesApi
  cases: CasesApi
  redflags: RedFlagsApi
  goals: GoalsApi
  freelance: FreelanceApi
  finance: FinanceApi
  debts: DebtsApi
  plans: PlansApi
  rates: RatesApi
  jobs: JobsApi
  devProjects: DevProjectsApi
  github: GithubApi
  ai: AiApi
  planAi: PlanAiApi
  aiChat: AiChatApi
  review: ReviewApi
  capture: CaptureApi
  telegram: TelegramApi
  phone: PhoneApi
  tags: TagsApi
  links: LinksApi
  mentions: MentionsApi
  pins: PinsApi
  search: SearchApi
  trash: TrashApi
  records: RecordsApi
  files: FilesApi
  backup: BackupApi
  storage: StorageApi
  settings: SettingsApi
  updates: UpdatesApi
  whatsNew: WhatsNewApi
  app: AppApi
  textMenu: TextMenuApi
  importer: ImporterApi
  sandbox: SandboxApi
}

export type ApiNamespace = keyof Api

/* ───────────── Main → renderer events ───────────── */

export interface MainEvents {
  /** Data changed outside the current window (quick add, reminders, restore…). */
  'data:changed': { types: EntityType[] | 'all' }
  navigate: { route: string }
  'updates:status': UpdateStatus
  'settings:changed': Settings
  'quick-add:open': { target?: string }
  /** The quick-add popup was hidden: it makes its form fresh while nobody sees it, for the next opening. */
  'quick-add:hidden': Record<string, never>
  'dev:log': LogChunk[]
  'dev:status': RunningScript
  /** Messages from background work (e.g. editor not found). */
  toast: { kind: 'error' | 'success' | 'info'; message: string }
  /** The extension asks for access («Під’єднати до Vault»); null once it is answered, replaced or expired. */
  'capture:pair': PairRequestView | null
  /** Chromium asked for a context menu in this window (sent to that window only). */
  'text-menu:open': TextMenuRequest
  /** The running timer changed (started, stopped, cut by «Відкинути»), from any window, the tray or main itself. */
  'timer:changed': ActiveTimer | null
  /** Back after being away while the timer ran: the window asks «Вас не було N хв». */
  'timer:idle': PendingIdle
  /** The Telegram bot's status changed (polling started, failed, a record added, the chat paired). */
  'telegram:status': TelegramStatus
  /** «Телефон»: publishing started, finished or failed, settings changed. */
  'phone:status': PhoneStatus
  /** «Що нового»: a step after the update changed (the extension reported itself), or the dialog was closed. */
  'whats-new:changed': WhatsNewState
}

export type MainEventName = keyof MainEvents

export const MAIN_EVENTS: MainEventName[] = [
  'data:changed',
  'navigate',
  'updates:status',
  'settings:changed',
  'quick-add:open',
  'quick-add:hidden',
  'dev:log',
  'dev:status',
  'toast',
  'capture:pair',
  'text-menu:open',
  'timer:changed',
  'timer:idle',
  'telegram:status',
  'phone:status',
  'whats-new:changed'
]

/** Shape of the RPC envelope; errors are serialised explicitly to keep messages intact. */
export type RpcResult<T = unknown> =
  { ok: true; data: T } | { ok: false; error: string; code?: string }

export const RPC_CHANNEL = 'vault:rpc'

export type { AiApi, PlanAiApi, AiChatApi } from './ai'
export type { CrudApi, ChipCounts } from './common'
export type { ClientsApi, ProjectsApi, CredentialsApi, TimeApi, PaymentsApi } from './crm'
export type { DevProjectsApi, GithubApi } from './dev'
export type { FinanceApi, DebtsApi, PlansApi } from './finance'
export type {
  PlatformsApi,
  ProposalsApi,
  CreditsApi,
  TemplatesApi,
  CasesApi,
  RedFlagsApi,
  GoalsApi,
  FreelanceApi
} from './freelance'
export type { JobsApi } from './jobs'
export type {
  ClaudeApi,
  LibrariesApi,
  ComponentsApi,
  DesignsApi,
  MoodboardsApi,
  SnippetsApi,
  CopiedItem,
  KnowledgeApi,
  ProblemsApi,
  BookmarksApi,
  EnglishApi
} from './knowledge'
export type {
  TagsApi,
  LinksApi,
  MentionsApi,
  PinsApi,
  SearchApi,
  RecordSnapshot,
  RecordsApi,
  TrashApi,
  FilesApi
} from './records'
export type {
  ImporterApi,
  ReviewApi,
  CaptureApi,
  BackupApi,
  StorageApi,
  SettingsApi,
  UpdatesApi,
  AppApi,
  TextMenuApi,
  SandboxApi
} from './system'
export type { TelegramApi } from './telegram'
export type { PhoneApi } from './phone'
export type { RatesApi } from './rates'
export type { WhatsNewApi } from './whats-new'
export type { TimerApi } from './time'
export type { IdeasApi, BoardsApi, CardsApi, ChecklistsApi, EventsApi, NotesApi } from './workspace'
