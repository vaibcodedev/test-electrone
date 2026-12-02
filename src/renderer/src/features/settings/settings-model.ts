import { FileJson, FileText } from 'lucide-react'
import type { ExportFormat } from '@shared/domain/system'

/** Time the evening reminder starts with when it is switched on. */
export const DEFAULT_REMINDER = '20:00'
export const DEFAULT_FINANCE_REMINDER = '10:00'

export const EXPORTS: {
  format: ExportFormat
  title: string
  hint: string
  icon: typeof FileText
  done: string
}[] = [
  {
    format: 'markdown',
    title: 'Markdown',
    hint: 'Zip: папка на розділ, файл на запис, картинки поруч',
    icon: FileText,
    done: 'Експортовано в Markdown'
  },
  {
    format: 'json',
    title: 'JSON',
    hint: 'Один файл з усіма таблицями',
    icon: FileJson,
    done: 'Експортовано в JSON'
  }
]
