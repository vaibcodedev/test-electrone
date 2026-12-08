import type { ReactElement } from 'react'
import type { DebtSummary } from '@shared/domain/debts'
import { fmtDay, fmtMoney } from '@/lib/format/format'
import { currentMonth, inMonth } from '@/lib/format/month'
import { moneyEntries } from '@/lib/format/money'
import { MoneyValue, tileMoney } from '@/components/common/data/money-value'
import { StatTile, StatTileSkeleton } from '@/components/common/data/stat-tile'

const GRID = 'grid grid-cols-1 gap-3 @sm:grid-cols-2 @3xl:grid-cols-4'

/** «Найближчий платіж»: the sum big (the date when there is no sum), then «дата · борг» — the name ends with «…». */
function NextTile({ next }: { next: DebtSummary['next'] }): ReactElement {
  if (!next)
    return <StatTile size="compact" label="Найближчий платіж" value={null} empty="Платежів немає" />
  const day = fmtDay(next.at)
  const exact = next.amount ? `≈ ${fmtMoney(next.amount, next.currency)} · ` : ''
  return (
    <StatTile
      size="compact"
      // Said by the label: a badge took the hint line and left «…» of the debt's name.
      label={
        next.overdue ? <span className="text-warn">Прострочений платіж</span> : 'Найближчий платіж'
      }
      value={
        next.amount ? (
          <>
            ≈ <MoneyValue amount={next.amount} currency={next.currency} />
          </>
        ) : (
          day
        )
      }
      hint={
        <span title={`${exact}${day} · ${next.title}`}>
          {next.amount ? `${day} · ${next.title}` : next.title}
        </span>
      }
    />
  )
}

/**
 * The low summary row over «Борги» (StatTile compact, as «Клієнти й проєкти»): what I owe (ink, the row's accent),
 * what I'm owed, what is left to pay this month, the nearest payment. Totals of open debts per currency, never
 * converted: the main currency big, the others in the hint line («+ 3 500 EUR і ще 2», exact sums on hover).
 * `undefined` — loading: the tiles themselves as skeletons, so the list doesn't jump.
 */
export function DebtsSummary({ summary }: { summary: DebtSummary | undefined }): ReactElement {
  if (!summary)
    return (
      <div className="@container">
        <div className={GRID}>
          {[0, 1, 2, 3].map((i) => (
            <StatTileSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  const owe = tileMoney(summary.owe)
  const owed = tileMoney(summary.owed)
  const due = tileMoney(summary.dueThisMonth)
  return (
    <div className="@container">
      <div className={`stagger ${GRID}`}>
        <StatTile
          size="compact"
          tone={owe.main ? 'ink' : 'surface'}
          label="Я винен"
          value={owe.main}
          hint={owe.others}
          empty={owe.main ? undefined : 'Нікому не винні'}
        />
        <StatTile
          size="compact"
          label="Мені винні"
          value={owed.main}
          hint={owed.others}
          empty={owed.main ? undefined : 'Вам ніхто не винен'}
        />
        <StatTile
          size="compact"
          label={`До сплати ${inMonth(currentMonth())}`}
          value={due.main}
          hint={due.others}
          empty={
            due.main ? undefined : moneyEntries(summary.owe).length ? 'Усе сплачено' : 'Нічого'
          }
        />
        <NextTile next={summary.next} />
      </div>
    </div>
  )
}
