import type { ReactElement, ReactNode } from 'react'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { MoneyValue } from '@/components/common/data/money-value'
import { splitMoney } from '@/lib/format/money'
import { currentMonth, inMonth } from '@/lib/format/month'
import { useApi } from '@/api/query'
import { fmtHours, fmtMinutes, fmtMoney, fmtMoneyShort, plural } from '@/lib/format/format'
import { StatTile } from '@/components/common/data/stat-tile'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyValue } from '@/components/common/data/empty-value'

const GRID = 'grid grid-cols-1 gap-3 @sm:grid-cols-2 @3xl:grid-cols-4'

/** Other currencies named in the hint line; past that «і ще N» — whole sums, never one cut in the middle. */
const OTHERS_SHOWN = 2

/**
 * The main currency big; the others go to the hint line, short («+ 150 EUR · 900 GBP», «+ 8 400 EUR і ще 3»). The
 * exact sums: `title` on hover, the words a screen reader hears.
 */
function money(value: MoneyByCurrency): { main: ReactNode; others: ReactNode } {
  const { main, rest } = splitMoney(value)
  const shown = rest.length > OTHERS_SHOWN ? rest.slice(0, 1) : rest
  const more = rest.length - shown.length
  const exact = rest.map(([c, v]) => fmtMoney(v, c)).join(', ')
  return {
    main: main && <MoneyValue amount={main[1]} currency={main[0]} />,
    others: rest.length > 0 && (
      <span title={exact}>
        <span aria-hidden>
          + {shown.map(([c, v]) => fmtMoneyShort(v, c)).join(' · ')}
          {more > 0 && ` і ще ${more}`}
        </span>
        <span className="sr-only">{`і ще ${exact}`}</span>
      </span>
    )
  }
}

/**
 * The low summary row of «Клієнти й проєкти»: money is the main metric, hours are secondary (most work isn't
 * hourly). Every tile is «label / one figure / one hint line» (StatTile compact); empty tiles say so in words.
 */
export function CrmOverview(): ReactElement {
  const { data } = useApi('projects', 'overview')
  // The skeleton is the tiles themselves: same height with a hint, so the row below doesn't jump.
  if (!data)
    return (
      <div className="@container">
        <div className={GRID}>
          {[0, 1, 2, 3].map((i) => (
            <StatTile
              key={i}
              size="compact"
              label={<Skeleton className="h-3.5 w-32" />}
              value={<Skeleton className="inline-block h-5.5 w-24 align-top" />}
              hint={<Skeleton className="h-3.5 w-24" />}
            />
          ))}
        </div>
      </div>
    )
  const paid = money(data.paidThisMonth)
  const owed = money(data.outstanding)
  return (
    <div className="@container">
      <div className={`stagger ${GRID}`}>
        {/* The bright tile is earned by money that came in: an empty month isn't the screen's highlight. */}
        <StatTile
          size="compact"
          tone={paid.main ? 'ink' : 'surface'}
          label={`Оплачено ${inMonth(currentMonth())}`}
          value={paid.main}
          hint={paid.others}
          empty={paid.main ? undefined : 'Ще немає оплат'}
        />
        <StatTile
          size="compact"
          label="Чекаємо оплати"
          badge={
            data.overduePayments > 0 && (
              <Badge variant="warn">
                {data.overduePayments}{' '}
                {plural(data.overduePayments, ['прострочена', 'прострочені', 'прострочено'])}
              </Badge>
            )
          }
          value={owed.main}
          hint={owed.others || (data.overduePayments ? undefined : 'Прострочок немає')}
          // An overdue payment in another currency than its project's is not in `outstanding`: the badge says
          // it, and «Нічого не чекаємо» beside it would contradict.
          empty={
            owed.main
              ? undefined
              : data.overduePayments
                ? 'Інших оплат не чекаємо'
                : 'Нічого не чекаємо'
          }
        />
        {/* Same words as the client's tile: no projects at all is not «немає активних». */}
        <StatTile
          size="compact"
          label="Проєкти в роботі"
          value={
            data.activeProjects > 0 ? data.activeProjects : <EmptyValue>немає активних</EmptyValue>
          }
          hint={`з ${data.totalProjects} усього`}
          empty={data.totalProjects ? undefined : 'Ще немає проєктів'}
        />
        <StatTile
          size="compact"
          label="Час за місяць"
          value={fmtHours(data.monthMinutes)}
          hint={
            data.weekMinutes > 0
              ? `${fmtMinutes(data.weekMinutes)} за тиждень`
              : 'цього тижня ще нічого'
          }
          empty={data.monthMinutes > 0 ? undefined : 'Ще не відстежено'}
        />
      </div>
    </div>
  )
}
