/** Settings → Телефон: which step the card shows, how the publishing state reads, the QR modules. */
import qrcode from 'qrcode-generator'
import type { PhoneStatus } from '@shared/domain/phone/status'
import type { StateBadge } from './telegram'

export type PhoneStage = 'unavailable' | 'setup' | 'connected'

export function phoneStage(status: PhoneStatus): PhoneStage {
  if (!status.available) return 'unavailable'
  return status.configured ? 'connected' : 'setup'
}

/** The setup code: «VAULT-SETUP-1.» and base64url — a generous ceiling for the field. */
export const SETUP_CODE_MAX = 2000

export const SETUP_COMMAND = 'npm run phone:setup'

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
