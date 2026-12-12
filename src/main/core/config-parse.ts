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
 * Keys of one level this version does not know — written by a newer Vault («Попередні версії» brings an older one
 * back): kept as they are and written back, so returning to the newer version finds them.
 */
function unknownKeys(raw: Record<string, unknown>, known: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(raw).filter(([k]) => !Object.hasOwn(known, k) && k !== '__proto__')
  )
}

/**
 * What a newer Vault wrote that this one does not know, at every level: `extra` — keys unknown here (top-level sections,
 * fields inside a known section like `phone`, `phone.cloud`, `ai`, `whatsNew`), `nested` — the same for each known
 * object inside. A known field with a bad value is not kept: its reset to the default stands (readSection).
 */
export interface Leftovers {
  extra: Record<string, unknown>
  nested: Record<string, Leftovers>
}

const isPlain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

/** The leftovers of `raw` (the file) against `parsed` (what this version read from it); null — nothing to keep. */
export function leftovers(raw: unknown, parsed: unknown): Leftovers | null {
  if (!isPlain(raw) || !isPlain(parsed)) return null
  const extra = unknownKeys(raw, parsed)
  const nested: Record<string, Leftovers> = {}
  for (const key of Object.keys(parsed)) {
    const inner = leftovers(raw[key], parsed[key])
    if (inner) nested[key] = inner
  }
  return Object.keys(extra).length || Object.keys(nested).length ? { extra, nested } : null
}

/**
 * `value` as written to the file: the leftovers under it, this version's own fields on top (never the stale copy).
 * A section that is gone now (`phone.cloud` → null after «Від’єднати») takes its leftovers with it, for good.
 */
export function withLeftovers(value: unknown, left: Leftovers | null): unknown {
  if (!left || !isPlain(value)) return value
  const out: Record<string, unknown> = { ...left.extra, ...value }
  for (const [key, inner] of Object.entries(left.nested)) {
    if (isPlain(value[key])) out[key] = withLeftovers(value[key], inner)
    else delete left.nested[key]
  }
  return out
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
