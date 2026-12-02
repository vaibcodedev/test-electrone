import { toast } from 'sonner'
import type { PinKind } from '@shared/domain/system'

/**
 * The result of a pin / ★ toggle is the new state: say what happened, a toggle alone is easy to miss.
 * ★ moves the record to the top of its list: the toast says why the row jumped. Also the record menu's.
 */
export function toastPinToggled(on: boolean, kind: PinKind): void {
  if (kind === 'pin') toast.success(on ? 'Закріплено на головній' : 'Відкріплено з головної')
  else if (on)
    toast.success('Додано в обране', { description: 'Тепер запис першим у своєму розділі' })
  else toast.success('Прибрано з обраного')
}
