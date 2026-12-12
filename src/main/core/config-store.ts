import { copyFileSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { settingsSchema, type Settings, type SettingsPatch } from '@shared/domain/system'
import {
  aiSettingsSchema,
  type AiSettings,
  type AiUsage,
  type AiMonthUsage
} from '@shared/domain/ai'
import { log } from './logger'
import { OWNED_SECTIONS, type OwnedSection } from './config-sections'
import { leftovers, parseConfig, withLeftovers, type Leftovers } from './config-parse'
import { retryBusy } from './util'
import {
  DEFAULTS,
  backupFolderSchema,
  phoneConfigSchema,
  telegramConfigSchema,
  type BackupFolderState,
  type ConfigShape,
  type StoredCaptureClient,
  type TelegramConfig,
  type PhoneConfig,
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
  /** The file exists but can't be read (antivirus lock, no access): never write over it, or the encrypted
   * keys and the seed ledger in it are lost. Changes live until the app closes. */
  private readOnly = false
  /** No config.json on this start: a new installation (or a new data folder) — nothing was updated. */
  private missing = false
  /** What a newer Vault wrote that this one does not know — sections and fields inside known ones: written back. */
  private unknown: Leftovers | null = null

  constructor(private readonly file: string) {
    this.data = this.read()
  }

  private read(): ConfigShape {
    let text: string
    try {
      text = retryBusy(() => readFileSync(this.file, 'utf8'), 2)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') this.missing = true
      else {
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
    const config = parseConfig(parsed as Partial<ConfigShape>)
    this.unknown = leftovers(parsed, config)
    return config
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
    writeFileSync(tmp, JSON.stringify(withLeftovers(this.data, this.unknown), null, 2))
    renameSync(tmp, this.file)
  }

  /** The file did not exist when Vault started: a fresh installation. */
  get fresh(): boolean {
    return this.missing
  }

  /** A section one service owns (config-sections.ts): a copy to read. */
  section<K extends OwnedSection>(key: K): ConfigShape[K] {
    return structuredClone(this.data[key])
  }

  /** Replaces that section whole, checked by its schema. */
  setSection<K extends OwnedSection>(key: K, value: ConfigShape[K]): void {
    this.data[key] = OWNED_SECTIONS[key].parse(value) as ConfigShape[K]
    this.scheduleWrite()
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

  get restoreSecretsNotice(): boolean {
    return this.data.restoreSecretsNotice
  }

  set restoreSecretsNotice(on: boolean) {
    this.data.restoreSecretsNotice = on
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

  get phone(): PhoneConfig {
    return { ...this.data.phone, sections: [...this.data.phone.sections] }
  }

  /** PhoneService only. */
  updatePhone(patch: Partial<PhoneConfig>): PhoneConfig {
    this.data.phone = phoneConfigSchema.parse({ ...this.data.phone, ...patch })
    this.scheduleWrite()
    return this.phone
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

export { DEFAULT_SETTINGS } from './config-shape'
export type { WindowState, BackupFolderState, StoredCaptureClient } from './config-shape'
