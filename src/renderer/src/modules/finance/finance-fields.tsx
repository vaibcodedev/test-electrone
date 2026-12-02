import type { ReactElement } from 'react'
import {
  EXPENSE_INPUT_CATEGORIES,
  INCOME_KINDS,
  type ExpenseCategory,
  type ExpenseInputCategory,
  type IncomeKind
} from '@shared/domain/finance'
import { Choice } from '@/components/common/choice'
import { CATEGORY_LABEL, INCOME_KIND_LABEL } from './money'

const CATEGORY_OPTIONS = EXPENSE_INPUT_CATEGORIES.map((c) => ({
  value: c,
  label: CATEGORY_LABEL[c]
}))
const KIND_OPTIONS = INCOME_KINDS.map((k) => ({ value: k, label: INCOME_KIND_LABEL[k] }))

/** Category of an expense or a subscription: the same Choice as the currency next to it (a value is always set). */
export function CategorySelect({
  id,
  value,
  onChange,
  only,
  'aria-label': ariaLabel
}: {
  id?: string
  value: ExpenseInputCategory
  onChange: (c: ExpenseInputCategory) => void
  /** Offer only these (the categories that have a living limit). */
  only?: readonly ExpenseCategory[]
  'aria-label'?: string
}): ReactElement {
  return (
    <Choice
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(c) => c && onChange(c)}
      options={only ? CATEGORY_OPTIONS.filter((o) => only.includes(o.value)) : CATEGORY_OPTIONS}
    />
  )
}

/** What an income is: salary, a side job, a gift, a sale, other. */
export function IncomeKindSelect({
  id,
  value,
  onChange
}: {
  id?: string
  value: IncomeKind
  onChange: (k: IncomeKind) => void
}): ReactElement {
  return <Choice id={id} value={value} onChange={(k) => k && onChange(k)} options={KIND_OPTIONS} />
}
