import type { ReactElement } from 'react'
import { Field } from '@/components/common/form/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import type { Overpay } from '../../model/entry'

/**
 * A repayment over the balance asks what it is: this one («Закрити борг» or keep the overpayment), or a later one
 * that this backdated entry pushes over (keep only).
 */
export function OverpayFields({
  id,
  owe,
  over,
  laterOver,
  closeAmount,
  value,
  onChange,
  money
}: {
  id: string
  owe: boolean
  /** This payment is over the balance by… */
  over: number | null
  /** A later payment would be over the balance by… */
  laterOver: number | null
  /** «Закрити борг»: the payment cut to the balance. */
  closeAmount: number
  value: Overpay | null
  onChange: (value: Overpay) => void
  money: (n: number) => string
}): ReactElement {
  return (
    <>
      {laterOver !== null && (
        <Field label={`Тоді пізніший платіж стане більшим за залишок на ${money(laterOver)}`}>
          <RadioGroup value={value ?? ''} onValueChange={(v) => onChange(v as Overpay)}>
            <div className="flex items-center gap-3">
              <RadioGroupItem id={`${id}-keep-later`} value="keep" />
              <Label htmlFor={`${id}-keep-later`} className="text-body text-foreground">
                {owe
                  ? 'Залишити переплату — тепер винні вам'
                  : 'Залишити переплату — тепер винен я'}
              </Label>
            </div>
          </RadioGroup>
        </Field>
      )}
      {over !== null && (
        <Field label={`Платіж більший за залишок на ${money(over)}`}>
          <RadioGroup value={value ?? ''} onValueChange={(v) => onChange(v as Overpay)}>
            <div className="flex items-center gap-3">
              <RadioGroupItem id={`${id}-close`} value="close" />
              <Label htmlFor={`${id}-close`} className="text-body text-foreground">
                {`Закрити борг: записати ${money(closeAmount)}`}
              </Label>
            </div>
            <div className="flex items-center gap-3">
              <RadioGroupItem id={`${id}-keep`} value="keep" />
              <Label htmlFor={`${id}-keep`} className="text-body text-foreground">
                {owe
                  ? `Залишити переплату ${money(over)} — тепер винні вам`
                  : `Залишити переплату ${money(over)} — тепер винен я`}
              </Label>
            </div>
          </RadioGroup>
        </Field>
      )}
    </>
  )
}
