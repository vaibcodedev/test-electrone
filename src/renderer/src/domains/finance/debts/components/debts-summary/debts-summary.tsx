import { memo, type ReactElement } from 'react'
import type { DebtSummary } from '@shared/domain/debts'
import { fmtDay, fmtMoney } from '@/lib/format/format'
import { currentMonth, inMonth } from '@/lib/format/month'
import { moneyEntries } from '@/lib/format/money'
import { MoneyValue, tileMoney } from '@/components/common/data/money-value'
import { StatTile, StatTileRow, StatTileSkeleton } from '@/components/common/data/stat-tile'

const GRID = '@sm:grid-cols-2 @3xl:grid-cols-4'

/** «Найближчий платіж»: the sum big (the date when there is no sum), then «дата · борг» — the name ends with «…». */
function NextTile({ next }: { next: DebtSummary['next'] }): ReactElement {
  if (!next)
    return <StatTile size="compact" label="Найближчий платіж" value={null} empty="платежів немає" />
  const day = fmtDay(next.at)
  const exact = next.amount ? `≈ ${fmtMoney(next.amount, next.currency)} · ` : ''
  return (
    <StatTile
      size="compact"
      // Said by the label: a badge took the hint line and left «…» of the debt's name.
      label={next.overdue ? <span className="text-warn">Прострочено</span> : 'Найближчий платіж'}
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
 * `undefined` — loading: the tiles themselves as skeletons, so the list doesn't jump. Memo: opening a debt leaves it as
 * it was.
 */
export const DebtsSummary = memo(function DebtsSummary({
  summary
}: {
  summary: DebtSummary | undefined
}): ReactElement {
  if (!summary)
    return (
      <StatTileRow className={GRID}>
        {[0, 1, 2, 3].map((i) => (
          <StatTileSkeleton key={i} />
        ))}
      </StatTileRow>
    )
  const owe = tileMoney(summary.owe)
  const owed = tileMoney(summary.owed)
  const due = tileMoney(summary.dueThisMonth)
  return (
    <StatTileRow className={`stagger ${GRID}`}>
      <StatTile
        size="compact"
        tone={owe.main ? 'ink' : 'surface'}
        label="Я винен"
        value={owe.main}
        hint={owe.others}
        empty={owe.main ? undefined : 'нікому не винні'}
      />
      <StatTile
        size="compact"
        label="Мені винні"
        value={owed.main}
        hint={owed.others}
        empty={owed.main ? undefined : 'вам ніхто не винен'}
      />
      <StatTile
        size="compact"
        label={`До сплати ${inMonth(currentMonth())}`}
        value={due.main}
        hint={due.others}
        empty={due.main ? undefined : moneyEntries(summary.owe).length ? 'усе сплачено' : 'нічого'}
      />
      <NextTile next={summary.next} />
    </StatTileRow>
  )
})
