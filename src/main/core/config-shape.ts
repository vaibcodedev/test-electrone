/** What config.json holds: its sections, defaults and how each is read back (a broken section falls back alone). */

import { DEFAULT_QUICK_ADD_SHORTCUT, settingsSchema, type Settings } from '@shared/domain/system'
import {
  DEFAULT_AI_SETTINGS,
  type AiMonthUsage,
  type AiSettings,
  type AiUsage
} from '@shared/domain/ai'
import { z } from 'zod'
import { ENGLISH_NEW_PER_DAY, ENGLISH_REVIEWS_PER_DAY } from '@shared/domain/english'
import { DEFAULT_IDLE_MINUTES } from '@shared/domain/time'
import { log } from './logger'
import { CLOUDFLARE_ACCOUNT_RE } from '@shared/domain/phone/cloud'
import { INSTALL_ID_RE } from '@shared/domain/phone/protocol'
import { PHONE_SECTIONS } from '@shared/domain/phone/snapshot'
import { NO_WHATS_NEW, type ExtensionSeen, type WhatsNewConfig } from './config-sections'

export interface WindowState {
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

/**
 * «Бекап → Папка для копій». Outside `settings` on purpose: settings.update comes from the renderer, and the folder
 * where rotation deletes files must only ever be set by the main-process dialog.
 */
export const backupFolderSchema = z.object({
  path: z.string().min(1).max(1000).nullable(),
  /** Names this installation's copies (`vault-<host>-<id>-…`): rotation in a shared folder touches only them. */
  machineId: z
    .string()
    .regex(/^[0-9a-f]{8}$/)
    .nullable(),
  lastOkAt: z.number().nullable(),
  /** Stamp of the newest local backup already in the folder: the hourly check doesn't touch the folder for it. */
  lastStamp: z.string().max(40).nullable(),
  lastError: z.object({ at: z.number(), message: z.string().max(1000) }).nullable()
})

export type BackupFolderState = z.infer<typeof backupFolderSchema>

/**
 * «Telegram»: the bot's state between starts (the token itself lives in `secrets`). Outside `settings` on purpose:
 * the paired chat is set only by «/start КОД» in main, never by a renderer patch.
 */
export const telegramConfigSchema = z.object({
  enabled: z.boolean(),
  /** The next update_id to ask for: what was handled is never handled again after a restart. */
  offset: z.number().int().nonnegative().nullable(),
  /** The one private chat (and its person) the bot takes records from. */
  chatId: z.number().int().nullable(),
  userId: z.number().int().nullable(),
  botUsername: z.string().max(100).nullable()
})

export type TelegramConfig = z.infer<typeof telegramConfigSchema>

export const NO_TELEGRAM: TelegramConfig = {
  enabled: true,
  offset: null,
  chatId: null,
  userId: null,
  botUsername: null
}

const CLOUD_NAME_RE = /^vault-phone-[a-z0-9]{8}$/

/**
 * The storage Vault created on the person's Cloudflare (services/phone/cloudflare): what it may update and delete —
 * nothing else on that account is ever touched. Saved step by step, so a setup that stopped half-way continues.
 */
export const phoneCloudSchema = z.object({
  accountId: z.string().regex(CLOUDFLARE_ACCOUNT_RE),
  /** The Worker's name, random and checked as free before Vault took it. */
  scriptName: z.string().regex(CLOUD_NAME_RE),
  databaseName: z.string().regex(CLOUD_NAME_RE),
  /** The D1 database Vault created (or found under its own reserved name after a lost answer). */
  databaseId: z
    .string()
    .regex(/^[0-9a-f-]{32,36}$/)
    .nullable(),
  /** The account's workers.dev subdomain. */
  subdomain: z
    .string()
    .regex(/^[a-z0-9-]{1,63}$/)
    .nullable(),
  /** The Worker was uploaded at least once (from then on deleting it is Vault's to do). */
  uploaded: z.boolean(),
  /** The bundle version (out/phone/bundle.json) deployed last; null — not finished yet. */
  version: z.string().max(64).nullable(),
  /**
   * The Vault that deployed `version` («0.1.0-beta.96»): the automatic update never puts an older Vault's Worker and
   * phone app over a newer one's. Absent — deployed by a Vault before this field (always older).
   */
  appVersion: z.string().max(64).nullable().optional()
})

export type PhoneCloudConfig = z.infer<typeof phoneCloudSchema>

/**
 * «Телефон»: publishing to the person's Worker (the owner key, the read token, the data key and the Cloudflare token
 * live in `secrets`). Outside `settings` on purpose: only PhoneService writes it.
 */
export const phoneConfigSchema = z.object({
  enabled: z.boolean(),
  /** The Worker's origin. */
  url: z.string().max(300).nullable(),
  sections: z.array(z.enum(PHONE_SECTIONS)).max(PHONE_SECTIONS.length),
  /** This installation (dev and the installed app have their own config, so their own id). */
  installId: z.string().regex(INSTALL_ID_RE).nullable(),
  /** The read token's hash was registered with the Worker since the keys last changed. */
  readerSent: z.boolean(),
  /** «Від’єднати» could not reach the Worker: the next publish wipes it first. */
  wipePending: z.boolean(),
  /** SHA-256 of the last published sections: an unchanged base is not published again. */
  lastHash: z.string().max(100).nullable(),
  lastPublishedAt: z.number().nullable(),
  lastSize: z.number().nullable(),
  cloud: phoneCloudSchema.nullable()
})

export type PhoneConfig = z.infer<typeof phoneConfigSchema>

export const NO_PHONE: PhoneConfig = {
  enabled: false,
  url: null,
  sections: [...PHONE_SECTIONS],
  installId: null,
  readerSent: false,
  wipePending: false,
  lastHash: null,
  lastPublishedAt: null,
  lastSize: null,
  cloud: null
}

const NO_BACKUP_FOLDER: BackupFolderState = {
  path: null,
  machineId: null,
  lastOkAt: null,
  lastStamp: null,
  lastError: null
}

export interface ConfigShape {
  settings: Settings
  window: WindowState
  lastBackupAt: number | null
  backupFolder: BackupFolderState
  /** Encrypted secrets (github token…) and generated keys (capture token). */
  secrets: Record<string, string>
  lastWeeklyReview: string | null
  /** Day (dayKey) the evening job-boards reminder was last shown: once a day, restarts included. */
  lastJobNudge: string | null
  /** Day (dayKey) the morning «Сьогодні дедлайн» reminder about all-day card deadlines was last shown. */
  lastCardNudge: string | null
  /** Day (dayKey) the morning finance reminder (debt payments, plan contributions) was last checked. */
  lastFinanceNudge: string | null
  /** A backup from another computer was restored: its secrets cannot be opened here; shown once, then cleared. */
  restoreSecretsNotice: boolean
  /** Seed sets already created once (checklist templates, platforms…): deleted seeds never come back. */
  seeded: string[]
  /** «Штучний інтелект»: provider, model, daily limit (keys live in `secrets`). */
  ai: AiSettings
  /** Today's AI requests and tokens, so the daily limit survives a restart. */
  aiUsage: AiUsage
  /** AI requests, tokens and approximate cost of this month and the previous one («Приблизна вартість»). */
  aiMonths: AiMonthUsage[]
  /** Browser extensions paired by «Дозволити» (origins only, never the key). */
  captureClients: StoredCaptureClient[]
  /** Last minute Vault was alive with a timer running: a longer gap on the next start asks «Залишити / Відкинути». */
  timerAliveAt: number | null
  telegram: TelegramConfig
  phone: PhoneConfig
  /** «Що нового» and the extension's own report: config-sections.ts. */
  whatsNew: WhatsNewConfig
  extensionSeen: ExtensionSeen | null
}

export interface StoredCaptureClient {
  origin: string
  approvedAt: number
}

export const isStoredClient = (x: unknown): x is StoredCaptureClient =>
  !!x &&
  typeof (x as StoredCaptureClient).origin === 'string' &&
  typeof (x as StoredCaptureClient).approvedAt === 'number'

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  theme: 'system',
  launchAtLogin: false,
  startHidden: true,
  closeToTray: true,
  quickAddShortcut: DEFAULT_QUICK_ADD_SHORTCUT,
  autoBackup: true,
  backupKeep: 14,
  backupFolderKeep: 10,
  autoUpdate: true,
  jobReminderTime: '19:00',
  financeReminderTime: '10:00',
  weeklyReviewDay: 0,
  weeklyReviewTime: '18:00',
  captureEnabled: true,
  fetchLinkMeta: true,
  autoRates: true,
  capturePort: 47219,
  hiddenNavHubs: [],
  hiddenNavItems: [],
  englishNewPerDay: ENGLISH_NEW_PER_DAY.default,
  englishReviewsPerDay: ENGLISH_REVIEWS_PER_DAY.default,
  englishAccent: 'en-US',
  englishAutoplay: false,
  timerIdleMinutes: DEFAULT_IDLE_MINUTES
}

export const DEFAULTS: ConfigShape = {
  settings: DEFAULT_SETTINGS,
  window: { width: 1360, height: 860, maximized: false },
  lastBackupAt: null,
  backupFolder: NO_BACKUP_FOLDER,
  secrets: {},
  lastWeeklyReview: null,
  lastJobNudge: null,
  lastCardNudge: null,
  lastFinanceNudge: null,
  restoreSecretsNotice: false,
  seeded: [],
  ai: DEFAULT_AI_SETTINGS,
  aiUsage: { day: '', requests: 0, inputTokens: 0, outputTokens: 0 },
  aiMonths: [],
  captureClients: [],
  timerAliveAt: null,
  telegram: NO_TELEGRAM,
  phone: NO_PHONE,
  whatsNew: NO_WHATS_NEW,
  extensionSeen: null
}

/**
 * A section key by key: one bad value (hand edit, an older version, a narrowed schema) resets only itself,
 * not the hotkey, autostart and backups along with it. A key the file doesn't have yet (a section added by
 * a newer version) takes its default.
 */
export function readSection<S extends z.ZodObject>(
  name: string,
  schema: S,
  defaults: z.infer<S>,
  raw: unknown
): z.infer<S> {
  const stored = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const section: Record<string, unknown> = {}
  for (const [key, field] of Object.entries(schema.shape)) {
    const value = stored[key]
    const parsed = value === undefined ? undefined : (field as z.ZodType).safeParse(value)
    if (parsed && !parsed.success)
      log.warn(`[config] invalid ${name} «${key}» reset to the default`)
    section[key] = parsed?.success ? parsed.data : defaults[key as keyof z.infer<S>]
  }
  return schema.parse(section)
}

/** Paths of older versions → today's: «Проблеми» were `/fixes` up to beta.110. */
const MOVED_PATHS: Readonly<Record<string, string>> = { '/fixes': '/problems' }

/** Settings an older version wrote, in today's terms: a section hidden in «Меню» under its old path stays hidden. */
function movedPaths(raw: unknown): unknown {
  const items = (raw as { hiddenNavItems?: unknown } | null)?.hiddenNavItems
  if (!Array.isArray(items)) return raw
  const now = items.map((p: unknown) =>
    typeof p === 'string' && Object.hasOwn(MOVED_PATHS, p) ? MOVED_PATHS[p] : p
  )
  return { ...(raw as object), hiddenNavItems: [...new Set(now)] }
}

export const readSettings = (raw: unknown): Settings =>
  readSection('setting', settingsSchema, DEFAULT_SETTINGS, movedPaths(raw))

export const readBackupFolder = (raw: unknown): BackupFolderState =>
  readSection('backup folder', backupFolderSchema, NO_BACKUP_FOLDER, raw)

export const readTelegram = (raw: unknown): TelegramConfig =>
  readSection('telegram', telegramConfigSchema, NO_TELEGRAM, raw)

export const readPhone = (raw: unknown): PhoneConfig =>
  readSection('phone', phoneConfigSchema, NO_PHONE, raw)
