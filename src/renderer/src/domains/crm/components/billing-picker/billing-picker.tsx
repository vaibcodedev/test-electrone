import { useId, type ReactElement } from 'react'
import { BILLING_TYPES, type BillingType, BILLING_LABEL } from '@shared/domain/crm'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { BILLING_HINT } from '../../model/labels'

/**
 * Billing type as a vertical radio list (shadcn RadioGroup + Label): one compact row per option —
 * radio, label (nowrap), muted hint beside it (or under it when narrow). Selected row is a neutral raised surface, not a coloured
 * card, so it reads the same in narrow asides and in dialogs (docs/design-system.md → Формы).
 */
export function BillingPicker({
  value,
  onChange,
  className
}: {
  value: BillingType
  onChange: (value: BillingType) => void
  className?: string
}): ReactElement {
  const idPrefix = useId()
  return (
    <RadioGroup
      value={value}
      onValueChange={(v) => onChange(v as BillingType)}
      className={cn('flex flex-col gap-1', className)}
    >
      {BILLING_TYPES.map((b) => (
        <Label
          key={b}
          htmlFor={`${idPrefix}-${b}`}
          className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 font-normal transition-colors hover:bg-foreground/5 has-data-[state=checked]:bg-card has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-foreground/15"
        >
          <RadioGroupItem
            value={b}
            id={`${idPrefix}-${b}`}
            className="data-[state=checked]:border-transparent data-[state=checked]:bg-lime [&_svg]:fill-lime-foreground [&_svg]:stroke-none"
          />
          {/* A narrow aside moves the hint under the label whole: truncated it read «за весь про…». */}
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-body font-medium whitespace-nowrap text-foreground">
              {BILLING_LABEL[b]}
            </span>
            <span className="text-caption text-muted-foreground">{BILLING_HINT[b]}</span>
          </span>
        </Label>
      ))}
    </RadioGroup>
  )
}
