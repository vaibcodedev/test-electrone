import type { ReactElement } from 'react'
import { AI_PRICE_MAX, type AiPrice, type AiPriceStatus } from '@shared/domain/ai'
import { Button } from '@/components/ui/button'
import { NumberInput } from '@/components/common/form/number-input'
import { SettingsRow } from '@/components/common/form/settings-section'
import { priceHint } from '../../model/ai-cost'

/**
 * «Ціна за 1M токенів, USD: вхід / вихід» — what this month's approximate cost is counted with. Starts from the
 * model's typical price when Vault knows it; an empty field is not counted; «Типова» goes back to it.
 */
export function AiPriceRow({
  price,
  onChange
}: {
  price: AiPriceStatus
  /** null — back to the typical price. */
  onChange: (price: AiPrice | null) => void
}): ReactElement {
  const set = (part: keyof AiPrice, v: number | null): void => {
    if (v === price[part]) return
    onChange({ input: price.input, output: price.output, [part]: v })
  }
  return (
    <SettingsRow label="Ціна за 1M токенів, USD" hint={priceHint(price)}>
      <div className="flex items-center gap-2">
        {price.custom && price.typical && (
          <Button size="sm" variant="soft" onClick={() => onChange(null)}>
            Типова
          </Button>
        )}
        <NumberInput
          aria-label="Ціна за 1M токенів: вхід, USD"
          placeholder="вхід"
          allowEmpty
          currency="USD"
          min={0}
          max={AI_PRICE_MAX}
          precision={4}
          value={price.input}
          onChange={(v) => set('input', v)}
          className="w-24"
        />
        <span className="text-caption text-muted-foreground" aria-hidden>
          /
        </span>
        <NumberInput
          aria-label="Ціна за 1M токенів: вихід, USD"
          placeholder="вихід"
          allowEmpty
          currency="USD"
          min={0}
          max={AI_PRICE_MAX}
          precision={4}
          value={price.output}
          onChange={(v) => set('output', v)}
          className="w-24"
        />
      </div>
    </SettingsRow>
  )
}
