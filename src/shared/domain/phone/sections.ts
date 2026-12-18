/**
 * What each section of a phone snapshot holds: an explicit list of fields per record (Vault builds it field by field,
 * never from a raw row). Text only — no files, pictures or attachments. Derived numbers (balances, totals, plan
 * progress) are counted by Vault and arrive ready.
 *
 * Enumerations travel as strings: a newer Vault may know a status an older phone app doesn't — the app shows it as is
 * instead of failing to read the whole snapshot. Unknown fields are dropped on reading, so a newer Vault can add them.
 */
import { z } from 'zod'
import { favorite, id, money, num, record, str, ts } from './fields'
import { debtsSchema, expensesSchema, incomeSchema, plansSchema } from './sections-finance'
import { moreSectionSchemas } from './sections-more'

export const checklistItemSchema = z.object({
  /** Snapshots of Vaults before adding from the phone have none: such items can't be ticked on the phone. */
  id: id.optional(),
  text: str,
  hint: str,
  section: str,
  done: z.boolean()
})

export const checklistSchema = z.object({
  ...record,
  title: str,
  description: str,
  /** template | run */
  kind: str,
  favorite,
  total: num,
  done: num,
  items: z.array(checklistItemSchema),
  /** Time recorded on a run (minutes, the running timer counted to the snapshot). Older snapshots have none. */
  trackedMinutes: num.optional()
})

export const templateSchema = z.object({
  ...record,
  title: str,
  situation: str,
  /** Who it is for (TemplatePurpose). */
  purpose: str,
  trigger: str,
  note: str,
  /** Every version in order, the first one included. */
  versions: z.array(z.object({ name: str, body: str }))
})

export const clientSchema = z.object({
  ...record,
  name: str,
  company: str,
  email: str,
  phone: str,
  messenger: str,
  website: str,
  country: str,
  status: str,
  currency: str,
  notes: str,
  howToCommunicate: str,
  projectCount: num,
  activeProjectCount: num,
  paid: money,
  outstanding: money,
  overdue: money,
  /** Where the client came from (a freelance platform); null — direct. Older snapshots have none. */
  platformId: id.nullable().optional()
})

export const projectSchema = z.object({
  ...record,
  clientId: id.nullable(),
  clientName: str.nullable(),
  platformId: id.nullable().optional(),
  platformName: str.nullable(),
  title: str,
  description: str,
  status: str,
  billing: str,
  rate: num,
  fixedPrice: num,
  currency: str,
  startAt: ts.nullable(),
  dueAt: ts.nullable(),
  repoUrl: str,
  stagingUrl: str,
  prodUrl: str,
  trackedMinutes: num,
  paid: money,
  outstandingAmount: num,
  overduePayments: num
})

export const ideaSchema = z.object({
  ...record,
  favorite,
  title: str,
  body: str,
  status: str,
  impact: num
})

export const noteSchema = z.object({ ...record, favorite, title: str, body: str, folder: str })

/** The freelance platforms of «Клієнти й проєкти» (the platform filter): name and its colour. */
export const platformSchema = z.object({ id, name: str, color: str.nullable() })

export const claudeSchema = z.object({
  ...record,
  favorite,
  kind: str,
  title: str,
  summary: str,
  content: str,
  url: str,
  works: z.boolean()
})

export const librarySchema = z.object({
  ...record,
  favorite,
  name: str,
  purpose: str,
  notes: str,
  status: str,
  npmUrl: str,
  githubUrl: str,
  docsUrl: str,
  installCmd: str
})

export const bookmarkSchema = z.object({
  ...record,
  favorite,
  /** Last opened from Vault (the order «Нещодавно відкриті»); null — never. */
  openedAt: ts.nullable().optional(),
  title: str,
  url: str,
  kind: str,
  description: str,
  siteName: str.nullable(),
  status: str,
  reading: z.boolean(),
  progress: num,
  rating: num,
  notes: str
})

export const wordSchema = z.object({
  ...record,
  favorite,
  term: str,
  translation: str,
  kind: str,
  transcription: str,
  example: str,
  exampleTranslation: str,
  context: str,
  notes: str,
  stage: str
})

export const questionSchema = z.object({
  ...record,
  favorite,
  category: str,
  topic: str,
  question: str,
  answer: str,
  lang: str,
  difficulty: num
})

export const sectionSchemas = {
  checklists: z.array(checklistSchema),
  templates: z.array(templateSchema),
  clients: z.object({
    clients: z.array(clientSchema),
    projects: z.array(projectSchema),
    /** Older snapshots have none: the phone offers no platform filter then. */
    platforms: z.array(platformSchema).optional()
  }),
  income: incomeSchema,
  expenses: expensesSchema,
  debts: debtsSchema,
  plans: plansSchema,
  ideas: z.array(ideaSchema),
  notes: z.array(noteSchema),
  claude: z.array(claudeSchema),
  libraries: z.array(librarySchema),
  bookmarks: z.array(bookmarkSchema),
  english: z.array(wordSchema),
  questions: z.array(questionSchema),
  ...moreSectionSchemas
} as const
