import type { CaptureClient } from '@shared/domain/dev'
import { fmtDayFull } from '@/lib/format/format'

export const INSTALL_STEPS = [
  'Увімкніть «Режим розробника» праворуч угорі.',
  'Натисніть «Завантажити розпаковане».',
  'Вставте шлях (Ctrl+V) у поле «Папка» й натисніть «Вибрати папку».'
]

/** «Розширення Vault · …abcdef · з 25 листопада»: which extension got the key, and when. */
export function clientLine(c: CaptureClient): string {
  const id = c.origin.slice(c.origin.indexOf('://') + 3)
  return `${c.vault ? 'Розширення Vault' : 'Інше розширення'} · …${id.slice(-6)} · з ${fmtDayFull(c.approvedAt)}`
}
