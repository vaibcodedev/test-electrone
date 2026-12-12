import type { ReactElement } from 'react'
import { CURRENCIES, type Currency } from '@shared/domain/crm'
import { Choice } from '../choice'

const OPTIONS = CURRENCIES.map((c) => ({ value: c, label: c }))

/**
 * Currency of a sum (CRM, freelance, jobs, finance): Choice over CURRENCIES, a value is always set. `id` goes to
 * the trigger so `Field htmlFor` names it; `aria-label` tells two «Валюта» fields of one form apart. `allowed` —
 * the only currencies that can be picked (the rest are shown greyed out: a stage of a fixed price is in its project's).
 */
export function CurrencySelect({
  id,
  value,
  onChange,
  allowed,
  size,
  className,
  'aria-label': ariaLabel
}: {
  id?: string
  value: Currency
  onChange: (currency: Currency) => void
  allowed?: readonly Currency[]
  size?: 'default' | 'sm'
  className?: string
  'aria-label'?: string
}): ReactElement {
  return (
    <Choice
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(c) => c && onChange(c)}
      options={
        allowed ? OPTIONS.map((o) => ({ ...o, disabled: !allowed.includes(o.value) })) : OPTIONS
      }
      size={size}
      className={className}
    />
  )
}
