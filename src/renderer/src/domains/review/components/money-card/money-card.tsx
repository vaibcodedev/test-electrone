import type { ReactElement } from 'react'
import type { WeekSnapshot } from '@shared/domain/review'
import { moneyEntries } from '@/lib/format/money'
import { MoneyLines } from '@/components/common/data/money-value'
import { StatTile } from '@/components/common/data/stat-tile'

export function MoneyCard({ money }: { money: WeekSnapshot['money'] }): ReactElement {
  // Put aside for plans and debts repaid: money moved, never an expense (absent in snapshots of older versions).
  const saved = moneyEntries(money.saved).length > 0
  const repaid = moneyEntries(money.repaid).length > 0
  return (
    // Steps of the page grid: one tile a row on a narrow page, three from 36rem.
    <div className="col-span-12 grid grid-cols-1 gap-3 @xl/page-grid:grid-cols-3">
      <StatTile
        label="На руки"
        value={<MoneyLines value={money.net} compact emptyLabel="ще немає надходжень" />}
      />
      <StatTile
        label="Витрати"
        hint="з конектами й комісіями за виведення"
        value={<MoneyLines value={money.expenses} compact emptyLabel="ще немає витрат" />}
      />
      <StatTile
        label="Прибуток за тиждень"
        tone="ink"
        value={
          <MoneyLines value={money.profit} compact tone="ink" emptyLabel="ще немає прибутку" />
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
