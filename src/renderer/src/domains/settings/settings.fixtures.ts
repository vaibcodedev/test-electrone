import type { AiStatus } from '@shared/domain/ai'
import type { TelegramStatus } from '@shared/domain/telegram'
import { PHONE_SECTIONS } from '@shared/domain/phone/snapshot'
import type { PhoneStatus } from '@shared/domain/phone/status'
import type { AppInfo, BackupEntry, Settings, StorageUsage } from '@shared/domain/system'
import { DAY, T0 } from '@/lib/storybook/sample-data'

export const SETTINGS: Settings = {
  userName: '',
  theme: 'system',
  launchAtLogin: false,
  startHidden: true,
  closeToTray: true,
  quickAddShortcut: 'CommandOrControl+Shift+Space',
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
  capturePort: 47219,
  hiddenNavHubs: [],
  hiddenNavItems: [],
  englishNewPerDay: 10,
  englishReviewsPerDay: 50,
  englishAccent: 'en-US',
  englishAutoplay: false,
  timerIdleMinutes: 10
}

export const INFO: AppInfo = {
  version: '0.1.0-beta.73',
  dataDir: 'C:\\Users\\Користувач\\AppData\\Roaming\\Vault',
  filesDir: 'C:\\Users\\Користувач\\AppData\\Roaming\\Vault\\files',
  backupsDir: 'C:\\Users\\Користувач\\AppData\\Roaming\\Vault\\backups',
  platform: 'win32',
  lastBackupAt: T0 - DAY,
  dbSizeBytes: 18_400_000,
  logFile: 'C:\\Users\\Користувач\\AppData\\Roaming\\Vault\\logs\\main.log'
}

export const BACKUPS: BackupEntry[] = [
  {
    fileName: 'vault-2026-11-24.db',
    path: 'backups/vault-2026-11-24.db',
    size: 18_200_000,
    createdAt: T0 - DAY
  },
  {
    fileName: 'vault-2026-11-23.db',
    path: 'backups/vault-2026-11-23.db',
    size: 18_100_000,
    createdAt: T0 - 2 * DAY
  }
]

export const USAGE: StorageUsage = {
  computedAt: T0,
  database: { bytes: 18_400_000 },
  files: { bytes: 240_000_000, count: 312 },
  backups: { bytes: 92_000_000, count: 5, prunable: { count: 2, bytes: 36_000_000 } },
  logs: { bytes: 800_000, removableBytes: 500_000 },
  cache: { bytes: 54_000_000 },
  other: { bytes: 6_000_000 },
  app: { bytes: 310_000_000, installDir: 'C:\\Users\\Користувач\\AppData\\Local\\Programs\\Vault' },
  total: 720_000_000,
  diskFree: 120_000_000_000
}

export const AI_STATUS: AiStatus = {
  settings: {
    enabled: true,
    preset: 'gemini',
    baseUrl: '',
    model: '',
    dailyLimit: 100,
    price: null,
    smartSearch: true
  },
  baseUrl: 'https://generativelanguage.googleapis.com',
  model: 'gemini-2.5-flash',
  local: false,
  keyHint: '••••1a2b',
  missing: null,
  ready: true,
  consented: true,
  usage: { requests: 12, inputTokens: 8400, outputTokens: 2100, limit: 100 },
  month: {
    month: '2026-12',
    requests: 85,
    inputTokens: 12_400,
    outputTokens: 3100,
    estimated: 0,
    cost: 0,
    priced: 85,
    unpriced: 0
  },
  previousMonth: null,
  price: {
    input: 0,
    output: 0,
    custom: null,
    typical: {
      input: 0,
      output: 0,
      note: 'безкоштовний рівень — $0; якщо ввімкнули оплату в сервісі, вкажіть ціну моделі'
    },
    free: false
  }
}

/** Claude Haiku 5.5 at the typical price: a sum this month, a few requests estimated, last month under it. */
export const AI_STATUS_PAID: AiStatus = {
  ...AI_STATUS,
  settings: { ...AI_STATUS.settings, preset: 'anthropic' },
  baseUrl: 'https://api.anthropic.com',
  model: 'claude-haiku-5-5',
  month: {
    month: '2026-12',
    requests: 85,
    inputTokens: 412_400,
    outputTokens: 93_100,
    estimated: 3,
    cost: 0.0878,
    priced: 85,
    unpriced: 0
  },
  previousMonth: {
    month: '2026-11',
    requests: 240,
    inputTokens: 1_320_000,
    outputTokens: 301_000,
    estimated: 0,
    cost: 0.2825,
    priced: 230,
    unpriced: 10
  },
  price: {
    input: 0.1,
    output: 0.5,
    custom: null,
    typical: {
      input: 0.1,
      output: 0.5,
      note: 'ціна Claude Haiku 5.5 за сторінкою Anthropic на 03.11.2026'
    },
    free: false
  }
}

export const AI_STATUS_OFF: AiStatus = {
  ...AI_STATUS,
  settings: { ...AI_STATUS.settings, enabled: false },
  keyHint: null,
  missing: 'Додайте ключ',
  ready: false
}

/** Settings → Telegram: no token yet. */
export const TELEGRAM_NONE: TelegramStatus = {
  available: true,
  unavailable: null,
  hasToken: false,
  botUsername: null,
  enabled: true,
  paired: false,
  pairing: null,
  state: 'off',
  error: null,
  added: 0,
  lastAddedAt: null
}

/** The token is saved, the chat is not paired yet (no code asked). */
export const TELEGRAM_UNPAIRED: TelegramStatus = {
  ...TELEGRAM_NONE,
  hasToken: true,
  botUsername: 'my_vault_bot',
  state: 'running'
}

/** A code waiting for «/start КОД» (fixed time: in a story it shows as expired — the code view is TelegramPairingCode). */
export const TELEGRAM_PAIRING: TelegramStatus = {
  ...TELEGRAM_UNPAIRED,
  pairing: { code: '482913', expiresAt: T0 + 9 * 60_000 }
}

export const TELEGRAM_CONNECTED: TelegramStatus = {
  ...TELEGRAM_UNPAIRED,
  paired: true,
  added: 7,
  lastAddedAt: T0 - DAY / 24
}

export const TELEGRAM_ERROR: TelegramStatus = {
  ...TELEGRAM_CONNECTED,
  state: 'error',
  error:
    'Цього бота вже опитує інша програма чи інша копія Vault, або для нього ввімкнено вебхук. Залиште бота лише тут — Vault повторить спробу сам.'
}

export const TELEGRAM_SANDBOX: TelegramStatus = {
  ...TELEGRAM_NONE,
  available: false,
  unavailable: 'У «Тестовому режимі» бот не працює — вийдіть із нього, щоб підключити Telegram.'
}

/** «Телефон»: not set up yet — the steps and the Cloudflare token field. */
export const PHONE_NONE: PhoneStatus = {
  available: true,
  unavailable: null,
  configured: false,
  url: null,
  enabled: false,
  sections: [...PHONE_SECTIONS],
  state: 'off',
  error: null,
  conflict: false,
  lastPublishedAt: null,
  lastSize: null,
  pending: false,
  wipePending: false,
  cloud: {
    state: 'none',
    token: false,
    updateAvailable: false,
    step: null,
    bundled: true,
    auto: { state: 'idle', reason: null }
  },
  inbox: { supported: null, applied: 0, rejected: 0, lastAt: null }
}

/** Set up half-way (offline, a limit): «Продовжити» with the saved token. */
export const PHONE_PARTIAL: PhoneStatus = {
  ...PHONE_NONE,
  error: null,
  cloud: { ...PHONE_NONE.cloud, state: 'partial', token: true }
}

export const PHONE_CONNECTED: PhoneStatus = {
  ...PHONE_NONE,
  configured: true,
  url: 'https://vault-phone-k3x9a2q7.vault-m4p8.workers.dev',
  cloud: { ...PHONE_NONE.cloud, state: 'ready', token: true },
  enabled: true,
  sections: PHONE_SECTIONS.filter((s) => s !== 'english' && s !== 'questions'),
  state: 'idle',
  lastPublishedAt: T0 - 3 * 60_000,
  lastSize: 48_200,
  inbox: { supported: true, applied: 12, rejected: 1, lastAt: T0 - 40 * 60_000 }
}

/** This Vault ships a newer phone app: «Оновити сховище». */
export const PHONE_UPDATE: PhoneStatus = {
  ...PHONE_CONNECTED,
  cloud: { ...PHONE_CONNECTED.cloud, updateAvailable: true }
}

/** Set up by hand before Vault could do it itself (npm run phone:setup of the earlier betas). */
export const PHONE_MANUAL: PhoneStatus = {
  ...PHONE_CONNECTED,
  url: 'https://vault-phone.my-name.workers.dev',
  cloud: PHONE_NONE.cloud
}

export const PHONE_OFFLINE: PhoneStatus = {
  ...PHONE_CONNECTED,
  state: 'error',
  error: 'Немає зв’язку зі сховищем — Vault спробує ще раз за кілька хвилин.',
  pending: true
}

export const PHONE_CONFLICT: PhoneStatus = {
  ...PHONE_CONNECTED,
  state: 'error',
  conflict: true,
  lastPublishedAt: null,
  lastSize: null,
  error:
    'За цією адресою вже публікує інша копія Vault (наприклад, встановлена або dev). «Перейняти» зробить публікувальником цю.'
}

/** «Від’єднати» offline: the old copy is still in the cloud, Vault wipes it when it can. */
export const PHONE_WIPE_PENDING: PhoneStatus = {
  ...PHONE_CONNECTED,
  enabled: false,
  state: 'off',
  lastPublishedAt: null,
  lastSize: null,
  wipePending: true
}

export const PHONE_SANDBOX: PhoneStatus = {
  ...PHONE_NONE,
  available: false,
  unavailable:
    'У «Тестовому режимі» телефон не підключається — вийдіть із нього, щоб публікувати дані.'
}
