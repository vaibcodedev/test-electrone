/** Settings → Телефон: which step the card shows, how the publishing state reads, the QR modules. */
import qrcode from 'qrcode-generator'
import type { PhoneCloudStep } from '@shared/domain/phone/cloud'
import type { PhoneInboxStatus, PhoneStatus } from '@shared/domain/phone/status'
import { fmtDateTime } from '@/lib/format/format'
import type { StateBadge } from './telegram'

export type PhoneStage = 'unavailable' | 'setup' | 'connected'

export function phoneStage(status: PhoneStatus): PhoneStage {
  if (!status.available) return 'unavailable'
  return status.configured ? 'connected' : 'setup'
}

/** A Cloudflare API token (CLOUDFLARE_TOKEN_RE allows up to 300). */
export const TOKEN_MAX = 300

/** What the button says while Vault works in Cloudflare. */
export const CLOUD_STEP_LABEL: Record<PhoneCloudStep, string> = {
  account: 'Перевіряю токен…',
  database: 'Створюю базу…',
  schema: 'Готую базу…',
  address: 'Вмикаю адресу…',
  files: 'Завантажую застосунок…',
  worker: 'Публікую Worker…',
  connect: 'Підключаю…',
  remove: 'Видаляю…'
}

/** The badge next to «Публікувати для телефона». */
export function phoneBadge(status: PhoneStatus): StateBadge {
  if (status.conflict) return { label: 'інша копія', variant: 'warn' }
  if (!status.enabled) return { label: 'вимкнено', variant: 'soft' }
  switch (status.state) {
    case 'publishing':
      return { label: 'публікую', variant: 'soft' }
    case 'error':
      return { label: 'помилка', variant: 'destructive' }
    default:
      return status.lastPublishedAt
        ? { label: 'актуально', variant: 'success' }
        : { label: 'ще не опубліковано', variant: 'warn' }
  }
}

/** «12 КБ» — the size of the encrypted copy. */
export function sizeText(chars: number): string {
  if (chars < 1024) return `${chars} Б`
  if (chars < 1024 * 1024) return `${Math.round(chars / 1024)} КБ`
  return `${(chars / 1024 / 1024).toFixed(1)} МБ`
}

/** The QR code of a text as one SVG path (dark modules), with the module count for the viewBox. */
export function qrPath(text: string): { size: number; d: string } {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const size = qr.getModuleCount()
  let d = ''
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return { size, d }
}

/** What came from the phone, for the card; null — nothing to say yet (the storage was not asked). */
export function inboxLine(inbox: PhoneInboxStatus): string | null {
  if (inbox.supported === false)
    return 'Сховище ще не приймає записів з телефона — оновіть його («Оновити сховище»)'
  if (!inbox.applied && !inbox.rejected)
    return inbox.supported ? 'З телефона ще нічого не додавали' : null
  const parts = [`З телефона додано: ${inbox.applied}`]
  if (inbox.rejected) parts.push(`відхилено: ${inbox.rejected}`)
  if (inbox.lastAt) parts.push(`востаннє ${fmtDateTime(inbox.lastAt)}`)
  return parts.join(' · ')
}
