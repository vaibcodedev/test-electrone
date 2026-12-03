import { type ReactElement } from 'react'
import { type BillingType, type Currency } from '@shared/domain/crm'
import { NumberField } from '@/components/common/form/number-field'
import { BILLING_AMOUNT_LABEL } from '../../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'

const AMOUNT_PLACEHOLDER: Record<BillingType, string> = {
  fixed: 'Напр.: 1 500',
  hourly: 'Напр.: 25',
  retainer: 'Напр.: 800',
  none: ''
}

/** Amount whose label follows the billing type; renders nothing for "none". `live`: dialog state, not an autosave. */
export function AmountField({
  id,
  billing,
  value,
  onChange,
  currency,
  forClient,
  max,
  onValidityChange
}: {
  id: string
  billing: BillingType
  value: number
  onChange: (v: number) => void
  currency: Currency
  forClient?: boolean
  /** Max of the schema field this input edits (rate, fixedPrice, defaultRate). */
  max: number | undefined
  onValidityChange: (invalid: boolean) => void
}): ReactElement | null {
  const label = BILLING_AMOUNT_LABEL[billing]
  if (!label) return null
  return (
    <NumberField
      key={billing}
      id={id}
      label={forClient && billing === 'fixed' ? 'Типовий бюджет' : label}
      value={value || null}
      min={0}
      max={max}
      unit={CURRENCY_SIGN[currency]}
      placeholder={AMOUNT_PLACEHOLDER[billing]}
      live
      onCommit={(v) => onChange(v ?? 0)}
      onValidityChange={onValidityChange}
    />
  )
}
