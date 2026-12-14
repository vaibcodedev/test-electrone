/** Settings (config.json, outside the database). */

import { z } from 'zod'
import { patchOf } from '../common'
import { ENGLISH_ACCENTS, ENGLISH_NEW_PER_DAY, ENGLISH_REVIEWS_PER_DAY } from '../english'
import { IDLE_CHOICES } from '../time'

/* ───────────── Settings ───────────── */

export const THEMES = ['light', 'dark', 'system'] as const

export type Theme = (typeof THEMES)[number]

/** Global «Швидке додавання» shortcut of a fresh install (main defaults, renderer «Скинути»). */
export const DEFAULT_QUICK_ADD_SHORTCUT = 'CommandOrControl+Shift+Space'

/** Sidebar groups (renderer HUBS ids). Shared so main can refuse hiding all of them. */
export const NAV_HUB_IDS = [
  'work',
  'freelance',
  'jobs',
  'finance',
  'dev',
  'knowledge',
  'inspiration'
] as const

export type NavHubId = (typeof NAV_HUB_IDS)[number]

/** True when the list hides every sidebar group: main refuses such a patch, one group always stays. */
export function hidesEveryHub(hidden: readonly string[]): boolean {
  return NAV_HUB_IDS.every((id) => hidden.includes(id))
}

/** «Як до вас звертатися»: a name for the greeting, not free text. */
export const USER_NAME_MAX = 40

/** Shown under the field when it refused a character. */
export const USER_NAME_RULE = 'Лише літери й цифри, між ними — один знак'

/**
 * A name as it may be typed, permissive on purpose (names of any script, «Анна-Марія», «Мар’яна», «J. R.»):
 * letters, digits and single separators between them; it starts with a letter or a digit, and the only two
 * separators in a row are «. » of initials. A separator at the very end stays: the next letter may follow.
 */
export function tidyName(text: string): string {
  return text
    .replace(/[^\p{L}\p{M}\p{N} .'’ʼ-]/gu, '')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[ .'’ʼ-]{2,}/g, (run) => (run.startsWith('. ') ? '. ' : run[0]))
}

/** The name as it is saved: without a separator left hanging at the end (a final dot stays: «Коля П.»). */
export const finishName = (text: string): string => tidyName(text).replace(/[ '’ʼ-]+$/, '')

export const settingsSchema = z.object({
  // Wider than USER_NAME_MAX on purpose: a name stored before the limit was lowered must not be reset on read.
  userName: z.string().max(100),
  theme: z.enum(THEMES),
  launchAtLogin: z.boolean(),
  startHidden: z.boolean(),
  closeToTray: z.boolean(),
  quickAddShortcut: z.string().max(100),
  autoBackup: z.boolean(),
  backupKeep: z.number().int().min(1).max(100),
  /** Copies of this computer kept in «Папка для копій» (the folder itself is chosen in main, never patched). */
  backupFolderKeep: z.number().int().min(1).max(50),
  autoUpdate: z.boolean(),
  /** "19:00" — evening reminder about unmarked job boards; "" = off. */
  jobReminderTime: z.string().regex(/^(\d{2}:\d{2})?$/),
  /** "10:00" — morning reminder about today's debt payments and plan contributions not put aside; "" = off. */
  financeReminderTime: z.string().regex(/^(\d{2}:\d{2})?$/),
  /** Weekly review notification: weekday (0 = Sunday) and time; empty time = off. */
  weeklyReviewDay: z.number().int().min(0).max(6),
  weeklyReviewTime: z.string().regex(/^(\d{2}:\d{2})?$/),
  /** Local bridge for the Chrome extension. */
  captureEnabled: z.boolean(),
  /**
   * «Підтягувати дані сайтів»: a new or changed bookmark's site is asked for its title, description, favicon and
   * picture (the same request as opening the page). Off — no request at all.
   */
  fetchLinkMeta: z.boolean(),
  /**
   * «Підтягувати курси автоматично»: the latest exchange rates are asked of a bank (monobank, NBU as the fallback)
   * every few hours. Off — no request, and no bank rate is offered in plans or forms.
   */
  autoRates: z.boolean(),
  capturePort: z.number().int().min(1024).max(65535),
  /**
   * Sidebar groups switched off in «Налаштування → Меню». Only hidden ones are stored, so a new group starts
   * visible. Plain strings, not an enum: a group removed later must not reset the whole list on read.
   */
  hiddenNavHubs: z.array(z.string().max(40)).max(50),
  /** Nav item paths switched off («/jobs/stats», «/review»). Unknown paths are ignored. */
  hiddenNavItems: z.array(z.string().max(200)).max(200),
  /** «Англійська → Налаштування тренування»: the daily goal, the voice and autoplay of pronunciation. */
  englishNewPerDay: z.number().int().min(ENGLISH_NEW_PER_DAY.min).max(ENGLISH_NEW_PER_DAY.max),
  englishReviewsPerDay: z
    .number()
    .int()
    .min(ENGLISH_REVIEWS_PER_DAY.min)
    .max(ENGLISH_REVIEWS_PER_DAY.max),
  englishAccent: z.enum(ENGLISH_ACCENTS),
  englishAutoplay: z.boolean(),
  /** «Налаштування → Таймер»: minutes away before «Вас не було N хв»; 0 — never asked. */
  timerIdleMinutes: z.literal(IDLE_CHOICES)
})

export type Settings = z.infer<typeof settingsSchema>

export const settingsPatchSchema = patchOf(settingsSchema).extend({
  userName: z
    .string()
    .max(USER_NAME_MAX)
    .refine((name) => name === finishName(name), USER_NAME_RULE)
    .optional()
})

export type SettingsPatch = z.infer<typeof settingsPatchSchema>

export interface AppInfo {
  version: string
  dataDir: string
  filesDir: string
  backupsDir: string
  platform: string
  lastBackupAt: number | null
  dbSizeBytes: number
  logFile: string
}
