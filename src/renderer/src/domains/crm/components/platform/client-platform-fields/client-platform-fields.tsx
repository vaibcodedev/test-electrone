/** Freelance platform bits for clients and contracts (Upwork data, fee %, "на руки"). */
import { VERIFIED_HINT } from '@shared/domain/freelance'
import { useId, type ReactElement } from 'react'
import { clientInputSchema, type Client, type ClientPatch } from '@shared/domain/crm'
import { rangesOf } from '@/lib/form/limits'
import { NumberField } from '@/components/common/form/number-field'
import { CountryCombobox } from '@/components/common/form/country-combobox'
import { Field } from '@/components/common/form/field'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CURRENCY_SIGN } from '@/lib/format/money'

const CLIENT_R = rangesOf(clientInputSchema)

type ClientPlatformData = Pick<
  Client,
  'country' | 'rating' | 'totalSpent' | 'hireRate' | 'paymentVerified'
>

/**
 * Upwork-style client profile data. Controlled (dialog) when `onChange` patches state,
 * or saved on blur (client page) — both via the same `onChange`.
 */
export function ClientPlatformFields({
  value,
  onChange,
  currency = 'USD',
  onInvalidChange
}: {
  value: ClientPlatformData
  onChange: (patch: Partial<ClientPatch>) => void
  currency?: string
  /** Dialog: per-field «out of range» flags (see useInvalidFields) to block the submit button. */
  onInvalidChange?: (field: string) => (invalid: boolean) => void
}): ReactElement {
  // Short labels + the unit inside the input (InputGroup addon): labels never wrap into different
  // heights, and `items-end` keeps the inputs on one line even if one does (docs/design-system.md → Формы).
  // Schema rules (rating 1–5 step 0,1, hire rate a whole 0–100, spent a whole up to 100 million): typing stops at
  // what can't fit, a pasted value that doesn't fit shows an error and isn't saved.
  // Commit on blur works for both the autosaving page and the dialog state.
  const verifiedId = useId()
  const countryId = useId()
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 items-end gap-3">
        <Field label="Країна" htmlFor={countryId}>
          <CountryCombobox
            id={countryId}
            value={value.country}
            onChange={(country) => onChange({ country })}
          />
        </Field>
        <NumberField
          label="Рейтинг"
          // An old 0 means «no rating yet»: shown empty, not as an error.
          value={value.rating || null}
          {...CLIENT_R.rating}
          placeholder="Напр.: 4,9"
          unit="★"
          onCommit={(rating) => onChange({ rating })}
          onValidityChange={onInvalidChange?.('rating')}
        />
        <NumberField
          label="Витрачено"
          value={value.totalSpent}
          {...CLIENT_R.totalSpent}
          placeholder="Напр.: 25 000"
          unit={(CURRENCY_SIGN as Record<string, string>)[currency] ?? currency}
          onCommit={(totalSpent) => onChange({ totalSpent })}
          onValidityChange={onInvalidChange?.('totalSpent')}
        />
        <NumberField
          label="Частка найму"
          value={value.hireRate}
          {...CLIENT_R.hireRate}
          placeholder="Напр.: 70"
          unit="%"
          onCommit={(hireRate) => onChange({ hireRate })}
          onValidityChange={onInvalidChange?.('hireRate')}
        />
      </div>
      <div className="flex h-9 items-center gap-2">
        <Switch
          id={verifiedId}
          checked={!!value.paymentVerified}
          onCheckedChange={(paymentVerified) => onChange({ paymentVerified })}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <Label
              htmlFor={verifiedId}
              className="cursor-help text-body font-normal text-foreground"
            >
              Оплату верифіковано
            </Label>
          </TooltipTrigger>
          <TooltipContent className="max-w-72">{VERIFIED_HINT}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
