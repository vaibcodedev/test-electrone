import { useId, useState, type ReactElement } from 'react'
import { addDays } from 'date-fns'
import { stageInputSchema, type StageKind } from '@shared/domain/jobs'
import { limitsOf, rangesOf } from '@/lib/form/limits'
import { useApiMutation } from '@/api/query'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { FormDialog } from '@/components/common/form/form-dialog'
import { DatePicker } from '@/components/common/form/date-picker'
import { NumberInput } from '@/components/common/form/number-input'
import { DUE_BEFORE_START } from '../../../crm/model/labels'
import { KIND_OPTIONS } from '../../model/labels'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'

const LIMITS = limitsOf(stageInputSchema)
const RANGES = rangesOf(stageInputSchema)

function tomorrowAt(hour: number): number {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(hour, 0, 0, 0)
  return d.getTime()
}

/** Test task deadline: in three days at 18:00 local time (addDays keeps the hour across DST changes). */
const defaultDeadline = (): number => addDays(new Date(tomorrowAt(18)), 2).getTime()

/** A test task is received now; a meeting defaults to tomorrow 11:00. */
const startOf = (kind: StageKind): number => (kind === 'test_task' ? Date.now() : tomorrowAt(11))

/**
 * New stage form (also used by the «Запланувати» prompt when a vacancy moves to interview / test task).
 * The backend mirrors the stage to the calendar.
 */
function AddStageDialogForm({
  applicationId,
  open,
  onOpenChange,
  defaultKind = 'screening',
  title,
  context,
  cancelLabel = 'Скасувати'
}: {
  applicationId: string
  open: boolean
  onOpenChange: (o: boolean) => void
  defaultKind?: StageKind
  /** Dialog title; defaults to «Новий етап». */
  title?: string
  /** Shown under the title, e.g. «Senior Frontend · Grammarly». */
  context?: string
  cancelLabel?: string
}): ReactElement {
  const [kind, setKind] = useState<StageKind>(defaultKind)
  const [at, setAt] = useState<number | null>(() => startOf(defaultKind))
  const [deadlineAt, setDeadlineAt] = useState<number | null>(() =>
    defaultKind === 'test_task' ? defaultDeadline() : null
  )
  const [durationMin, setDurationMin] = useState<number | null>(60)
  const [notes, setNotes] = useState('')
  const [location, setLocation] = useState('')
  const locationId = useId()

  const add = useApiMutation('jobs', 'addStage', {
    successMessage: 'Етап заплановано — подія вже в календарі',
    onSuccess: () => onOpenChange(false)
  })
  const isTest = kind === 'test_task'
  const missingDate = isTest ? !deadlineAt : !at
  const deadlineEarly = isTest && !!at && !!deadlineAt && deadlineAt < at
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title ?? 'Новий етап'}
      description={
        <>
          {context ? `${context}. ` : ''}
          {isTest
            ? 'Термін здачі з’явиться в календарі з нагадуванням за день.'
            : 'Співбесіда з’явиться в календарі з нагадуваннями за день і за годину.'}
        </>
      }
      submitLabel="Запланувати"
      cancelLabel={cancelLabel}
      invalid={missingDate || deadlineEarly}
      pending={add.isPending}
      onSubmit={() =>
        add.mutate({
          applicationId,
          kind,
          at,
          deadlineAt: isTest ? deadlineAt : null,
          durationMin: Math.round(durationMin ?? 60),
          // The meeting link goes into its own field: it opens from the stage row and reaches the calendar event.
          location: isTest ? '' : location.trim(),
          notes: notes.trim()
        })
      }
    >
      <Field label="Що за етап">
        <Segmented
          size="xs"
          value={kind}
          onChange={(k) => {
            setKind(k)
            if (k === 'test_task') {
              setAt(Date.now())
              setDeadlineAt(defaultDeadline())
            } else if (!at || at < Date.now()) setAt(tomorrowAt(11))
          }}
          options={KIND_OPTIONS}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field
          label={isTest ? 'Завдання отримано' : 'Дата й час'}
          error={!isTest && !at ? 'Вкажіть дату й час' : undefined}
        >
          <DatePicker withTime value={at} onChange={setAt} clearable={isTest} />
        </Field>
        {isTest ? (
          <Field
            label="Здати до"
            error={
              !deadlineAt ? 'Вкажіть термін здачі' : deadlineEarly ? DUE_BEFORE_START : undefined
            }
          >
            <DatePicker
              withTime
              value={deadlineAt}
              onChange={setDeadlineAt}
              placeholder="Оберіть термін"
              min={at}
              invalid={deadlineEarly}
            />
          </Field>
        ) : (
          <Field label="Тривалість, хв">
            <NumberInput
              integer
              allowEmpty
              {...RANGES.durationMin}
              value={durationMin}
              onChange={setDurationMin}
              placeholder="60"
            />
          </Field>
        )}
      </div>
      {!isTest && (
        <Field label="Посилання на дзвінок або адреса" htmlFor={locationId}>
          <Input
            id={locationId}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="https://meet.google.com/…"
            maxLength={LIMITS.location}
          />
        </Field>
      )}
      <Field label="Нотатка (необов’язково)" count={{ length: notes.length, max: LIMITS.notes }}>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={isTest ? 'Що треба зробити, стек, вимоги' : 'Що підготувати'}
          className="min-h-16"
          maxLength={LIMITS.notes}
        />
      </Field>
    </FormDialog>
  )
}

/** A fresh, prefilled form on each opening (kind from the status the vacancy moved to) — freshOnOpen. */
export const AddStageDialog = freshOnOpen(AddStageDialogForm, {
  identity: (p) => `${p.applicationId}:${p.defaultKind ?? ''}`
})
