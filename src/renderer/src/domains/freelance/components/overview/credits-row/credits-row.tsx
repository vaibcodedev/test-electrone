import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import type { Platform } from '@shared/domain/freelance'
import { useApi } from '@/api/query'
import { fmtMoney } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { RowSkeleton } from '@/components/common/feedback/row-skeleton'
import { LOW_CREDITS } from '../../../model/constants'
import { useDelayedData } from '@/hooks/ui/use-skeleton'

export function CreditsRow({ platform }: { platform: Platform }): ReactElement {
  const navigate = useNavigate()
  const s = useDelayedData(useApi('credits', 'summary', { platformId: platform.id }).data)
  // Same height as the row: the balance card doesn't jump when the numbers arrive.
  if (!s) return <RowSkeleton height={60} className="bg-card" />
  // A platform that never had credits isn't «running low» — it just hasn't started.
  const started = s.spent > 0 || s.balance > 0
  const low = started && s.balance < LOW_CREDITS
  return (
    // Item wraps: with less than 10rem left for the name, the balance and the button go to a line of their own.
    <Item size="sm" variant="muted" className="gap-4 bg-card px-4 py-3">
      <ItemContent className="min-w-0 flex-[1_1_10rem] gap-1">
        <ItemTitle className="w-full truncate">{platform.name}</ItemTitle>
        <ItemDescription className="text-caption">
          {!started
            ? `${platform.creditsName} ще не купували`
            : s.costPerContract !== null
              ? `один контракт коштував ${fmtMoney(s.costPerContract, platform.currency)}`
              : 'контрактів поки немає'}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="ml-auto gap-4">
        <div className={cn('flex flex-col items-end gap-0.5', low && 'text-warn')}>
          <span className="flex items-center gap-1 font-display text-stat-sm leading-none tabular-nums">
            {low && <AlertTriangle className="size-4" aria-label="Мало на балансі" />}
            {s.balance}
          </span>
          <span className="text-meta text-muted-foreground">{platform.creditsName}</span>
        </div>
        {/* soft, not subtle: the row itself is bg-card, where subtle wouldn't read as a button. */}
        <Button
          variant="soft"
          size="xs"
          onClick={() => navigate(`/freelance/p/${platform.id}?tab=credits`)}
        >
          {low ? 'Поповнити' : 'Відкрити'} <ArrowRight />
        </Button>
      </ItemActions>
    </Item>
  )
}
