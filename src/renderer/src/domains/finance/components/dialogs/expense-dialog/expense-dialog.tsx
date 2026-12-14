import { useId, useState, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import { expenseInputSchema, type Expense, type ExpenseInputCategory } from '@shared/domain/finance'
import { useApiMutation } from '@/api/query'
import { limitsOf, rangesOf, requiredOf } from '@/lib/form/limits'
import { afterPress } from '@/lib/motion/after-press'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { DatePicker } from '@/components/common/form/date-picker'
import { FormDialog } from '@/components/common/form/form-dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { CategorySelect } from '../../category-select'
import { useBaseEstimate } from '../../../hooks/use-base-estimate'
import { useBaseCurrency } from '../../../hooks/use-base-currency'
import { FieldRow } from '@/components/common/form/field-row'

const EXP_L = limitsOf(expenseInputSchema)
const EXP_R = rangesOf(expenseInputSchema)
const EXP_REQ = requiredOf(expenseInputSchema)

export function ExpenseDialog({
  open,
  onOpenChange,
  expense,
  defaultAt
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  expense?: Expense | null
  defaultAt: number
}): ReactElement {
  const e = expense
  const id = useId()
  const fields = useInvalidFields()
  const [title, setTitle] = useState(e?.title ?? '')
  const [titleTouched, setTitleTouched] = useState(false)
  const [amount, setAmount] = useState<number | null>(e?.amount ?? null)
  const [amountTouched, setAmountTouched] = useState(false)
  const [currency, setCurrency] = useState<Currency>(useBaseCurrency(e?.currency))
  const [category, setCategory] = useState<ExpenseInputCategory>(
    // A debt's interest row is never edited here (Борги owns it), so a stored expense has an input category.
    e && e.category !== 'interest' ? e.category : 'other'
  )
  const [at, setAt] = useState<number | null>(e?.at ?? defaultAt)
  const [note, setNote] = useState(e?.note ?? '')
  // In a foreign currency: what it is in the base currency of the sums.
  const estimate = useBaseEstimate(amount, currency, at, 'buy')
  const create = useApiMutation('finance', 'createExpense', { successMessage: 'Витрату додано' })
  const update = useApiMutation('finance', 'updateExpense', { successMessage: 'Витрату збережено' })
  const payload = {
    title: title.trim(),
    amount: amount ?? 0,
    currency,
    category,
    at: at ?? defaultAt,
    note
  }
  const titleMissing = titleTouched && !payload.title

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={e ? 'Витрата' : 'Нова витрата'}
      description="Разова витрата. Те, що списується щомісяця, зручніше завести як регулярний платіж."
      submitLabel={e ? 'Зберегти' : 'Додати витрату'}
      invalid={!payload.title || !(payload.amount > 0) || fields.invalid}
      pending={create.isPending || update.isPending}
      values={e ? payload : undefined}
      onSubmit={async () => {
        if (e) await update.mutateAsync({ id: e.id, patch: payload })
        else await create.mutateAsync(payload)
        onOpenChange(false)
      }}
    >
      <Field
        label="На що"
        required={EXP_REQ.title}
        htmlFor={`${id}-title`}
        error={titleMissing ? 'Вкажіть назву' : undefined}
      >
        <Input
          id={`${id}-title`}
          autoFocus
          value={title}
          maxLength={EXP_L.title}
          aria-invalid={titleMissing || undefined}
          onChange={(ev) => setTitle(ev.target.value)}
          onBlur={(e) => afterPress(() => setTitleTouched(true), e.currentTarget)}
          placeholder="Напр.: навушники, курс, домен"
        />
      </Field>
      <FieldRow columns="money">
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          required={EXP_REQ.amount}
          live
          {...EXP_R.amount}
          currency={currency}
          value={amount}
          onCommit={(v) => {
            setAmount(v)
            afterPress(() => setAmountTouched(true), document.getElementById(`${id}-amount`))
          }}
          onValidityChange={fields.report('amount')}
          error={amountTouched && !(payload.amount > 0) ? 'Вкажіть суму більше 0' : undefined}
          hint={estimate}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={currency} onChange={setCurrency} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Категорія" htmlFor={`${id}-category`}>
          <CategorySelect id={`${id}-category`} value={category} onChange={setCategory} />
        </Field>
        <Field label="Дата" htmlFor={`${id}-at`}>
          <DatePicker id={`${id}-at`} value={at} onChange={setAt} clearable={false} />
        </Field>
      </FieldRow>
      <Field
        label="Нотатка"
        optional
        htmlFor={`${id}-note`}
        count={{ length: note.length, max: EXP_L.note }}
      >
        <Textarea
          id={`${id}-note`}
          value={note}
          maxLength={EXP_L.note}
          onChange={(ev) => setNote(ev.target.value)}
          className="min-h-14"
        />
      </Field>
    </FormDialog>
  )
}
