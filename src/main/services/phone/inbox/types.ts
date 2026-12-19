/** What applying the phone's operations needs: the app's own API (create and update paths only) and the ledger. */
import type { Api } from '@shared/api'
import { editPatch } from '@shared/domain/phone/ops-edit'
import type { PhoneSection } from '@shared/domain/phone/snapshot'
import type { EntityType } from '@shared/entity-types'

/** The modules an operation may reach — through their public API, as the app's pages do. */
export type InboxApi = {
  checklists: Pick<
    Api['checklists'],
    'get' | 'instantiate' | 'updateItem' | 'importTemplate' | 'update'
  >
  templates: Pick<Api['templates'], 'get' | 'create' | 'update'>
  clients: Pick<Api['clients'], 'get' | 'create' | 'update'>
  projects: Pick<Api['projects'], 'get' | 'create' | 'update'>
  platforms: Pick<Api['platforms'], 'get'>
  proposals: Pick<Api['proposals'], 'get' | 'create' | 'update'>
  redflags: Pick<Api['redflags'], 'create'>
  goals: Pick<Api['goals'], 'create'>
  finance: Pick<
    Api['finance'],
    | 'createIncome'
    | 'createExpense'
    | 'incomes'
    | 'expenses'
    | 'updateIncome'
    | 'updateExpense'
    | 'regularIncomes'
    | 'regularIncomeMonth'
    | 'createRegularIncome'
    | 'updateRegularIncome'
    | 'setRegularIncomeReceived'
    | 'subscriptions'
    | 'subscriptionMonth'
    | 'setSubscriptionPaid'
    | 'createSubscription'
    | 'updateSubscription'
    | 'createWithdrawal'
  >
  debts: Pick<Api['debts'], 'get' | 'history' | 'create' | 'addEntry' | 'update'>
  plans: Pick<Api['plans'], 'get' | 'create' | 'contribute' | 'update'>
  ideas: Pick<Api['ideas'], 'get' | 'create' | 'update'>
  notes: Pick<Api['notes'], 'get' | 'create' | 'update'>
  claude: Pick<Api['claude'], 'get' | 'create' | 'update'>
  libraries: Pick<Api['libraries'], 'get' | 'create' | 'update'>
  problems: Pick<Api['problems'], 'get' | 'create' | 'update'>
  events: Pick<Api['events'], 'get' | 'create' | 'update'>
  boards: Pick<Api['boards'], 'details'>
  cards: Pick<Api['cards'], 'get' | 'create' | 'update' | 'addCheck' | 'updateCheck'>
  /** A card's tags by name: an existing tag (any case) or a new one. */
  tags: Pick<Api['tags'], 'list' | 'create'>
  bookmarks: Pick<Api['bookmarks'], 'get' | 'createFromUrl' | 'update'>
  english: Pick<Api['english'], 'get' | 'create' | 'update'>
  jobs: Pick<
    Api['jobs'],
    | 'question'
    | 'createQuestion'
    | 'updateQuestion'
    | 'get'
    | 'create'
    | 'update'
    | 'addStage'
    | 'updateStage'
    | 'company'
    | 'findCompany'
    | 'createCompany'
  >
  timer: Pick<Api['timer'], 'list' | 'create'>
  /** Whether the records a text links to are live: what the phone saw of a link (safe-text.ts). */
  mentions: Pick<Api['mentions'], 'resolve'>
}

export interface RecordRef {
  type:
    | EntityType
    | 'income'
    | 'regularIncome'
    | 'expense'
    | 'subscription'
    | 'withdrawal'
    | 'debtEntry'
    | 'contribution'
    | 'checklistItem'
    | 'timeRecord'
    | 'cardCheck'
    | 'goal'
  id: string
}

/** What an operation made; `message` — a remark for the phone («Уже є в Закладках»). */
export interface Applied {
  ref: RecordRef
  message: string | null
}

export interface ApplyContext {
  api: InboxApi
  /** What an earlier inbox item made (a run started on the phone); null — not applied (unknown, refused, pending). */
  madeBy: (itemId: string) => RecordRef | null
  now: () => number
  /** The sections sent to the phone now: which links its copy hid (an edit keeps them). */
  sections: readonly PhoneSection[]
}

/** The operation's fields without its `type`: what the module's create takes. */
export function fields<T extends { type: string }>(op: T): Omit<T, 'type'> {
  const out: Partial<T> = { ...op }
  delete out.type
  return out as Omit<T, 'type'>
}

export const made = (
  type: RecordRef['type'],
  id: string,
  message: string | null = null
): Applied => ({ ref: { type, id }, message })

/** What an edit changes (its fields without the record, the version it saw and its type), as a module's patch. */
export const patchOf = <T extends { type: string }>(op: T): Partial<Omit<T, 'type' | 'id'>> =>
  editPatch(op) as Partial<Omit<T, 'type' | 'id'>>
