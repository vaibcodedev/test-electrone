import type { ReactNode } from 'react'
import type { StorageFolder, StorageUsage } from '@shared/domain/system'
import { fmtNumber, plural } from '@/lib/format/format'

export const FILE_FORMS: [string, string, string] = ['файл', 'файли', 'файлів']
export const files = (n: number): string => `${n} ${plural(n, FILE_FORMS)}`

export interface StoragePart {
  key: string
  label: string
  hint: ReactNode
  /** null — not measured here (the program in dev). */
  bytes: number | null
  /** Swatch / segment fill. */
  fill: string
  folder?: { folder: StorageFolder; label: string }
}

/**
 * The parts of the total, in bar order. Colours: chart-1…4 in the order the dataviz validator passed for
 * neighbours (lime · blue · orange · green; the closest pair, orange/green, is told apart by the 2px gaps and
 * the legend), then two neutrals for what the user doesn't manage. «Інше» is the rest of the total, so the
 * parts always add up to it.
 */
export function partsOf(u: StorageUsage): StoragePart[] {
  const app = u.app?.bytes ?? 0
  const known = u.files.bytes + u.database.bytes + u.cache.bytes + u.backups.bytes + app
  return [
    {
      key: 'files',
      label: 'Файли й картинки',
      hint: u.files.count ? files(u.files.count) : 'Поки порожньо',
      bytes: u.files.bytes,
      fill: 'bg-chart-1',
      folder: { folder: 'files', label: 'Відкрити папку з файлами' }
    },
    {
      key: 'database',
      label: 'База даних',
      hint: 'Записи, мітки, пошук',
      bytes: u.database.bytes,
      fill: 'bg-chart-2',
      folder: { folder: 'data', label: 'Відкрити папку з базою' }
    },
    {
      key: 'cache',
      label: 'Кеш',
      hint: 'Тимчасові файли',
      bytes: u.cache.bytes,
      fill: 'bg-chart-3'
    },
    {
      key: 'backups',
      label: 'Бекапи',
      hint: files(u.backups.count),
      bytes: u.backups.bytes,
      fill: 'bg-chart-4',
      folder: { folder: 'backups', label: 'Відкрити папку з бекапами' }
    },
    {
      key: 'app',
      label: 'Програма',
      hint: u.app ? 'Встановлені файли Vault' : 'Видно у встановленій версії',
      bytes: u.app ? app : null,
      fill: 'bg-foreground/40',
      folder: u.app ? { folder: 'app', label: 'Відкрити папку програми' } : undefined
    },
    {
      key: 'other',
      label: 'Інше',
      hint: 'Журнали, налаштування, стан вікон',
      bytes: Math.max(0, u.total - known),
      fill: 'bg-foreground/15'
    }
  ]
}

export const share = (bytes: number, total: number): string =>
  total ? `${fmtNumber(Math.round((bytes / total) * 1000) / 10)}%` : '0%'
