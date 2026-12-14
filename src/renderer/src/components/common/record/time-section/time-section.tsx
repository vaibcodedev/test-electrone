import type { ReactElement, ReactNode } from 'react'
import { Plus } from 'lucide-react'
import type { TimerTarget } from '@shared/domain/time'
import { EditableScope } from '@/components/common/record/editable-scope'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { Section } from '@/components/common/record/section'
import { useApi, useApiMutation } from '@/api/query'
import { useInlineForm } from '@/hooks/form/use-inline-form'
import { fmtHours } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { EntryForm } from './entry-form'
import { RunningBar } from './running-bar'
import { StartBar } from './start-bar'
import { DayGroup } from './day-group'
import { emptyDraft, toRange } from './time-range'
import { useTimeHistory } from './use-time-history'

/**
 * Time of a record (a card, a CRM project): the timer, «Вручну», the history by day and «Усього …». The timer is
 * an action, not an edit: it works while reading; manual records belong to edit mode.
 */
export function TimeSection({
  target,
  showBillable,
  money,
  hint,
  emptyText,
  withStart = true,
  heading = 'section'
}: {
  target: TimerTarget
  /** «Оплачувано» on manual records and «не оплачується» on rows (hourly CRM projects). */
  showBillable: boolean
  /** Money per row (hourly CRM projects). */
  money?: { rate: number; currency: string }
  hint?: ReactNode
  emptyText: string
  /** The start bar with «Над чим працюєте?»; off where the header has a TimerButton (a card). */
  withStart?: boolean
  /** `label` — in a sheet among «Мітки», «Зв’язки», «Файли» (Section `heading`); a record page keeps the display one. */
  heading?: 'section' | 'label'
}): ReactElement {
  const mode = useDetailMode()
  const [adding, setAdding] = useInlineForm('запис часу')
  const { days, recent, running, mine, weeksBack, showEarlier, isPending } = useTimeHistory(target)
  const { data: summary } = useApi('timer', 'summary', target)
  const total = summary?.totalMinutes ?? 0
  const create = useApiMutation('timer', 'create', {
    successMessage: 'Час додано',
    onSuccess: () => setAdding(false)
  })

  return (
    <Section
      title="Облік часу"
      heading={heading}
      hint={
        (hint || total > 0) && (
          <>
            {hint}
            {total > 0 && <span data-time-total> Усього {fmtHours(total)}.</span>}
          </>
        )
      }
      action={
        !adding && (
          <Button variant="soft" size="sm" data-edit-only onClick={() => setAdding(true)}>
            <Plus /> Вручну
          </Button>
        )
      }
    >
      {withStart && (
        <EditableScope>
          {mine ? (
            <RunningBar key={mine.id} running={mine} />
          ) : (
            <StartBar target={target} recent={recent} otherRunning={running} />
          )}
        </EditableScope>
      )}
      {adding && (
        <EntryForm
          initial={emptyDraft()}
          submitLabel="Додати"
          showBillable={showBillable}
          pending={create.isPending}
          onCancel={() => setAdding(false)}
          onSubmit={(d) => {
            const r = toRange(d)
            if (r && !create.isPending)
              create.mutate({
                ...target,
                ...r,
                description: d.description,
                billable: d.billable,
                fit: !d.from && !d.to
              })
          }}
        />
      )}
      {days.length === 0 && !adding && !mine && weeksBack === 0 && !isPending && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body text-muted-foreground">{emptyText}</p>
          {/* «Вручну» in the header is edit-only: while reading, this turns editing on and opens the form. */}
          {!mode.editing && (
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                mode.setEditing(true)
                setAdding(true)
              }}
            >
              <Plus /> Додати час вручну
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-col gap-4">
        {days.map(([day, list]) => (
          <DayGroup
            key={day}
            day={day}
            entries={list}
            rate={money?.rate ?? 0}
            currency={money?.currency ?? 'USD'}
            showBillable={showBillable}
          />
        ))}
        {days.length === 0 && weeksBack > 0 && (
          <p className="text-caption text-muted-foreground">За ці дні записів немає.</p>
        )}
        {(days.length > 0 || weeksBack > 0) && (
          <Button variant="soft" size="sm" className="w-fit" onClick={showEarlier}>
            Показати попередній тиждень
          </Button>
        )}
      </div>
    </Section>
  )
}
