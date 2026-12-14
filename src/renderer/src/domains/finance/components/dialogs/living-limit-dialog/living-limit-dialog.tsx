import { useId, useState, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import {
  isLivingCategory,
  LIVING_CATEGORIES,
  livingLimitInputSchema,
  type LivingCategory,
  type LivingLimit,
  EXPENSE_CATEGORY_LABEL
} from '@shared/domain/finance'
import { useApi, useApiMutation } from '@/api/query'
import { rangesOf, requiredOf } from '@/lib/form/limits'
import { afterPress } from '@/lib/motion/after-press'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { FormDialog } from '@/components/common/form/form-dialog'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { CategorySelect } from '../../category-select'
import { useBaseCurrency } from '../../../hooks/use-base-currency'
import { FieldRow } from '@/components/common/form/field-row'

const LIM_R = rangesOf(livingLimitInputSchema)
const LIM_REQ = requiredOf(livingLimitInputSchema)

/** Everyday categories first: what a new limit most likely is for. */
const FIRST_FREE: LivingCategory[] = ['groceries', 'housing', 'transport', 'health', 'fun', 'other']

/** «Ліміт на місяць» for one category and currency: the same amount every month. */
export function LivingLimitDialog({
  open,
  onOpenChange,
  limit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  limit?: LivingLimit | null
}): ReactElement {
  const id = useId()
  const fields = useInvalidFields()
  const { data: limits = [] } = useApi('finance', 'livingLimits', undefined, { enabled: open })
  // A limit stored before «Конекти» / «Підписки» were left out starts on a free category instead.
  const [category, setCategory] = useState<LivingCategory | null>(
    limit && isLivingCategory(limit.category) ? limit.category : null
  )
  const [amount, setAmount] = useState<number | null>(limit?.amount ?? null)
  const [amountTouched, setAmountTouched] = useState(false)
  const [currency, setCurrency] = useState<Currency>(useBaseCurrency(limit?.currency))
  const create = useApiMutation('finance', 'createLivingLimit', { successMessage: 'Ліміт додано' })
  const update = useApiMutation('finance', 'updateLivingLimit', {
    successMessage: 'Ліміт збережено'
  })
  // A new limit starts on the first everyday category without one (the list loads while the dialog opens).
  const shownCategory =
    category ??
    FIRST_FREE.find((c) => !limits.some((l) => l.category === c && l.currency === currency)) ??
    'other'
  const taken = limits.some(
    (l) => l.id !== limit?.id && l.category === shownCategory && l.currency === currency
  )
  const payload = { category: shownCategory, amount: amount ?? 0, currency }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={limit ? `Ліміт: ${EXPENSE_CATEGORY_LABEL[limit.category]}` : 'Новий ліміт на життя'}
      description="Скільки можна витратити за місяць. Ліміт діє щомісяця; регулярні платежі в нього не входять."
      submitLabel={limit ? 'Зберегти' : 'Додати ліміт'}
      invalid={!(payload.amount > 0) || taken || fields.invalid}
      invalidReason={taken ? 'Для цієї категорії вже є ліміт у цій валюті' : undefined}
      pending={create.isPending || update.isPending}
      values={limit ? payload : undefined}
      onSubmit={async () => {
        if (limit) await update.mutateAsync({ id: limit.id, patch: payload })
        else await create.mutateAsync(payload)
        onOpenChange(false)
      }}
    >
      <Field
        label="Категорія"
        htmlFor={`${id}-category`}
        error={
          taken
            ? `Ліміт для «${EXPENSE_CATEGORY_LABEL[shownCategory]}» у ${currency} вже є — змініть його`
            : undefined
        }
      >
        <CategorySelect
          id={`${id}-category`}
          value={shownCategory}
          only={LIVING_CATEGORIES}
          onChange={(c) => isLivingCategory(c) && setCategory(c)}
        />
      </Field>
      <FieldRow columns="money">
        <NumberField
          id={`${id}-amount`}
          label="На місяць"
          required={LIM_REQ.amount}
          autoFocus
          live
          {...LIM_R.amount}
          currency={currency}
          value={amount}
          onCommit={(v) => {
            setAmount(v)
            afterPress(() => setAmountTouched(true), document.getElementById(`${id}-amount`))
          }}
          onValidityChange={fields.report('amount')}
          error={amountTouched && !(payload.amount > 0) ? 'Вкажіть суму більше 0' : undefined}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={currency} onChange={setCurrency} />
        </Field>
      </FieldRow>
    </FormDialog>
  )
}
