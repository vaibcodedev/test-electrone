import type { ReactElement } from 'react'
import type { WeekSnapshot } from '@shared/domain/review'
import { moneyEntries } from '@/lib/format/money'
import { MoneyLines } from '@/components/common/data/money-value'
import { StatTile } from '@/components/common/data/stat-tile'
import { BaseMoneyValue } from '@/components/common/data/base-money'
import { isEmptyBase, type BaseMoney } from '@shared/domain/finance'

/** One number in the base currency (snapshots of this version), or one line per currency (older ones). */
function Sum({
  base,
  byCurrency,
  empty,
  tone = 'surface'
}: {
  base: BaseMoney | undefined
  byCurrency: WeekSnapshot['money']['net']
  empty: string
  tone?: 'surface' | 'ink'
}): ReactElement {
  if (base && !isEmptyBase(base))
    return <BaseMoneyValue money={base} tone={tone} className="text-stat-sm leading-tight" />
  return <MoneyLines value={base ? {} : byCurrency} compact tone={tone} emptyLabel={empty} />
}

export function MoneyCard({ money }: { money: WeekSnapshot['money'] }): ReactElement {
  // Put aside for plans and debts repaid: money moved, never an expense (absent in snapshots of older versions).
  const saved = moneyEntries(money.saved).length > 0
  const repaid = moneyEntries(money.repaid).length > 0
  return (
    // Steps of the page grid: one tile a row on a narrow page, three from 36rem.
    <div className="col-span-12 grid grid-cols-1 gap-3 @xl/page-grid:grid-cols-3">
      <StatTile
        label="На руки"
        value={
          <Sum base={money.inBase?.income} byCurrency={money.net} empty="ще немає надходжень" />
        }
      />
      <StatTile
        label="Витрати"
        hint="з конектами й комісіями за виведення"
        value={
          <Sum base={money.inBase?.spent} byCurrency={money.expenses} empty="ще немає витрат" />
        }
      />
      <StatTile
        label="Прибуток за тиждень"
        tone="ink"
        value={
          <Sum
            base={money.inBase?.profit}
            byCurrency={money.profit}
            tone="ink"
            empty="ще немає прибутку"
          />
        }
      />
      {(saved || repaid) && (
        <div className="grid grid-cols-1 gap-3 @xl/page-grid:col-span-3 @xl/page-grid:grid-cols-2">
          <StatTile
            label="Відкладено на фінплани"
            hint="не витрата"
            value={<MoneyLines value={money.saved ?? {}} compact emptyLabel="нічого" />}
          />
          <StatTile
            label="Погашено боргів"
            hint="без відсотків — вони у витратах"
            value={<MoneyLines value={money.repaid ?? {}} compact emptyLabel="нічого" />}
          />
        </div>
      )}
    </div>
  )
}
