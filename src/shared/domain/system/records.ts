/** Tags, links, pins, search, trash, files, backups and storage. */

import { z } from 'zod'
import type { EntityType } from '../../entity-types'
import { entityTypeSchema, idSchema, type EntitySummary } from '../common'

/* ───────────── Tags / links / pins ───────────── */

export const tagInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable()
    .default(null)
})

export type TagInput = z.input<typeof tagInputSchema>

export interface LinkedEntity extends EntitySummary {
  linkId: string
  direction: 'out' | 'in'
}

export const linkInputSchema = z.object({
  fromType: entityTypeSchema,
  fromId: idSchema,
  toType: entityTypeSchema,
  toId: idSchema
})

export type LinkInput = z.infer<typeof linkInputSchema>

export const PIN_KINDS = ['pin', 'favorite'] as const

export type PinKind = (typeof PIN_KINDS)[number]

export interface PinnedEntity extends EntitySummary {
  kind: PinKind
  position: number
}

/* ───────────── Search ───────────── */

export const searchQuerySchema = z.object({
  text: z.string().max(300),
  types: z.array(entityTypeSchema).optional(),
  limit: z.number().int().min(1).max(200).optional()
})

export type SearchQuery = z.infer<typeof searchQuerySchema>

/** `search.recent`: a bare number (palette, links) or `{ limit, types }` — the type filter runs in SQL. */
export const recentQuerySchema = z
  .union([
    z.number().int().min(1).max(50),
    z.object({
      limit: z.number().int().min(1).max(50).optional(),
      types: z.array(entityTypeSchema).max(50).optional()
    })
  ])
  .optional()

export type RecentQuery = z.infer<typeof recentQuerySchema>

export interface SearchHit extends EntitySummary {
  /** Snippet with matches wrapped in \u0001…\u0002 markers. */
  snippet: string
  rank: number
}

/* ───────────── Trash ───────────── */

export interface TrashItem extends EntitySummary {
  deletedAt: number
  /** Timestamp when it will be purged automatically. */
  purgeAt: number
  /** A client / project: its own accesses (passwords, keys) that go with it for good. Absent — none. */
  credentialCount?: number
}

/* ───────────── Files ───────────── */

export interface Attachment {
  id: string
  entityType: EntityType
  entityId: string
  /** Path relative to the files folder; served via vault-file:// protocol. */
  path: string
  originalName: string
  mime: string
  size: number
  createdAt: number
}

/* ───────────── Backup / export ───────────── */

export interface BackupEntry {
  fileName: string
  path: string
  size: number
  createdAt: number
}

/** «Бекап → Папка для копій»: a second copy of every daily backup on another disk or in a synced cloud folder. */
export interface BackupFolderInfo {
  /** null — backups live only in Vault's own folder (the default). */
  path: string | null
  /** The newest copy that reached the folder and passed the check. */
  lastOkAt: number | null
  /** The last attempt failed (folder unplugged, cloud client not running…): when and why, for the person. */
  lastError: { at: number; message: string } | null
  /** false in «Тестовий режим»: test data is never copied to an outside folder. */
  enabled: boolean
}

export const EXPORT_FORMATS = ['json', 'markdown'] as const

export type ExportFormat = (typeof EXPORT_FORMATS)[number]

/* ───────────── Storage (Налаштування → Сховище) ───────────── */

/** Folders «Сховище» opens. The log folder has its own button: settings.openLogs. */
export const STORAGE_FOLDERS = ['data', 'files', 'backups', 'app'] as const

export type StorageFolder = (typeof STORAGE_FOLDERS)[number]

export const storageFolderSchema = z.object({ folder: z.enum(STORAGE_FOLDERS) })

/** Disk use by category. No byte is counted twice: `total` is the sum of the rows shown. */
export interface StorageUsage {
  computedAt: number
  /** vault.db + -wal + -shm */
  database: { bytes: number }
  files: { bytes: number; count: number }
  /** `prunable` — what «Видалити старі» removes (never pre-update copies or unknown files). */
  backups: { bytes: number; count: number; prunable: { count: number; bytes: number } }
  /** `removableBytes` — rotated logs only; the current log is counted in `other`. */
  logs: { bytes: number; removableBytes: number }
  /** Only the folders «Очистити кеш» empties. */
  cache: { bytes: number }
  other: { bytes: number }
  /** The installed program; null when not packaged (dev, tests). */
  app: { bytes: number; installDir: string } | null
  total: number
  diskFree: number | null
}

export interface StorageFreed {
  freedBytes: number
  removed: number
}
