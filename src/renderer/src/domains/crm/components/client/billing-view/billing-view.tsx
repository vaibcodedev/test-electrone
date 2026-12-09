import { type ReactElement } from 'react'
import { type Client, BILLING_LABEL } from '@shared/domain/crm'
import { fmtMoney } from '@/lib/format/format'

/** «Ретейнер · 4 242 $/міс», «Погодинно · 40 $/год», «Фіксована ціна · бюджет 2 000 $». */
export function BillingView({ c }: { c: Client }): ReactElement {
  const amount = c.defaultRate > 0 ? fmtMoney(c.defaultRate, c.currency) : null
  const suffix =
    !amount || c.defaultBilling === 'none'
      ? ''
      : c.defaultBilling === 'hourly'
        ? ` · ${amount}/год`
        : c.defaultBilling === 'retainer'
          ? ` · ${amount}/міс`
          : ` · бюджет ${amount}`
  return (
    <div className="flex flex-col gap-1">
      {/* trim-cap: the value starts at its capitals under the section title (docs/design-system.md §8). */}
      <p className="trim-cap text-body">
        <span className="font-medium">{BILLING_LABEL[c.defaultBilling]}</span>
        {suffix}
      </p>
      <p className="text-caption text-muted-foreground">
        Валюта {c.currency}. Підставляється в нові проєкти клієнта, у проєкті можна змінити.
      </p>
    </div>
  )
}
