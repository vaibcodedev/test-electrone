/** Application level: import, weekly review, capture, backups, storage, settings, updates, shell, text menu, sandbox. */

import type { EntitySummary } from '../domain/common'
import type { TextEditCommand } from '../domain/text-menu'
import type {
  CaptureInfo,
  ExtensionInstallResult,
  PairAnswer,
  PairRequestView
} from '../domain/dev'
import type {
  PlanCardsInput,
  ReviewNotesInput,
  WeekSeries,
  WeekSeriesInput,
  WeeklyReview
} from '../domain/review'
import type { SandboxInfo, SeedSet } from '../domain/sandbox'
import type { ImportKind, ImportResult } from '../domain/import'
import type {
  AppInfo,
  BackupEntry,
  BackupFolderInfo,
  DashboardData,
  ExportFormat,
  QuickAddInput,
  Settings,
  SettingsPatch,
  StorageFolder,
  StorageFreed,
  StorageUsage,
  UpdateStatus
} from '../domain/system'

/** Bulk import from JSON (see shared/domain/import IMPORT_DEFS). */
export interface ImporterApi {
  run(args: { kind: ImportKind; payload: unknown }): Promise<ImportResult>
}

export interface ReviewApi {
  /** Week by its Monday (yyyy-mm-dd); current week when omitted. */
  get(args?: { weekStart?: string }): Promise<WeeklyReview>
  saveNotes(input: ReviewNotesInput): Promise<void>
  /** Cards from the saved plan's «- [ ]» lines; each used line gets a link to its card. */
  createCards(input: PlanCardsInput): Promise<{ boardId: string; count: number }>
  list(): Promise<{ weekStart: string; hasNotes: boolean }[]>
  /** Weekly numbers of the main metrics for the last weeks (mini-graphs next to the metrics). */
  series(args?: WeekSeriesInput): Promise<WeekSeries>
}

export interface CaptureApi {
  info(): Promise<CaptureInfo>
  /** A new key: every extension (paired or with a pasted key) is disconnected — «Відключити». */
  regenerateKey(): Promise<CaptureInfo>
  openExtensionDir(): Promise<void>
  /** Refreshes the extension folder, copies its path and opens chrome://extensions when Chrome is found. */
  installExtension(): Promise<ExtensionInstallResult>
  /** The pairing request waiting for an answer (the dialog reads it on start), or null. */
  pairRequest(): Promise<PairRequestView | null>
  /** «Дозволити» / «Відхилити»: refused when the request is gone or was replaced meanwhile. */
  answerPair(input: PairAnswer): Promise<void>
}

export interface BackupApi {
  list(): Promise<BackupEntry[]>
  /** Creates a backup; with `saveAs` asks where to save it, otherwise stores in the backups folder. */
  create(args: { saveAs: boolean }): Promise<BackupEntry | null>
  /** Asks for a backup file (or uses `path`) and restores it. The app reloads afterwards. */
  restore(args: { path?: string }): Promise<boolean>
  /** A backup from another computer was restored: its secrets (passwords, keys, tokens) can't be opened here. */
  secretsNotice(): Promise<boolean>
  /** The notice was shown: it doesn't come back. */
  dismissSecretsNotice(): Promise<void>
  /** «Папка для копій»: where the second copy goes and how the last attempt went. */
  folder(): Promise<BackupFolderInfo>
  /** Picks the folder in a main-process dialog (never a path from the renderer); null — cancelled. */
  chooseFolder(): Promise<BackupFolderInfo | null>
  /** Back to the default: backups only in Vault's own folder. Copies already in the folder stay. */
  resetFolder(): Promise<BackupFolderInfo>
  openFolder(): Promise<void>
  /** Exports all data to a zip (markdown files or one JSON). Returns the saved path or null if cancelled. */
  export(format: ExportFormat): Promise<string | null>
}

/** Налаштування → Сховище: disk use by category and the cleanups that cannot touch user data. */
export interface StorageApi {
  /** Sizes by category; cached in main (10 s + a folder fingerprint). */
  usage(): Promise<StorageUsage>
  /** Drops the cache: the next usage() walks the disk again («Перерахувати»). */
  recount(): Promise<void>
  /** HTTP cache, V8 code cache, shader cache, Cache Storage. Never localStorage/IndexedDB/cookies. */
  clearCache(): Promise<StorageFreed>
  /** Rotated logs next to the current one; the current log stays. */
  clearLogs(): Promise<StorageFreed>
  /** Regular backups beyond backupKeep, pre-restore copies beyond the newest, stale .part files. */
  pruneBackups(): Promise<StorageFreed>
  openFolder(args: { folder: StorageFolder }): Promise<void>
}

export interface SettingsApi {
  get(): Promise<Settings>
  update(patch: SettingsPatch): Promise<Settings>
  info(): Promise<AppInfo>
  openDataDir(): Promise<void>
  /** Opens the log file folder. */
  openLogs(): Promise<void>
}

export interface UpdatesApi {
  status(): Promise<UpdateStatus>
  check(): Promise<UpdateStatus>
  install(): Promise<void>
}

export interface AppApi {
  dashboard(): Promise<DashboardData>
  /** `existing` — a link already in «Закладки»: nothing new was made, the summary is the saved bookmark. */
  quickAdd(input: QuickAddInput): Promise<EntitySummary & { existing?: boolean }>
  /** Hides the quick-add window. */
  closeQuickAdd(): Promise<void>
  showMain(args?: { route?: string }): Promise<void>
  openExternal(url: string): Promise<void>
  copyText(text: string): Promise<void>
  /** Renderer errors go to the main log file. */
  logError(args: { message: string; stack?: string; source?: string }): Promise<void>
  /** Renderer reports the theme it actually shows, so the native window buttons match it. */
  setWindowTheme(theme: 'light' | 'dark'): Promise<void>
}

/**
 * The text menu's commands (shared/domain/text-menu.ts). Each one is for the menu `id` main last opened and
 * only what that menu allowed; it acts on the focused field of the window the menu was opened in.
 */
export interface TextMenuApi {
  edit(args: { id: number; command: TextEditCommand }): Promise<void>
  /** `word` must be one of the menu's suggestions. */
  replaceMisspelling(args: { id: number; word: string }): Promise<void>
  /** Adds the menu's misspelled word to the spellchecker's own dictionary. */
  addToDictionary(args: { id: number }): Promise<void>
}

/**
 * «Тестовий режим». No method takes an argument: the sandbox folder is always computed in main, a path never
 * comes from the renderer. enter / exit / clear (in the sandbox) relaunch Vault a moment after answering.
 */
export interface SandboxApi {
  info(): Promise<SandboxInfo>
  /** Main profile only: relaunch with the test data. */
  enter(): Promise<void>
  /** Sandbox only: relaunch with the real data. */
  exit(): Promise<void>
  /** Main: delete the test folder (only with its own marker). Sandbox: relaunch with a fresh test database. */
  clear(): Promise<void>
  /** Sandbox only, each set once per test database: writes it into the open database (no relaunch). */
  fill(set: SeedSet): Promise<{ created: number }>
  /** Sandbox only: «Заповнити заново» — relaunch with a wiped test database and `set` written on the start. */
  reseed(set: SeedSet): Promise<void>
}
