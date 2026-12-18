/**
 * A phone snapshot: the sections the person chose in «Налаштування › Телефон», as Vault saw them at `createdAt`.
 * Versioned by `protocol`; the phone reads it with `parseSnapshot` after decrypting (crypto.ts).
 */
import { z } from 'zod'
import { PHONE_PROTOCOL, TOKEN_RE } from './protocol'
import { sectionSchemas } from './sections'

/** In the order the phone shows them. Names follow the app's menu. */
export const PHONE_SECTIONS = [
  'calendar',
  'boards',
  'checklists',
  'templates',
  'clients',
  'proposals',
  'portfolio',
  'redflags',
  'goals',
  'jobs',
  'income',
  'expenses',
  'debts',
  'plans',
  'ideas',
  'notes',
  'claude',
  'libraries',
  'problems',
  'bookmarks',
  'english',
  'questions'
] as const

export type PhoneSection = (typeof PHONE_SECTIONS)[number]

export const PHONE_SECTION_LABEL: Record<PhoneSection, string> = {
  calendar: 'Календар',
  boards: 'Дошки',
  checklists: 'Чек-листи',
  templates: 'Шаблони',
  clients: 'Клієнти й проєкти',
  proposals: 'Відгуки',
  portfolio: 'Портфоліо',
  redflags: 'Червоні прапорці',
  goals: 'Цілі',
  jobs: 'Вакансії',
  income: 'Доходи',
  expenses: 'Витрати',
  debts: 'Борги',
  plans: 'Фінплани',
  ideas: 'Ідеї',
  notes: 'Нотатки',
  claude: 'ШІ-база',
  libraries: 'Бібліотеки',
  problems: 'Проблеми',
  bookmarks: 'Закладки',
  english: 'Англійська',
  questions: 'До співбесід'
}

/**
 * Adding from the phone: present when Vault takes additions and its Worker has the inbox. `key` — the inbox key
 * (inbox-crypto.ts); `sections` — where adding is allowed (strings: a newer Vault may know more); `platforms` — the
 * choice list of the client and project forms (only when Клієнти й проєкти is sent); `edits` — Vault also takes
 * changes of the records it sent (ops-edit.ts; older Vaults leave it out: the phone offers no «Редагувати»). Older
 * phone apps ignore it.
 */
export const inboxInfoSchema = z.object({
  key: z.string().regex(TOKEN_RE),
  sections: z.array(z.string().max(50)).max(50),
  platforms: z.array(z.object({ id: z.string().max(100), name: z.string() })).max(1000),
  edits: z.boolean().optional()
})

export type InboxInfo = z.output<typeof inboxInfoSchema>

/** A timer running on the computer: which record ( of the timer: project / checklist), since when. */
export const computerTimerSchema = z.object({
  type: z.string().max(40),
  id: z.string().max(100),
  title: z.string(),
  startedAt: z.number().int()
})

export type ComputerTimer = z.output<typeof computerTimerSchema>

export const SNAPSHOT_FORMAT = 'vault-phone-snapshot'

export const snapshotSchema = z.object({
  format: z.literal(SNAPSHOT_FORMAT),
  protocol: z.literal(PHONE_PROTOCOL),
  /** When Vault built it (ms). The phone keeps the newest it has seen and never goes back. */
  createdAt: z.number().int(),
  appVersion: z.string().max(50),
  sections: z.object({
    calendar: sectionSchemas.calendar.optional(),
    boards: sectionSchemas.boards.optional(),
    checklists: sectionSchemas.checklists.optional(),
    templates: sectionSchemas.templates.optional(),
    clients: sectionSchemas.clients.optional(),
    proposals: sectionSchemas.proposals.optional(),
    portfolio: sectionSchemas.portfolio.optional(),
    redflags: sectionSchemas.redflags.optional(),
    goals: sectionSchemas.goals.optional(),
    jobs: sectionSchemas.jobs.optional(),
    income: sectionSchemas.income.optional(),
    expenses: sectionSchemas.expenses.optional(),
    debts: sectionSchemas.debts.optional(),
    plans: sectionSchemas.plans.optional(),
    ideas: sectionSchemas.ideas.optional(),
    notes: sectionSchemas.notes.optional(),
    claude: sectionSchemas.claude.optional(),
    libraries: sectionSchemas.libraries.optional(),
    problems: sectionSchemas.problems.optional(),
    bookmarks: sectionSchemas.bookmarks.optional(),
    english: sectionSchemas.english.optional(),
    questions: sectionSchemas.questions.optional()
  }),
  /**
   * Tag name → its colour (`#rrggbb` of the tag palette) for the tags the sections use. Snapshots of older Vaults have
   * none: the phone draws such tags without a colour.
   */
  tagColors: z.record(z.string(), z.string()).optional(),
  inbox: inboxInfoSchema.optional(),
  /**
   * The timer running on the computer when the snapshot was made — only on a record the phone shows (a CRM project, a
   * checklist run): the phone shows it read only, «станом на» the snapshot. Absent — none, or older Vaults.
   */
  timer: computerTimerSchema.optional()
})

export type PhoneSnapshot = z.output<typeof snapshotSchema>

export type SnapshotSections = PhoneSnapshot['sections']

export type SectionData<S extends PhoneSection> = NonNullable<SnapshotSections[S]>

/** The decrypted JSON → a checked snapshot; null — not one this app can read (the caller says so). */
export function parseSnapshot(json: string): PhoneSnapshot | null {
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(json))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
