import type { ReactElement } from 'react'
import type { AiStatus } from '@shared/domain/ai'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { monthNotes, monthSummary } from '../../model/ai-cost'

/**
 * «Цього місяця: ≈ $0,42 · 12 400 токенів вхід / 3 100 вихід · 85 запитів» — the approximate cost of this month's
 * requests (tokens × the price per 1M), what was not counted or was estimated, and the previous month.
 */
export function AiMonthCost({
  status
}: {
  status: Pick<AiStatus, 'month' | 'previousMonth' | 'price'>
}): ReactElement {
  const { month, previousMonth, price } = status
  return (
    <Item size="sm" className="bg-card" data-ai-month-cost>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full text-body font-normal">
          Цього місяця: {monthSummary(month, price.free)}
        </ItemTitle>
        {monthNotes(month, previousMonth, price).map((note) => (
          <ItemDescription key={note} className="line-clamp-none text-caption">
            {note}
          </ItemDescription>
        ))}
      </ItemContent>
    </Item>
  )
}
