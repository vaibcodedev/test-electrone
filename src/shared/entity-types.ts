/**
 * Registry of every top-level entity that participates in cross-cutting features:
 * global search, tags, links, pins/favorites, trash and export.
 * Adding a module = adding one entry here (Open/Closed principle).
 */
export const ENTITY_TYPES = [
  'idea',
  'board',
  'card',
  'claude',
  'library',
  'component',
  'design',
  'moodboard',
  'snippet',
  'client',
  'project',
  'checklist',
  'problem',
  'bookmark',
  'word',
  'event',
  'note',
  'proposal',
  'template',
  'case',
  'redflag',
  'application',
  'company',
  'question',
  'debt',
  'finplan',
  'devProject'
] as const

export type EntityType = (typeof ENTITY_TYPES)[number]

/**
 * Type names of older versions → today's. «Проблема» was `fix` (table `fixes`, route `/fixes`) up to beta.110:
 * migration 0035 renames it in the database, these keep text and files written before readable (a `vault:fix/<id>`
 * link pasted from an old backup or export, a chat of the ШІ saved before the update, an older extension).
 */
export const LEGACY_ENTITY_TYPES: Readonly<Record<string, EntityType>> = { fix: 'problem' }

/** A type name of today or of an older version → today's; anything else → null. */
export function currentEntityType(type: string): EntityType | null {
  if ((ENTITY_TYPES as readonly string[]).includes(type)) return type as EntityType
  return Object.hasOwn(LEGACY_ENTITY_TYPES, type) ? LEGACY_ENTITY_TYPES[type] : null
}

/**
 * Types that never reach an AI provider in any form (debts: names of creditors, amounts, notes; finance plans: goals and
 * sums; local projects: folder paths and notes with env variables and stand accesses): not as a record, not as a link
 * label inside another record, not as the open record of a page. Main's descriptors mark them `aiPrivate` too (a unit
 * test keeps both in step).
 */
export const AI_PRIVATE_TYPES: readonly EntityType[] = ['debt', 'finplan', 'devProject']
export const isAiPrivate = (type: string): boolean =>
  (AI_PRIVATE_TYPES as readonly string[]).includes(type)

/**
 * How an open record keeps what is typed (docs/design-system.md → Перегляд і редагування запису):
 * - `explicit` — view first, «Редагувати» / «Зберегти» / «Скасувати» (money, CRM, records with validation);
 * - `auto` — always editable, saves itself, no «Зберегти» / «Скасувати» at all; created only from a typed title
 *   (no empty «Нова …» record in the list). Knowledge and text.
 * One model per record type, never both in one form.
 */
export type SaveModel = 'explicit' | 'auto'

export interface EntityTypeMeta {
  label: string
  plural: string
  /** Route builder for the renderer; kept here so main (notifications/export) can use it too. */
  route: (id: string) => string
  /** Default `explicit`: a type moves to `auto` here, the record pane and editors follow by themselves. */
  saveModel?: SaveModel
}

export const ENTITY_META: Record<EntityType, EntityTypeMeta> = {
  idea: { label: 'Ідея', plural: 'Ідеї', route: (id) => `/ideas?open=${id}`, saveModel: 'auto' },
  board: { label: 'Дошка', plural: 'Дошки', route: (id) => `/boards/${id}` },
  card: { label: 'Картка', plural: 'Картки', route: (id) => `/cards/${id}` },
  claude: {
    label: 'ШІ-база',
    plural: 'ШІ-база',
    route: (id) => `/claude?open=${id}`,
    saveModel: 'auto'
  },
  library: {
    label: 'Бібліотека',
    plural: 'Бібліотеки',
    route: (id) => `/libraries?open=${id}`,
    saveModel: 'auto'
  },
  component: {
    label: 'Компонент',
    plural: 'Компоненти',
    route: (id) => `/components/${id}`,
    saveModel: 'auto'
  },
  design: {
    label: 'Дизайн',
    plural: 'Галерея',
    route: (id) => `/designs?open=${id}`,
    saveModel: 'auto'
  },
  moodboard: {
    label: 'Добірка',
    plural: 'Добірки',
    route: (id) => `/designs/boards/${id}`,
    saveModel: 'auto'
  },
  snippet: {
    label: 'Сніпет',
    plural: 'Сніпети',
    route: (id) => `/snippets?open=${id}`,
    saveModel: 'auto'
  },
  client: { label: 'Клієнт', plural: 'Клієнти', route: (id) => `/clients/${id}` },
  project: { label: 'Проєкт', plural: 'Проєкти', route: (id) => `/projects/${id}` },
  checklist: {
    label: 'Чек-лист',
    plural: 'Чек-листи',
    route: (id) => `/checklists/${id}`,
    saveModel: 'auto'
  },
  problem: {
    label: 'Проблема',
    plural: 'Проблеми',
    route: (id) => `/problems?open=${id}`,
    saveModel: 'auto'
  },
  bookmark: {
    label: 'Закладка',
    plural: 'Закладки',
    route: (id) => `/bookmarks?open=${id}`,
    saveModel: 'auto'
  },
  word: {
    label: 'Слово',
    plural: 'Англійська',
    route: (id) => `/english?open=${id}`,
    saveModel: 'auto'
  },
  event: { label: 'Подія', plural: 'Календар', route: (id) => `/calendar?open=${id}` },
  note: {
    label: 'Нотатка',
    plural: 'Нотатки',
    route: (id) => `/notes?open=${id}`,
    saveModel: 'auto'
  },
  proposal: { label: 'Відгук', plural: 'Відгуки', route: (id) => `/freelance/proposal/${id}` },
  template: {
    label: 'Шаблон',
    plural: 'Шаблони',
    route: (id) => `/freelance/templates?open=${id}`,
    saveModel: 'auto'
  },
  case: {
    label: 'Кейс',
    plural: 'Портфоліо',
    route: (id) => `/freelance/portfolio?open=${id}`,
    saveModel: 'auto'
  },
  redflag: {
    label: 'Червоний прапорець',
    plural: 'Червоні прапорці',
    route: (id) => `/freelance/flags?open=${id}`,
    saveModel: 'auto'
  },
  application: {
    label: 'Вакансія',
    plural: 'Вакансії',
    route: (id) => `/jobs/applications?open=${id}`
  },
  company: {
    label: 'Компанія',
    plural: 'Компанії',
    route: (id) => `/jobs/companies?open=${id}`,
    saveModel: 'auto'
  },
  question: {
    label: 'Питання',
    plural: 'Питання до співбесід',
    route: (id) => `/jobs/questions?open=${id}`,
    saveModel: 'auto'
  },
  debt: { label: 'Борг', plural: 'Борги', route: (id) => `/finance/debts?open=${id}` },
  finplan: { label: 'Фінплан', plural: 'Фінплани', route: (id) => `/finance/plans?open=${id}` },
  devProject: {
    label: 'Локальний проєкт',
    plural: 'Локальні проєкти',
    route: (id) => `/dev?open=${id}`
  }
}

/** The record type's save model; unknown or unmarked types are `explicit`. */
export const saveModelOf = (type: EntityType | undefined): SaveModel =>
  (type && ENTITY_META[type].saveModel) || 'explicit'

/**
 * Titles a record gets when it is made without one, per type. A record that still has one of these titles, was never
 * edited and has no content is a *draft*: creating another one reuses it, closing it discards it
 * (docs/design-system.md → Формы → Пустые записи). Every knowledge type is created from a typed title now
 * (`saveModel: 'auto'`); bookmarks keep theirs for the stubs the phone and the extension make. The empty «Нова …»
 * of older versions are told apart by their descriptors' `oldDrafts` (main) and moved to the trash once.
 */
export const DRAFT_TITLES: Partial<Record<EntityType, readonly string[]>> = {
  bookmark: ['Нова закладка', 'Новая закладка']
}
