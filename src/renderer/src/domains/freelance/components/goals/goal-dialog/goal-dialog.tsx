import { useState, type ReactElement } from 'react'
import {
  GOAL_METRICS,
  GOAL_PERIODS,
  goalInputSchema,
  type Goal,
  type GoalInput,
  type GoalMetric,
  type GoalPeriod
} from '@shared/domain/freelance'
import type { Currency } from '@shared/domain/crm'
import { useApi, useApiMutation } from '@/api/query'
import { limitsOf, rangesOf, requiredOf } from '@/lib/form/limits'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { Segmented } from '@/components/common/form/segmented'
import { FormDialog } from '@/components/common/form/form-dialog'
import { NumberField } from '@/components/common/form/number-field'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { GOAL_METRIC_LABEL, GOAL_PERIOD_LABEL } from '../../../model/labels'
import { goalTitle } from '../../../model/goal-format'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'

const TITLE_MAX = limitsOf(goalInputSchema).title

const GOAL_R = rangesOf(goalInputSchema)

const GOAL_REQ = requiredOf(goalInputSchema)

const ALL = '__all__'

const isRateMetric = (m: GoalMetric): boolean => m === 'reply_rate' || m === 'hire_rate'

/** Create / edit dialog: Enter submits; a target out of range blocks the button with the reason under the field. */
function GoalDialogForm({
  goal,
  open,
  onOpenChange
}: {
  goal?: Goal
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const { data: platformList = [] } = useApi('platforms', 'list')
  const create = useApiMutation('goals', 'create', { successMessage: 'Ціль додано' })
  const update = useApiMutation('goals', 'update', { successMessage: 'Ціль збережено' })
  const numbers = useInvalidFields()
  const empty = {
    title: '',
    metric: 'proposals' as GoalMetric,
    period: 'week' as GoalPeriod,
    target: 10 as number | null,
    platformId: null as string | null,
    currency: 'USD' as Currency
  }
  // Created anew on each opening (freshOnOpen): the goal as it is now, or a blank form.
  const [form, setForm] = useState(() =>
    goal
      ? {
          title: goal.title,
          metric: goal.metric,
          period: goal.period,
          target: goal.target as number | null,
          platformId: goal.platformId,
          currency: goal.currency
        }
      : empty
  )

  const rate = isRateMetric(form.metric)
  const money = form.metric === 'net_income'
  // Only payments in the goal's currency count (never converted).
  const pending = create.isPending || update.isPending
  const noTarget = form.target === null || form.target <= 0
  const submit = (): void => {
    if (pending || form.target === null || noTarget) return
    const input: GoalInput = {
      title: form.title,
      metric: form.metric,
      period: form.period,
      target: form.target,
      platformId: form.platformId,
      currency: form.currency
    }
    const done = { onSuccess: () => onOpenChange(false) }
    if (goal) update.mutate({ id: goal.id, patch: input }, done)
    else create.mutate(input, done)
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={goal ? 'Змінити ціль' : 'Нова ціль'}
      description="Прогрес рахується автоматично за відгуками й оплатами."
      submitLabel={goal ? 'Зберегти' : 'Додати ціль'}
      className="sm:max-w-md"
      invalid={noTarget || numbers.invalid}
      pending={pending}
      values={goal ? form : undefined}
      onSubmit={submit}
    >
      <Field label="Що рахуємо">
        <Select
          value={form.metric}
          onValueChange={(v) => setForm((f) => ({ ...f, metric: v as GoalMetric }))}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GOAL_METRICS.map((m) => (
              <SelectItem key={m} value={m}>
                {GOAL_METRIC_LABEL[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <FieldRow>
        <Field label="Період">
          <Segmented
            className="w-fit"
            size="default"
            value={form.period}
            onChange={(period) => setForm((f) => ({ ...f, period }))}
            options={GOAL_PERIODS.map((p) => ({ value: p, label: GOAL_PERIOD_LABEL[p] }))}
          />
        </Field>
        <NumberField
          id="goal-target"
          label="Ціль"
          required={GOAL_REQ.target}
          min={1}
          max={rate ? 100 : GOAL_R.target?.max}
          integer={form.metric !== 'net_income' && !rate}
          currency={money ? form.currency : undefined}
          unit={rate ? '%' : undefined}
          value={form.target}
          hint={form.target === null ? 'Вкажіть ціль' : undefined}
          onCommit={(target) => setForm((f) => ({ ...f, target }))}
          live
          onValidityChange={numbers.report('target')}
        />
      </FieldRow>
      <Field label="Платформа">
        <Select
          value={form.platformId ?? ALL}
          onValueChange={(v) =>
            setForm((f) => {
              const platformId = v === ALL ? null : v
              // A platform's goal starts in the platform's currency; the person may still change it.
              const own = platformList.find((p) => p.id === platformId)?.currency
              return { ...f, platformId, currency: own ?? f.currency }
            })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Усі платформи</SelectItem>
            {platformList.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {money && (
        <Field
          label="Валюта"
          htmlFor="goal-currency"
          hint="Рахуються лише оплати в цій валюті — без перерахунку інших."
        >
          <CurrencySelect
            id="goal-currency"
            value={form.currency}
            onChange={(currency) => setForm((f) => ({ ...f, currency }))}
          />
        </Field>
      )}
      {/* The generated name is a hint, not a placeholder: a placeholder read as an already typed value. */}
      <Field
        label="Назва"
        optional
        htmlFor="goal-title"
        hint={`Якщо лишити порожнім — «${goalTitle({ ...form, title: '' })}»`}
      >
        <Input
          id="goal-title"
          value={form.title}
          maxLength={TITLE_MAX}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        />
      </Field>
    </FormDialog>
  )
}

/** Opens clean every time: created anew on each opening (freshOnOpen). */
export const GoalDialog = freshOnOpen(GoalDialogForm, { identity: (p) => p.goal?.id })
