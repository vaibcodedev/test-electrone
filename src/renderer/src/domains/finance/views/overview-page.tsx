import type { ReactElement } from 'react'
import { CircleAlert } from 'lucide-react'
import { KEEP_PERIOD, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { fmtMoney, plural } from '@/lib/format/format'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { BodySkeleton } from '@/components/common/feedback/page-skeleton'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { MonthSwitcher } from '../components/month-switcher'
import { MoneyStatTile } from '../components/money-stat-tile'
import { moneyEntries } from '@/lib/format/money'
import { isEmptyBase } from '@shared/domain/finance'
import { defaultDayIn } from '@/lib/format/month'
import { useMonth } from '@/hooks/nav/use-month-param'
import { noneInTile } from '../model/month-texts'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { useOverviewReady } from '../hooks/use-month-sections'
import { YearChart } from '../components/overview/year-chart'
import { ExpensesByCategory } from '../components/overview/expenses-by-category'
import { PlatformBalances } from '../components/overview/platform-balances'
import { UnpaidSubscriptions } from '../components/overview/unpaid-subscriptions'
import { LivingOverview } from '../components/living/living-overview'
import { DebtsOverview } from '../debts/components/debts-overview'
import { PlansOverview } from '../plans/components/plans-overview'
import { SubscriptionDialog } from '../components/dialogs/subscription-dialog'
import { ExpenseDialog } from '../components/dialogs/expense-dialog'

type AddKind = 'subscription' | 'expense'

/** What «Витрати» include beside the expenses themselves: bid credits (with their sums) and withdrawal fees. */
function spentHint(credits: string[], withdrawalFees: boolean): string {
  const parts = [
    credits.length ? `конектами (${credits.join(', ')})` : null,
    withdrawalFees ? 'комісіями за виведення' : null
  ].filter(Boolean)
  return parts.length ? `включно з ${parts.join(' і ')}` : 'регулярні платежі й разові'
}

/**
 * Five tiles without holes: one column on a narrow page (two cut the sums), 2 columns from 24rem (the last
 * tile spans the row), then 3 + 2 on a 6-column grid, then one row.
 */
const TILE_GRID = 'stagger grid grid-cols-1 gap-3 @sm:grid-cols-2 @2xl:grid-cols-6 @5xl:grid-cols-5'
const TILE_SPANS = [
  '@2xl:col-span-2 @5xl:col-span-1',
  '@2xl:col-span-2 @5xl:col-span-1',
  '@2xl:col-span-2 @5xl:col-span-1',
  '@2xl:col-span-3 @5xl:col-span-1',
  '@sm:col-span-2 @2xl:col-span-3 @5xl:col-span-1'
]

export function FinanceOverviewPage(): ReactElement {
  const [month, setMonth] = useMonth()
  const query = useInPlaceApi('finance', 'month', { month }, KEEP_PERIOD)
  const { data: report } = query
  // The cards' heights follow their data: they all come together, after the route's skeleton (blocks of the usual
  // page, or of an empty one — the menu's counts know). A card that came later pushed the ones under it.
  const ready = useOverviewReady(month)
  // Empty cards add records right here instead of sending you to another tab.
  const add = useEditDialog<AddKind>()
  const subsLeft = report ? report.subscriptionsDue - report.subscriptionsPaid : 0
  const incomeLeft = report ? report.regularIncomeDue - report.regularIncomeReceived : 0
  // Every tile is one number in the base currency, each amount at the rate of its day (convert.ts); the breakdown
  // by currency is in its tooltip. Received: contracts before the platform fee + every other income (salary, a gift…).
  const inBase = report?.inBase
  const hasOther = moneyEntries(report?.otherIncome).length > 0
  const credits = moneyEntries(report?.creditPurchases)
  const withdrawalFees = moneyEntries(report?.withdrawalFees).length > 0
  // Profit exactly 0 while money moved: say «у нуль», not «no payments» next to tiles that show sums.
  // «Витрати» are one rule with the year chart and «Підсумки тижня»: expenses + bid credits + withdrawal fees.
  const anyMoney = !isEmptyBase(inBase?.income) || !isEmptyBase(inBase?.spent)

  return (
    <Page>
      <PageHeader
        title="Фінанси"
        // No subtitle (as on every tab of the hub but over an empty base): a line on some tabs and not on others made
        // the tabs jump by its height. What it said lives in the cards below.
        actions={<MonthSwitcher month={month} onChange={setMonth} />}
      >
        <HubTabs hub="finance" />
      </PageHeader>
      {/* Tabs of the finance hub share the shell key (handle.hub), so only the body fades in on a tab switch. */}
      <PageBody className="animate-page">
        {/* Container queries, not the window: the grid follows the space the page really has. */}
        <div className="@container flex flex-col gap-3">
          {query.failed ? (
            <LoadError title="Не вдалося завантажити фінанси" onRetry={query.retry} />
          ) : !ready || !report ? (
            <BodySkeleton kind="overview" />
          ) : (
            <>
              <div className={TILE_GRID}>
                <MoneyStatTile
                  className={TILE_SPANS[0]}
                  label="Отримано"
                  base={report.inBase.received}
                  empty={noneInTile(month, 'надходжень')}
                  hint={hasOther ? 'контракти й інші доходи' : 'оплати за контрактами'}
                  warning={
                    incomeLeft > 0 ? (
                      <span className="inline-flex items-start gap-1.5 font-medium text-foreground">
                        <CircleAlert className="mt-0.5 size-4 shrink-0" />
                        {`${incomeLeft} ${plural(incomeLeft, ['дохід', 'доходи', 'доходів'])} ще не позначено`}
                      </span>
                    ) : undefined
                  }
                />
                <MoneyStatTile
                  className={TILE_SPANS[1]}
                  label="Комісії платформ"
                  base={report.inBase.fees}
                  empty="без комісій"
                />
                <MoneyStatTile
                  className={TILE_SPANS[2]}
                  label="На руки"
                  base={report.inBase.income}
                  empty="нічого не надійшло"
                  hint="після комісій"
                />
                <MoneyStatTile
                  className={TILE_SPANS[3]}
                  label="Витрати"
                  base={report.inBase.spent}
                  empty={noneInTile(month, 'витрат')}
                  hint={spentHint(
                    credits.map(([c, v]) => fmtMoney(v, c)),
                    withdrawalFees
                  )}
                />
                <MoneyStatTile
                  className={TILE_SPANS[4]}
                  tone="ink"
                  label="Прибуток"
                  base={report.inBase.profit}
                  empty={
                    anyMoney
                      ? 'у нуль: доходи дорівнюють витратам'
                      : noneInTile(month, 'оплат і витрат')
                  }
                  hint="на руки − витрати"
                  warning={
                    subsLeft > 0 ? (
                      // Text, not a warn badge: on ink only ink-* tokens keep the contrast (dark theme).
                      <span className="inline-flex items-start gap-1.5 font-medium text-ink-foreground">
                        <CircleAlert className="mt-0.5 size-4 shrink-0" />
                        {`${subsLeft} ${plural(subsLeft, ['платіж', 'платежі', 'платежів'])} не позначено`}
                      </span>
                    ) : undefined
                  }
                />
              </div>
              <YearChart month={month} />
              {/* Cards of a row are as tall as the tallest one (uneven empty cards read as a broken row). Two across,
              the third one takes the whole second row instead of leaving half of it empty. */}
              <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
                <UnpaidSubscriptions month={month} onAdd={() => add.openWith('subscription')} />
                <PlatformBalances month={month} />
                <ExpensesByCategory
                  className="@2xl:col-span-2 @4xl:col-span-1"
                  month={month}
                  rows={report?.inBase.byCategory}
                  onAdd={() => add.openWith('expense')}
                />
                {/* Only while open debts exist; a full row. */}
                <DebtsOverview className="@2xl:col-span-2 @4xl:col-span-3" />
                {/* Only while plans exist: this month against each plan; a full row. */}
                <PlansOverview className="@2xl:col-span-2 @4xl:col-span-3" />
                {/* Only once a limit exists; a full row under the three cards. */}
                <LivingOverview className="@2xl:col-span-2 @4xl:col-span-3" month={month} />
              </div>
            </>
          )}
        </div>
      </PageBody>
      {add.editing === 'subscription' && (
        <SubscriptionDialog
          key={add.key}
          open={add.open}
          onOpenChange={add.setOpen}
          month={month}
        />
      )}
      {add.editing === 'expense' && (
        <ExpenseDialog
          key={add.key}
          open={add.open}
          onOpenChange={add.setOpen}
          defaultAt={defaultDayIn(month)}
        />
      )}
    </Page>
  )
}
