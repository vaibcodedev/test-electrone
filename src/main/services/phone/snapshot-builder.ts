/**
 * Builds the phone snapshot of the chosen sections and checks it against the shared schema (which also drops any
 * field it doesn't list — a second allowlist after the per-section mapping).
 */
import {
  PHONE_SECTIONS,
  SNAPSHOT_FORMAT,
  snapshotSchema,
  type PhoneSection,
  type PhoneSnapshot,
  type SnapshotSections
} from '@shared/domain/phone/snapshot'
import { PHONE_PROTOCOL } from '@shared/domain/phone/protocol'
import {
  debtsSection,
  expensesSection,
  financeMonths,
  incomeSection,
  plansSection,
  type FinanceMonths
} from './sections-finance'
import {
  bookmarksSection,
  checklistsSection,
  claudeSection,
  clientsSection,
  englishSection,
  ideasSection,
  librariesSection,
  notesSection,
  questionsSection,
  templatesSection
} from './sections-records'
import type { PhoneSources } from './sources'

export async function buildSections(
  src: PhoneSources,
  chosen: readonly PhoneSection[],
  now: number
): Promise<SnapshotSections> {
  const want = new Set(chosen)
  const out: SnapshotSections = {}
  let months: FinanceMonths | null = null
  const sharedMonths = async (): Promise<FinanceMonths> =>
    (months ??= await financeMonths(src, now))
  // In the fixed order, so equal data always gives equal JSON (and the same hash).
  for (const s of PHONE_SECTIONS) {
    if (!want.has(s)) continue
    switch (s) {
      case 'checklists':
        out.checklists = await checklistsSection(src)
        break
      case 'templates':
        out.templates = await templatesSection(src)
        break
      case 'clients':
        out.clients = await clientsSection(src)
        break
      case 'income':
        out.income = await incomeSection(src, now, await sharedMonths())
        break
      case 'expenses':
        out.expenses = await expensesSection(src, now, await sharedMonths())
        break
      case 'debts':
        out.debts = await debtsSection(src)
        break
      case 'plans':
        out.plans = await plansSection(src)
        break
      case 'ideas':
        out.ideas = await ideasSection(src)
        break
      case 'notes':
        out.notes = await notesSection(src)
        break
      case 'claude':
        out.claude = await claudeSection(src)
        break
      case 'libraries':
        out.libraries = await librariesSection(src)
        break
      case 'bookmarks':
        out.bookmarks = await bookmarksSection(src)
        break
      case 'english':
        out.english = await englishSection(src)
        break
      case 'questions':
        out.questions = await questionsSection(src)
        break
    }
  }
  return out
}

/** The whole snapshot, checked by the schema; throws (ZodError) when the builder and the schema disagree. */
export async function buildSnapshot(
  src: PhoneSources,
  chosen: readonly PhoneSection[],
  now: number,
  appVersion: string
): Promise<PhoneSnapshot> {
  return snapshotSchema.parse({
    format: SNAPSHOT_FORMAT,
    protocol: PHONE_PROTOCOL,
    createdAt: now,
    appVersion,
    sections: await buildSections(src, chosen, now)
  })
}
