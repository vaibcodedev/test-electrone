import type { ReactElement } from 'react'
import { type ExpenseCategory, type ExpenseInputCategory } from '@shared/domain/finance'
import { Choice } from '@/components/common/form/choice'
import { CATEGORY_OPTIONS } from '../../model/options'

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
