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
    <div className="col-span-12 grid grid-cols-3 gap-3">
      <StatTile
        label="На руки"
        value={<MoneyLines value={money.net} compact emptyLabel="ще немає надходжень" />}
      />
      <StatTile
        label="Витрати"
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
        <div className="col-span-3 grid grid-cols-2 gap-3">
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
