import { toast } from 'sonner'
import { isTimerType, type TimerTarget } from '@shared/domain/time'
import { api } from '@/api/client'
import { reportError } from '@/api/errors'
import { invalidateAll } from '@/api/query'
import { openRecord } from '@/hooks/record/use-open-record'

/** Said when Ctrl+Shift+T finds nothing to time: where the timer can run. */
export const NOTHING_TO_TIME =
  'Відкрийте картку, проєкт, прогін чек-листа або локальний проєкт — і натисніть Ctrl+Shift+T ще раз'

/** The newest open record the timer can run on (useRecordMode / a local project's sheet publish them). */
export function openTimerTarget(): TimerTarget | null {
  const r = openRecord((x) => isTimerType(x.type))
  return r && isTimerType(r.type) ? { type: r.type, id: r.id } : null
}

/**
 * Ctrl+Shift+T: a running timer stops (wherever it runs); otherwise the timer starts on the open record. Main
 * refuses what can't be timed (a checklist template) — its words go to the toast, like any action's error.
 */
export async function toggleTimer(): Promise<void> {
  try {
    if (await api.timer.running()) {
      const rec = await api.timer.stop()
      if (rec) toast.success('Таймер зупинено, час записано')
      else toast.info('Менше хвилини — запис не збережено')
      return
    }
    const target = openTimerTarget()
    if (!target) {
      toast.info(NOTHING_TO_TIME)
      return
    }
    const run = await api.timer.start(target)
    toast.success(`Таймер запущено: ${run.title}`)
  } catch (e) {
    toast.error((e as Error).message, { duration: 8000 })
    reportError(e, 'timer:hotkey')
  } finally {
    invalidateAll()
  }
}
