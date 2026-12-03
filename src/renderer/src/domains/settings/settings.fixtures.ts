import type { AiStatus } from '@shared/domain/ai'
import type { AppInfo, BackupEntry, Settings, StorageUsage } from '@shared/domain/system'
import { DAY, T0 } from '@/lib/storybook/seed-queries'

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
  settings: { enabled: true, preset: 'gemini', baseUrl: '', model: '', dailyLimit: 100 },
  baseUrl: 'https://generativelanguage.googleapis.com',
  model: 'gemini-2.5-flash',
  local: false,
  keyHint: '••••1a2b',
  missing: null,
  ready: true,
  consented: true,
  usage: { requests: 12, inputTokens: 8400, outputTokens: 2100, limit: 100 }
}

export const AI_STATUS_OFF: AiStatus = {
  ...AI_STATUS,
  settings: { ...AI_STATUS.settings, enabled: false },
  keyHint: null,
  missing: 'Додайте ключ',
  ready: false
}
