import { useId, useState, type ReactElement, type ReactNode } from 'react'
import type { Currency } from '@shared/domain/crm'
import { NumberField } from '@/components/common/form/number-field'
import { IconAction } from '@/components/common/actions/icon-action'
import { SubmitButton } from '@/components/common/form/submit-button'
import { useFormGate } from '@/hooks/form/use-form-gate'
import type { NumberRange } from '@/lib/form/limits'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * «Another amount» popover behind an icon in a month row: a regular payment «Оплачено іншою сумою», a regular
 * income «Отримано іншою сумою». Opens with the row's current amount; empty or 0 marks nothing.
 */
export function MarkAmountAction({
  label,
  icon,
  fieldLabel,
  submitLabel,
  currency,
  initial,
  range,
  onSubmit
}: {
  /** The icon's accessible name and tooltip. */
  label: string
  icon: ReactNode
  fieldLabel: string
  submitLabel: string
  currency: Currency
  initial: number
  range: NumberRange | undefined
  /** Marks the row with the amount; the popover closes when it resolves. */
  onSubmit: (amount: number) => Promise<unknown>
}): ReactElement {
  const id = useId()
  const [amount, setAmount] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  // Neither an empty field nor 0 is a payment: the same «more than 0» rule as the dialogs.
  const canSubmit = amount !== null && amount > 0 && !pending
  // An empty sum (required) or one out of range: the button is off and Enter marks nothing.
  const { attach, reason, submit: gate } = useFormGate(open, pending)
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        // Rows are reused across months (same key): start from this row's amount on every opening.
        if (o) setAmount(initial)
        setOpen(o)
      }}
    >
      <PopoverTrigger asChild>
        <IconAction label={label}>{icon}</IconAction>
      </PopoverTrigger>
      <PopoverContent className="w-64 rounded-2xl" align="end">
        <form
          ref={attach}
          className="flex flex-col gap-3"
          onSubmit={(e) =>
            gate(e, () => {
              if (!canSubmit || amount === null) return
              setPending(true)
              return onSubmit(amount)
                .then(() => setOpen(false))
                .catch(() => undefined)
                .finally(() => setPending(false))
            })
          }
        >
          <NumberField
            id={id}
            label={fieldLabel}
            currency={currency}
            autoFocus
            live
            {...range}
            value={amount}
            onCommit={setAmount}
            required
          />
          <SubmitButton
            size="sm"
            variant="lime"
            reason={reason ?? (amount === 0 ? 'Сума має бути більше 0' : undefined)}
            disabled={!canSubmit}
          >
            {submitLabel}
          </SubmitButton>
        </form>
      </PopoverContent>
    </Popover>
  )
}
