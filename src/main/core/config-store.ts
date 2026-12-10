import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { settingsSchema, type Settings, type SettingsPatch } from '@shared/domain/system'
import {
  aiSettingsSchema,
  aiUsageSchema,
  aiMonthsSchema,
  DEFAULT_AI_SETTINGS,
  type AiSettings,
  type AiUsage,
  type AiMonthUsage
} from '@shared/domain/ai'
import { log } from './logger'
import { retryBusy } from './util'
import {
  DEFAULTS,
  backupFolderSchema,
  isStoredClient,
  readBackupFolder,
  readSection,
  readSettings,
  readTelegram,
  telegramConfigSchema,
  type BackupFolderState,
  type ConfigShape,
  type StoredCaptureClient,
  type TelegramConfig,
  type WindowState
} from './config-shape'

type Listener = (settings: Settings) => void

/**
 * Small JSON store for machine-level config (window bounds, preferences).
 * Kept outside the database on purpose: restoring a backup must not move your window or change hotkeys.
 */
export class ConfigStore {
  private data: ConfigShape
  private listeners = new Set<Listener>()
  private writeTimer: NodeJS.Timeout | null = null
  /**
   * The file exists but could not be read (locked by an antivirus, no access): never write over it,
   * or the encrypted keys and the seed ledger in it would be lost. Changes live until the app closes.
   */
  private readOnly = false

  constructor(private readonly file: string) {
    this.data = this.read()
  }

  private read(): ConfigShape {
    let text: string
    try {
      text = retryBusy(() => readFileSync(this.file, 'utf8'), 2)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.readOnly = true
        log.error(`[config] ${this.file} cannot be read, starting from defaults without saving`, e)
      }
      return structuredClone(DEFAULTS)
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch (e) {
      this.keepBroken(e)
      return structuredClone(DEFAULTS)
    }
    // Valid JSON that is not an object (`null`, an array, a number) is as broken as a syntax error.
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      this.keepBroken(new Error('config is not an object'))
      return structuredClone(DEFAULTS)
    }
    const raw = parsed as Partial<ConfigShape>
    return {
      settings: readSettings(raw.settings),
      window: { ...DEFAULTS.window, ...raw.window },
      lastBackupAt: typeof raw.lastBackupAt === 'number' ? raw.lastBackupAt : null,
      backupFolder: readBackupFolder(raw.backupFolder),
      secrets: raw.secrets && typeof raw.secrets === 'object' ? raw.secrets : {},
      lastWeeklyReview: typeof raw.lastWeeklyReview === 'string' ? raw.lastWeeklyReview : null,
      lastJobNudge: typeof raw.lastJobNudge === 'string' ? raw.lastJobNudge : null,
      lastCardNudge: typeof raw.lastCardNudge === 'string' ? raw.lastCardNudge : null,
      lastFinanceNudge: typeof raw.lastFinanceNudge === 'string' ? raw.lastFinanceNudge : null,
      seeded: Array.isArray(raw.seeded)
        ? raw.seeded.filter((x): x is string => typeof x === 'string')
        : [],
      ai: readSection('AI setting', aiSettingsSchema, DEFAULT_AI_SETTINGS, raw.ai),
      aiUsage: aiUsageSchema.safeParse(raw.aiUsage).data ?? structuredClone(DEFAULTS.aiUsage),
      aiMonths: aiMonthsSchema.safeParse(raw.aiMonths).data ?? [],
      captureClients: Array.isArray(raw.captureClients)
        ? raw.captureClients.filter(isStoredClient).slice(0, 20)
        : [],
      timerAliveAt: typeof raw.timerAliveAt === 'number' ? raw.timerAliveAt : null,
      telegram: readTelegram(raw.telegram)
    }
  }

  /** A broken file holds the encrypted keys and the seed ledger: keep a copy before the next write replaces it. */
  private keepBroken(e: unknown): void {
    const copy = `${this.file}.broken-${Date.now()}`
    try {
      copyFileSync(this.file, copy)
    } catch {
      /* unreadable as well: nothing to keep */
    }
    log.error(`[config] ${this.file} is unreadable, starting from defaults (copy: ${copy})`, e)
  }

  private scheduleWrite(): void {
    if (this.writeTimer) clearTimeout(this.writeTimer)
    this.writeTimer = setTimeout(() => this.flush(), 300)
  }

  flush(): void {
    if (this.writeTimer) clearTimeout(this.writeTimer)
    this.writeTimer = null
    if (this.readOnly) return
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.data, null, 2))
    renameSync(tmp, this.file)
  }

  get settings(): Settings {
    return { ...this.data.settings }
  }

  updateSettings(patch: SettingsPatch): Settings {
    this.data.settings = settingsSchema.parse({ ...this.data.settings, ...patch })
    this.scheduleWrite()
    for (const l of this.listeners) l(this.settings)
    return this.settings
  }

  onSettingsChange(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get windowState(): WindowState {
    return { ...this.data.window }
  }

  set windowState(state: WindowState) {
    this.data.window = state
    this.scheduleWrite()
  }

  secret(key: string): string | null {
    return this.data.secrets[key] ?? null
  }

  setSecret(key: string, value: string | null): void {
    if (value) this.data.secrets[key] = value
    else delete this.data.secrets[key]
    this.scheduleWrite()
  }

  get lastWeeklyReview(): string | null {
    return this.data.lastWeeklyReview
  }

  set lastWeeklyReview(week: string | null) {
    this.data.lastWeeklyReview = week
    this.scheduleWrite()
  }

  get lastJobNudge(): string | null {
    return this.data.lastJobNudge
  }

  set lastJobNudge(day: string | null) {
    this.data.lastJobNudge = day
    this.scheduleWrite()
  }

  get lastCardNudge(): string | null {
    return this.data.lastCardNudge
  }

  set lastCardNudge(day: string | null) {
    this.data.lastCardNudge = day
    this.scheduleWrite()
  }

  get lastFinanceNudge(): string | null {
    return this.data.lastFinanceNudge
  }

  set lastFinanceNudge(day: string | null) {
    this.data.lastFinanceNudge = day
    this.scheduleWrite()
  }

  get aiSettings(): AiSettings {
    return structuredClone(this.data.ai)
  }

  /** Takes the whole validated section (AiService merges and checks patches). */
  updateAiSettings(next: AiSettings): void {
    this.data.ai = aiSettingsSchema.parse(next)
    this.scheduleWrite()
  }

  get aiUsage(): AiUsage {
    return { ...this.data.aiUsage }
  }

  set aiUsage(usage: AiUsage) {
    this.data.aiUsage = usage
    this.scheduleWrite()
  }

  get aiMonths(): AiMonthUsage[] {
    return this.data.aiMonths.map((m) => ({ ...m }))
  }

  set aiMonths(months: AiMonthUsage[]) {
    this.data.aiMonths = months
    this.scheduleWrite()
  }

  get captureClients(): StoredCaptureClient[] {
    return this.data.captureClients.map((c) => ({ ...c }))
  }

  set captureClients(clients: StoredCaptureClient[]) {
    this.data.captureClients = clients
    this.scheduleWrite()
  }

  isSeeded(key: string): boolean {
    return this.data.seeded.includes(key)
  }

  markSeeded(key: string): void {
    if (this.isSeeded(key)) return
    this.data.seeded.push(key)
    this.scheduleWrite()
  }

  get lastBackupAt(): number | null {
    return this.data.lastBackupAt
  }

  set lastBackupAt(ts: number | null) {
    this.data.lastBackupAt = ts
    this.scheduleWrite()
  }

  get timerAliveAt(): number | null {
    return this.data.timerAliveAt
  }

  set timerAliveAt(ts: number | null) {
    this.data.timerAliveAt = ts
    this.scheduleWrite()
  }

  get telegram(): TelegramConfig {
    return { ...this.data.telegram }
  }

  /** TelegramService only: the paired chat comes from «/start КОД», never from a renderer patch. */
  updateTelegram(patch: Partial<TelegramConfig>): TelegramConfig {
    this.data.telegram = telegramConfigSchema.parse({ ...this.data.telegram, ...patch })
    this.scheduleWrite()
    return this.telegram
  }

  get backupFolder(): BackupFolderState {
    return structuredClone(this.data.backupFolder)
  }

  /** BackupService only: the path comes from its own dialog, never from a renderer patch. */
  updateBackupFolder(patch: Partial<BackupFolderState>): BackupFolderState {
    this.data.backupFolder = backupFolderSchema.parse({ ...this.data.backupFolder, ...patch })
    this.scheduleWrite()
    return this.backupFolder
  }
}

/** Remembers which seed sets were created (ConfigStore implements it). */
export type SeedLedger = Pick<ConfigStore, 'isSeeded' | 'markSeeded'>

/**
 * Seeds a set once per installation. A non-empty table counts as seeded (databases from before the
 * ledger), so templates the user deleted aren't re-created on a later start once the trash is emptied.
 */
export function seedOnce(
  ledger: SeedLedger,
  key: string,
  hasRows: () => boolean,
  seed: () => void
): void {
  if (ledger.isSeeded(key)) return
  if (!hasRows()) seed()
  ledger.markSeeded(key)
}

export { DEFAULT_SETTINGS } from './config-shape'
export type { WindowState, BackupFolderState, StoredCaptureClient } from './config-shape'
