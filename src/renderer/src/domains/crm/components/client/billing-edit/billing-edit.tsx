import { useId, type ReactElement } from 'react'
import {
  clientInputSchema,
  type BillingType,
  type Client,
  type ClientPatch
} from '@shared/domain/crm'
import { rangesOf } from '@/lib/form/limits'
import { NumberField } from '@/components/common/form/number-field'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { BILLING_AMOUNT_LABEL } from '../../../model/labels'
import { BillingPicker } from '../../billing-picker'

const CLIENT_R = rangesOf(clientInputSchema)

export function BillingEdit({
  c,
  patch
}: {
  c: Client
  patch: (p: ClientPatch) => void
}): ReactElement {
  const uid = useId()
  const amountLabel = BILLING_AMOUNT_LABEL[c.defaultBilling]
  return (
    <>
      <BillingPicker
        value={c.defaultBilling}
        onChange={(defaultBilling: BillingType) => patch({ defaultBilling })}
      />
      <FieldRow columns="money">
        {amountLabel && (
          <NumberField
            key={`rate-${c.defaultBilling}`}
            id={`${uid}-rate`}
            label={c.defaultBilling === 'fixed' ? 'Типовий бюджет' : amountLabel}
            value={c.defaultRate || null}
            {...CLIENT_R.defaultRate}
            currency={c.currency}
            onCommit={(v) => patch({ defaultRate: v ?? 0 })}
          />
        )}
        <Field label="Валюта" htmlFor={`${uid}-currency`}>
          <CurrencySelect
            id={`${uid}-currency`}
            value={c.currency}
            onChange={(currency) => patch({ currency })}
          />
        </Field>
      </FieldRow>
      <p className="text-caption text-muted-foreground">
        Нові проєкти клієнта отримають цей тип оплати й суму.
      </p>
    </>
  )
}
