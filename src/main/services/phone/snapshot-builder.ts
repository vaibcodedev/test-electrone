/**
 * Builds the phone snapshot of the chosen sections and checks it against the shared schema (which also drops any
 * field it doesn't list — a second allowlist after the per-section mapping). Record links to what the phone never
 * shows, or that are in the trash, lose their names (safe-text.ts). Between sections it yields to the event loop, so
 * the window stays responsive.
 */
import {
  PHONE_SECTIONS,
  SNAPSHOT_FORMAT,
  snapshotSchema,
  type PhoneSection,
  type InboxInfo,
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
import { goneLinks, hiddenTypes, phoneSafe, phoneSafeText, type HiddenLinks } from './safe-text'
import { Favorites, TagNames, type PhoneSources } from './sources'

/** Lets other work of the main process (IPC, windows) run between sections. */
const breathe = (): Promise<void> => new Promise((r) => setImmediate(r))

export async function buildSections(
  src: PhoneSources,
  chosen: readonly PhoneSection[],
  now: number,
  tags: TagNames = new TagNames()
): Promise<SnapshotSections> {
  const want = new Set(chosen)
  const out: SnapshotSections = {}
  let months: FinanceMonths | null = null
  const sharedMonths = async (): Promise<FinanceMonths> =>
    (months ??= await financeMonths(src, now))
  let favorites: Favorites | null = null
  const fav = async (): Promise<Favorites> => (favorites ??= await Favorites.load(src))
  // In the fixed order, so equal data always gives equal JSON (and the same hash).
  for (const s of PHONE_SECTIONS) {
    if (!want.has(s)) continue
    await breathe()
    switch (s) {
      case 'checklists':
        out.checklists = await checklistsSection(src, tags, await fav())
        break
      case 'templates':
        out.templates = await templatesSection(src, tags)
        break
      case 'clients':
        out.clients = await clientsSection(src, tags)
        break
      case 'income':
        out.income = await incomeSection(src, now, await sharedMonths())
        break
      case 'expenses':
        out.expenses = await expensesSection(src, now, await sharedMonths(), want.has('debts'))
        break
      case 'debts':
        out.debts = await debtsSection(src)
        break
      case 'plans':
        out.plans = await plansSection(src)
        break
      case 'ideas':
        out.ideas = await ideasSection(src, tags, await fav())
        break
      case 'notes':
        out.notes = await notesSection(src, tags, await fav())
        break
      case 'claude':
        out.claude = await claudeSection(src, tags, await fav())
        break
      case 'libraries':
        out.libraries = await librariesSection(src, tags, await fav())
        break
      case 'bookmarks':
        out.bookmarks = await bookmarksSection(src, tags, await fav())
        break
      case 'english':
        out.english = await englishSection(src, tags, await fav())
        break
      case 'questions':
        out.questions = await questionsSection(src, tags, await fav())
        break
    }
  }
  return out
}

/**
 * The whole snapshot, checked by the schema; throws (ZodError) when the builder and the schema disagree. `inbox` —
 * adding from the phone is on (runner.ts).
 */
export async function buildSnapshot(
  src: PhoneSources,
  chosen: readonly PhoneSection[],
  now: number,
  appVersion: string,
  inbox?: InboxInfo
): Promise<PhoneSnapshot> {
  const tags = new TagNames()
  const types = hiddenTypes(chosen)
  const raw = await buildSections(src, chosen, now, tags)
  const hidden: HiddenLinks = { types, refs: await goneLinks(raw, types, src.mentions) }
  const sections = phoneSafe(raw, hidden)
  // Keyed by the tag names exactly as the sections carry them (made safe the same way).
  const tagColors = Object.fromEntries(
    Object.entries(tags.colors()).map(([name, color]) => [phoneSafeText(name, hidden), color])
  )
  return snapshotSchema.parse({
    format: SNAPSHOT_FORMAT,
    protocol: PHONE_PROTOCOL,
    createdAt: now,
    appVersion,
    sections,
    tagColors,
    inbox
  })
}
