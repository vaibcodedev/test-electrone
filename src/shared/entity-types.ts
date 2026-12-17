/**
 * Registry of every top-level entity that participates in cross-cutting features:
 * global search, tags, links, pins/favorites, trash and export.
 * Adding a module = adding one entry here (Open/Closed principle).
 * «Проблеми»: у даних і посиланнях (links, tags, pins, trash, пошук, wiki-посилання `vault:fix/<id>`) тип лишається `fix`,
 * як і таблиця `fixes` та маршрут `/fixes`; у коді — Problem*, problems.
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
  'fix',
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
  idea: { label: 'Ідея', plural: 'Ідеї', route: (id) => `/ideas?open=${id}` },
  board: { label: 'Дошка', plural: 'Дошки', route: (id) => `/boards/${id}` },
  card: { label: 'Картка', plural: 'Картки', route: (id) => `/cards/${id}` },
  claude: { label: 'ШІ-база', plural: 'ШІ-база', route: (id) => `/claude?open=${id}` },
  library: { label: 'Бібліотека', plural: 'Бібліотеки', route: (id) => `/libraries?open=${id}` },
  component: { label: 'Компонент', plural: 'Компоненти', route: (id) => `/components/${id}` },
  design: { label: 'Дизайн', plural: 'Галерея', route: (id) => `/designs?open=${id}` },
  moodboard: { label: 'Добірка', plural: 'Добірки', route: (id) => `/designs/boards/${id}` },
  snippet: { label: 'Сніпет', plural: 'Сніпети', route: (id) => `/snippets?open=${id}` },
  client: { label: 'Клієнт', plural: 'Клієнти', route: (id) => `/clients/${id}` },
  project: { label: 'Проєкт', plural: 'Проєкти', route: (id) => `/projects/${id}` },
  checklist: { label: 'Чек-лист', plural: 'Чек-листи', route: (id) => `/checklists/${id}` },
  fix: {
    label: 'Проблема',
    plural: 'Проблеми',
    route: (id) => `/fixes?open=${id}`,
    saveModel: 'auto'
  },
  bookmark: { label: 'Закладка', plural: 'Закладки', route: (id) => `/bookmarks?open=${id}` },
  word: { label: 'Слово', plural: 'Англійська', route: (id) => `/english?open=${id}` },
  event: { label: 'Подія', plural: 'Календар', route: (id) => `/calendar?open=${id}` },
  note: { label: 'Нотатка', plural: 'Нотатки', route: (id) => `/notes?open=${id}` },
  proposal: { label: 'Відгук', plural: 'Відгуки', route: (id) => `/freelance/proposal/${id}` },
  template: {
    label: 'Шаблон',
    plural: 'Шаблони',
    route: (id) => `/freelance/templates?open=${id}`
  },
  case: { label: 'Кейс', plural: 'Портфоліо', route: (id) => `/freelance/portfolio?open=${id}` },
  redflag: {
    label: 'Червоний прапорець',
    plural: 'Червоні прапорці',
    route: (id) => `/freelance/flags?open=${id}`
  },
  application: {
    label: 'Вакансія',
    plural: 'Вакансії',
    route: (id) => `/jobs/applications?open=${id}`
  },
  company: { label: 'Компанія', plural: 'Компанії', route: (id) => `/jobs/companies?open=${id}` },
  question: {
    label: 'Питання',
    plural: 'Питання до співбесід',
    route: (id) => `/jobs/questions?open=${id}`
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
 * Titles a record gets from a «+ Створити» button, per type (only `explicit` types: an `auto` one is created from a
 * typed title, never as an empty draft). A record that still has one of these titles,
 * was never edited and has no content is a *draft*: creating another one reuses it, closing it discards it
 * (docs/design-system.md → Формы → Пустые записи). Old Russian defaults stay here so existing drafts match.
 */
export const DRAFT_TITLES: Partial<Record<EntityType, readonly string[]>> = {
  note: ['Нова нотатка', 'Новая заметка'],
  claude: [
    'Нова нотатка',
    'Нова гілка',
    'Новий скіл',
    'Новий плагін',
    'Новий гайд',
    'Новий промт',
    'Новая заметка',
    'Новая ветка',
    'Новый скил',
    'Новый плагин',
    'Новый гайд',
    'Новый промт'
  ],
  snippet: ['Новий сніпет', 'Новый сниппет'],
  component: ['Новий компонент', 'Новый компонент'],
  bookmark: ['Нова закладка', 'Новая закладка'],
  moodboard: ['Нова добірка', 'Новая подборка'],
  library: ['new-package'],
  case: ['Новий кейс', 'Новый кейс'],
  redflag: ['Новий прапорець', 'Новый флаг', 'Новый красный флаг'],
  template: ['Новий шаблон', 'Новый шаблон'],
  question: ['Нове питання', 'Новый вопрос'],
  checklist: ['Новий чек-лист', 'Новый чек-лист']
}
