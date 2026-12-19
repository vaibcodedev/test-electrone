import type { ReactElement } from 'react'
import type { Plan } from '@shared/domain/plans'
import type { PlanResult } from '@shared/domain/plan-engine'
import { cn } from '@/lib/utils'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { Badge } from '@/components/ui/badge'
import { KIND_LABEL, money, monthText, startsLater, STATUS } from '../../model/labels'
import { planMenu } from '../../model/menu'

/** A plan in the list by priority: its number, title, verdict and the facts (kind, start, deadline, per month). */
export function PlanRow({
  plan: p,
  index,
  result: r,
  month,
  active,
  onOpen,
  onUp,
  onDown
}: {
  plan: Plan
  index: number
  result: PlanResult | undefined
  month: string
  active: boolean
  onOpen: () => void
  onUp?: () => void
  onDown?: () => void
}): ReactElement {
  const status = r ? STATUS[r.status] : null
  const ink = active ? 'bg-ink-foreground/12 text-ink-foreground' : undefined
  const perMonth =
    r && r.monthly > 0 && (r.status === 'fits' || r.status === 'short')
      ? `${r.kind === 'payoff' ? '+' : ''}${money(r.monthly, r.currency)} / міс`
      : null
  return (
    <ListItem
      active={active}
      onClick={onOpen}
      menu={bindMenu(planMenu, p, { onOpen, onUp, onDown })}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'mt-px min-w-5 shrink-0 text-body tabular-nums',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
          title="Пріоритет"
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          {/* The verdict top right, as on the overview and in the debts list; the meta keeps the whole width. */}
          <div className="flex min-w-0 items-start gap-1.5">
            <div className="line-clamp-2 min-w-0 text-body font-medium">{p.title}</div>
            <FavoriteMark
              entity={{ type: 'finplan', id: p.id }}
              onInk={active}
              className="mt-0.5"
            />
            {status && (
              <Badge
                variant={active ? 'soft' : status.variant}
                className={cn(
                  'ml-auto h-auto max-w-36 shrink-0 text-center whitespace-normal',
                  ink
                )}
              >
                {status.label}
              </Badge>
            )}
          </div>
          <div
            className={cn('mt-1 text-caption', active ? 'text-ink-muted' : 'text-muted-foreground')}
          >
            {[
              KIND_LABEL[p.kind],
              startsLater(p, month) ? `стартує з ${monthText(p.startMonth)}` : null,
              `до ${monthText(p.deadline)}`,
              perMonth
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>
    </ListItem>
  )
}
