import { Play, Square } from 'lucide-react'
import type { TimerTarget } from '@shared/domain/time'
import { useApi, useApiMutation } from '@/api/query'
import type { MenuItemSpec } from '@/components/common/record-menu/model'
import { useStopTimer } from './use-stop-timer'

/**
 * «Почати таймер» / «Зупинити таймер» of a record menu (right click and «⋯»): the same as the record's ▶ / ■ —
 * starting here stops whatever runs elsewhere. `false` — not offered (still loading, or `offered` is false:
 * a checklist template).
 */
export function useTimerMenuItem(target: TimerTarget, offered = true): MenuItemSpec | false {
  const { data: running } = useApi('timer', 'running')
  const start = useApiMutation('timer', 'start', { successMessage: 'Таймер запущено' })
  const stop = useStopTimer()
  if (!offered || running === undefined) return false
  const mine = running?.entityType === target.type && running.entityId === target.id
  return mine
    ? { label: 'Зупинити таймер', icon: Square, run: () => stop.mutate(undefined) }
    : { label: 'Почати таймер', icon: Play, run: () => start.mutate(target) }
}
