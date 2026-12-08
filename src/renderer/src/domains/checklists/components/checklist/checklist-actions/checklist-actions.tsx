import type { ReactElement } from 'react'
import { RotateCcw, Rocket } from 'lucide-react'
import type { TimerTarget } from '@shared/domain/time'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { Confirm } from '@/components/common/feedback/confirm'
import { TimerButton } from '@/components/common/record/timer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DisabledHint } from '@/components/common/form/disabled-hint'

/**
 * The checklist's own actions in the record header: what it is, then the timer and «Скинути» for a run or
 * «Запустити прогін» for a template (inactive with a reason while it has no items), and «Скопіювати як JSON».
 */
export function ChecklistActions({
  isRun,
  timer,
  empty,
  onReset,
  onLaunch,
  getJson
}: {
  isRun: boolean
  /** A run's own timer (▶ / ■); a template has none. */
  timer?: TimerTarget
  empty: boolean
  onReset: () => void
  onLaunch: () => void
  getJson: () => unknown
}): ReactElement {
  return (
    <>
      <Badge variant="outline">{isRun ? 'Прогін' : 'Шаблон'}</Badge>
      {timer && <TimerButton target={timer} />}
      {isRun ? (
        <Confirm
          title="Зняти всі позначки?"
          description="Усі пункти знову стануть невиконаними."
          confirmLabel="Скинути"
          onConfirm={onReset}
        >
          <Button variant="soft">
            <RotateCcw /> Скинути
          </Button>
        </Confirm>
      ) : empty ? (
        // A run of an empty template would be «0 з 0»: say what to do first.
        <DisabledHint reason="Спершу додайте пункти: «Редагувати» або E">
          {/* h-8: inside the hint the header's height for its own buttons does not reach it (36px against 32px). */}
          <Button variant="lime" className="h-8" disabled>
            <Rocket /> Запустити прогін
          </Button>
        </DisabledHint>
      ) : (
        <Button variant="lime" onClick={onLaunch}>
          <Rocket /> Запустити прогін
        </Button>
      )}
      <CopyJsonButton what="Чек-лист" getData={getJson} />
    </>
  )
}
