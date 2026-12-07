/**
 * «Тестовий режим»: a second data profile of Vault in its own userData folder (`<main userData>-sandbox`).
 * The profile is a process argument, never a setting: a normal start always opens the real data.
 */
export const PROFILE_KINDS = ['main', 'sandbox'] as const
export type ProfileKind = (typeof PROFILE_KINDS)[number]

/** Main → renderer through webPreferences.additionalArguments (read in preload). */
export const PROFILE_ARG_PREFIX = '--vault-profile='

/**
 * Data sets of the test database. `empty` is the wiped database itself; `states` holds every state of every
 * screen (barely filled records, records at the limits, each value of each status) in moderate numbers; `many` is
 * `demo` plus 40+ records in every list and block, over a page (100) in the virtualized lists.
 */
export const SEED_SETS = ['empty', 'demo', 'states', 'many'] as const
export type SeedSet = (typeof SEED_SETS)[number]

export const SEED_SET_META: Record<SeedSet, { label: string; hint: string }> = {
  empty: { label: 'Порожня', hint: 'Нічого, крім стандартних шаблонів і сайтів вакансій.' },
  demo: {
    label: 'Звичайна',
    hint: 'Кілька прикладів у кожному розділі: ідеї з дошкою, клієнт із проєктом, гроші, вакансії.'
  },
  states: {
    label: 'Усі стани',
    hint: 'Кожен стан кожного екрана: майже порожні й гранично довгі записи, усі статуси, прострочене й майбутнє, кошик.'
  },
  many: {
    label: 'Багато',
    hint: 'Звичайна плюс щонайменше 40 записів у кожному списку й блоці, понад 100 в основних списках.'
  }
}

/** A set being written into the test database now (steps of the set, for «Готово X з Y»). */
export interface SeedProgress {
  set: SeedSet
  done: number
  total: number
  /** The section being filled, e.g. «Ідеї». */
  step: string
}

export interface SandboxInfo {
  profile: ProfileKind
  /** userData of the test Vault («…-sandbox»). Display only: no RPC method takes a path. */
  dir: string
  /** The folder exists at all (not only vault.db): leftovers of a failed start can be cleared too. */
  exists: boolean
  /** Main profile only, counted asynchronously; null in the sandbox (not shown there). */
  sizeBytes: number | null
  /** False under `npm run dev` (electron-vite owns the process and cannot be relaunched). */
  canSwitch: boolean
  /** Sandbox only: the sets already written into this test database (empty in the main profile). */
  seeded: SeedSet[]
  /** Sandbox only: a set being written now. */
  filling: SeedProgress | null
  /** Scripts running in «Розробка»: the confirm says they will stop. */
  runningScripts: number
  /** Sandbox only: where the real backups are, for the «Відновити з файлу» hint. Display only. */
  mainBackupsDir: string | null
}
