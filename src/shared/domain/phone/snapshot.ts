/**
 * A phone snapshot: the sections the person chose in «Налаштування › Телефон», as Vault saw them at `createdAt`.
 * Versioned by `protocol`; the phone reads it with `parseSnapshot` after decrypting (crypto.ts).
 */
import { z } from 'zod'
import { PHONE_PROTOCOL } from './protocol'
import { sectionSchemas } from './sections'

/** In the order the phone shows them. Names follow the app's menu. */
export const PHONE_SECTIONS = [
  'checklists',
  'templates',
  'clients',
  'income',
  'expenses',
  'debts',
  'plans',
  'ideas',
  'notes',
  'claude',
  'libraries',
  'bookmarks',
  'english',
  'questions'
] as const

export type PhoneSection = (typeof PHONE_SECTIONS)[number]

export const PHONE_SECTION_LABEL: Record<PhoneSection, string> = {
  checklists: 'Чек-листи',
  templates: 'Шаблони',
  clients: 'Клієнти й проєкти',
  income: 'Доходи',
  expenses: 'Витрати',
  debts: 'Борги',
  plans: 'Фінплани',
  ideas: 'Ідеї',
  notes: 'Нотатки',
  claude: 'ШІ-база',
  libraries: 'Бібліотеки',
  bookmarks: 'Закладки',
  english: 'Англійська',
  questions: 'До співбесід'
}

export const SNAPSHOT_FORMAT = 'vault-phone-snapshot'

export const snapshotSchema = z.object({
  format: z.literal(SNAPSHOT_FORMAT),
  protocol: z.literal(PHONE_PROTOCOL),
  /** When Vault built it (ms). The phone keeps the newest it has seen and never goes back. */
  createdAt: z.number().int(),
  appVersion: z.string().max(50),
  sections: z.object({
    checklists: sectionSchemas.checklists.optional(),
    templates: sectionSchemas.templates.optional(),
    clients: sectionSchemas.clients.optional(),
    income: sectionSchemas.income.optional(),
    expenses: sectionSchemas.expenses.optional(),
    debts: sectionSchemas.debts.optional(),
    plans: sectionSchemas.plans.optional(),
    ideas: sectionSchemas.ideas.optional(),
    notes: sectionSchemas.notes.optional(),
    claude: sectionSchemas.claude.optional(),
    libraries: sectionSchemas.libraries.optional(),
    bookmarks: sectionSchemas.bookmarks.optional(),
    english: sectionSchemas.english.optional(),
    questions: sectionSchemas.questions.optional()
  }),
  /**
   * Tag name → its colour (`#rrggbb` of the tag palette) for the tags the sections use. Snapshots of older Vaults have
   * none: the phone draws such tags without a colour.
   */
  tagColors: z.record(z.string(), z.string()).optional()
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
