import { useId, useState, type ReactElement } from 'react'
import {
  addMonths,
  planCurrency,
  planInputSchema,
  planProblem,
  type Plan
} from '@shared/domain/plans'
import { useApi, useApiMutation } from '@/api/query'
import { limitsOf, requiredOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { Input } from '@/components/ui/input'
import { currentMonth } from '@/lib/format/month'
import { PlanFields } from '../plan-fields'
import { type PlanFieldsValue } from '../../model/types'
import { defaultDeadline } from '../../model/month-field'
import { PlanDraftField } from '../ai/plan-draft-field'
import { usePlanAiReady } from '../../hooks/use-plan-ai-ready'

const L = limitsOf(planInputSchema)
const REQ = requiredOf(planInputSchema)

/**
 * «Новий план»: a name, the kind and its fields. Starts next month by default (the current one is partly spent);
 * the deadline is a year later until changed. Opened fresh every time (the page gives it a new key).
 */
export function PlanDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (plan: Plan) => void
}): ReactElement {
  const id = useId()
  const fields = useInvalidFields()
  const [title, setTitle] = useState('')
  const start = addMonths(currentMonth(), 1)
  const [value, setValue] = useState<PlanFieldsValue>({
    kind: 'save',
    amount: null,
    currency: 'UAH',
    startMonth: start,
    deadline: defaultDeadline(start),
    saved: 0,
    savedCurrency: null,
    cushionMonths: null,
    debtIds: null,
    debtOrder: 'deadline'
  })
  const create = useApiMutation('plans', 'create', {
    successMessage: 'План створено',
    openInEdit: false,
    onSuccess: onCreated
  })
  const { data: settings } = useApi('plans', 'assumptions')
  // With ШІ the phrase is the first field: the caret starts there, not in the name it will fill.
  const aiReady = usePlanAiReady()
  const problem = planProblem(value)
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Новий план"
      description="Vault порахує з ваших доходів, платежів, лімітів на життя й боргів, чи встигаєте, і що робити, якщо ні."
      submitLabel="Створити план"
      invalid={!!problem || fields.invalid}
      invalidReason={problem ?? undefined}
      pending={create.isPending}
      onSubmit={async () => {
        if (create.isPending || problem) return
        await create.mutateAsync({ title: title.trim(), ...value })
        onOpenChange(false)
      }}
    >
      <PlanDraftField
        autoFocus={aiReady}
        onFill={(d) => {
          if (d.title) setTitle(d.title.slice(0, L.title))
          setValue((v) => {
            const next = {
              ...v,
              kind: d.kind,
              amount: d.amount,
              currency: d.currency,
              startMonth: d.startMonth,
              deadline: d.deadline,
              cushionMonths: d.cushionMonths,
              debtOrder: d.debtOrder,
              debtIds: d.kind === 'payoff' ? null : v.debtIds
            }
            // «Уже відкладено» follows the target's currency while it is empty (as in the fields themselves).
            return v.saved > 0
              ? next
              : { ...next, savedCurrency: planCurrency(next, settings?.baseCurrency ?? 'UAH') }
          })
        }}
      />
      <Field label="Назва" required={REQ.title} htmlFor={`${id}-title`}>
        <Input
          id={`${id}-title`}
          autoFocus={!aiReady}
          value={title}
          maxLength={L.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Напр.: Машина, Закрити кредитки"
        />
      </Field>
      <PlanFields
        live
        base={settings?.baseCurrency}
        value={value}
        onChange={(p) => setValue((v) => ({ ...v, ...p }))}
        report={fields.report}
      />
    </FormDialog>
  )
}
