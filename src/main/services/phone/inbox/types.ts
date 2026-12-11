/** What applying the phone's operations needs: the app's own API (create paths only) and the ledger. */
import type { Api } from '@shared/api'
import type { EntityType } from '@shared/entity-types'

/** The modules an operation may reach — through their public API, as the app's pages do. */
export type InboxApi = {
  checklists: Pick<Api['checklists'], 'get' | 'instantiate' | 'updateItem' | 'importTemplate'>
  templates: Pick<Api['templates'], 'create'>
  clients: Pick<Api['clients'], 'get' | 'create'>
  projects: Pick<Api['projects'], 'get' | 'create'>
  platforms: Pick<Api['platforms'], 'get'>
  finance: Pick<Api['finance'], 'createIncome' | 'createExpense'>
  debts: Pick<Api['debts'], 'get' | 'history' | 'create' | 'addEntry'>
  plans: Pick<Api['plans'], 'get' | 'create' | 'contribute'>
  ideas: Pick<Api['ideas'], 'create'>
  notes: Pick<Api['notes'], 'create'>
  claude: Pick<Api['claude'], 'create'>
  libraries: Pick<Api['libraries'], 'create'>
  bookmarks: Pick<Api['bookmarks'], 'createFromUrl'>
  english: Pick<Api['english'], 'create'>
  jobs: Pick<Api['jobs'], 'createQuestion'>
  timer: Pick<Api['timer'], 'list' | 'create'>
}

export interface RecordRef {
  type:
    | EntityType
    | 'income'
    | 'expense'
    | 'debtEntry'
    | 'contribution'
    | 'checklistItem'
    | 'timeRecord'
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
}

/** The operation's fields without its `type`: what the module's create takes. */
export function fields<T extends { type: string }>(op: T): Omit<T, 'type'> {
  const out: Partial<T> = { ...op }
  delete out.type
  return out as Omit<T, 'type'>
}
