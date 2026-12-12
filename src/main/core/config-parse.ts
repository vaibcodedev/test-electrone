/** config.json as read back: every section on its own, a broken one falls back to its default alone. */
import {
  aiMonthsSchema,
  aiSettingsSchema,
  aiUsageSchema,
  DEFAULT_AI_SETTINGS
} from '@shared/domain/ai'
import { readOwned } from './config-sections'
import {
  DEFAULTS,
  isStoredClient,
  readBackupFolder,
  readPhone,
  readSection,
  readSettings,
  readTelegram,
  type ConfigShape
} from './config-shape'

/**
 * Top-level keys this version does not know — written by a newer Vault («Попередні версії» brings an older one back):
 * kept as they are and written back, so returning to the newer version finds them.
 */
export function unknownKeys(raw: Record<string, unknown>, known: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(raw).filter(([k]) => !Object.hasOwn(known, k) && k !== '__proto__')
  )
}

export function parseConfig(raw: Partial<ConfigShape>): ConfigShape {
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
    restoreSecretsNotice: raw.restoreSecretsNotice === true,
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
    telegram: readTelegram(raw.telegram),
    phone: readPhone(raw.phone),
    ...readOwned(raw)
  }
}
