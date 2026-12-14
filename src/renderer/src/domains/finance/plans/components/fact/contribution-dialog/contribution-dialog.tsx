import { useId, useState, type ReactElement } from 'react'
import { planContributionInputSchema, type Plan, type PlanContribution } from '@shared/domain/plans'
import type { Currency } from '@shared/domain/crm'
import { useApiMutation } from '@/api/query'
import { limitsOf, rangesOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { FormDialog } from '@/components/common/form/form-dialog'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { DatePicker } from '@/components/common/form/date-picker'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { Input } from '@/components/ui/input'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { FieldRow } from '@/components/common/form/field-row'

const L = limitsOf(planContributionInputSchema)

const R = rangesOf(planContributionInputSchema)

const noonToday = (): number => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime()
}

const endOfToday = (): number => new Date(new Date().setHours(23, 59, 59, 999)).getTime()

/**
 * «Відкласти»: money put aside for the plan — an allocation, not an expense, no balance of «Скільки є зараз» changes.
 * Adding (no `contribution`) or changing one.
 */
export function ContributionDialog({
  open,
  onOpenChange,
  plan,
  currency,
  contribution
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan: Plan
  currency: Currency
  contribution: PlanContribution | null
}): ReactElement {
  const id = useId()
  const fields = useInvalidFields()
  const [amount, setAmount] = useState<number | null>(contribution?.amount ?? null)
  const [cur, setCur] = useState<Currency>(contribution?.currency ?? currency)
  const [at, setAt] = useState<number>(contribution?.at ?? noonToday())
  const [note, setNote] = useState(contribution?.note ?? '')
  const add = useApiMutation('plans', 'contribute', { successMessage: 'Відкладено' })
  const update = useApiMutation('plans', 'updateContribution', {
    successMessage: 'Внесок збережено'
  })
  const pending = add.isPending || update.isPending
  const future = at > endOfToday()
  const data = { amount, currency: cur, at, note }
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contribution ? 'Внесок — змінити' : 'Відкласти'}
      description="Скільки відклали на цю ціль. Це не витрата: залишки «Скільки є зараз» не змінюються — план лише рахує ці гроші своїми. З «Грошей на витрати до кінця місяця», вказаних раніше, внесок віднімається: це вже не гроші на решту місяця."
      submitLabel={contribution ? 'Зберегти' : 'Відкласти'}
      invalid={amount === null || !(amount > 0) || future || fields.invalid}
      invalidReason={future ? 'Дата — не пізніше сьогодні' : undefined}
      pending={pending}
      values={contribution ? data : undefined}
      onSubmit={async () => {
        if (pending || amount === null) return
        if (contribution)
          await update.mutateAsync({ id: contribution.id, patch: { ...data, amount } })
        else await add.mutateAsync({ planId: plan.id, ...data, amount })
        onOpenChange(false)
      }}
    >
      <FieldRow columns="money">
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          required
          live
          autoFocus
          {...R.amount}
          unit={CURRENCY_SIGN[cur]}
          value={amount}
          onCommit={setAmount}
          onValidityChange={fields.report('amount')}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={cur} onChange={setCur} />
        </Field>
      </FieldRow>
      <Field label="Дата" htmlFor={`${id}-at`}>
        <DatePicker
          id={`${id}-at`}
          value={at}
          clearable={false}
          invalid={future}
          onChange={(v) => v && setAt(v)}
        />
      </Field>
      <Field label="Нотатка" optional htmlFor={`${id}-note`}>
        <Input
          id={`${id}-note`}
          value={note}
          maxLength={L.note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}
