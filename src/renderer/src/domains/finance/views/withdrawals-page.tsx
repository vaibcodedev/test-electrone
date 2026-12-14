import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { Withdrawal } from '@shared/domain/finance'
import { emptyBaseOptions, KEEP_PERIOD, useApi, useApiMutation, useInPlaceApi } from '@/api/query'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { TitleCount } from '@/components/common/data/title-count'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { MonthSwitcher } from '../components/month-switcher'
import { WithdrawalsSummary } from '../components/withdrawals-summary'
import { WithdrawalsTable } from '../components/withdrawals-table'
import { WithdrawalDialog } from '../components/dialogs/withdrawal-dialog'
import { sumByCurrency } from '@/lib/format/money'
import { defaultDayIn, monthRange } from '@/lib/format/month'
import { useMonth } from '@/hooks/nav/use-month-param'
import { noneInMonth } from '../model/month-texts'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { useDelayedData } from '@/hooks/ui/use-skeleton'

export function WithdrawalsPage(): ReactElement {
  const [month, setMonth] = useMonth()
  const [from, to] = monthRange(month)
  // No withdrawals at all (the menu's counts): the month's empty state at once, no skeleton.
  const none = useRouteBaseEmpty()
  const query = useInPlaceApi(
    'finance',
    'withdrawals',
    { from, to },
    none ? emptyBaseOptions(true) : KEEP_PERIOD
  )
  const rows = useDelayedData(query.data)
  const { data: platformList = [] } = useApi('platforms', 'list', { includeArchived: true })
  const remove = useApiMutation('finance', 'removeWithdrawal', {
    successMessage: 'Виплату видалено'
  })
  const dialog = useEditDialog<Withdrawal>()
  const platformName = new Map(platformList.map((p) => [p.id, p.name]))

  const totals = {
    amount: sumByCurrency(rows, (w) => [w.currency, w.amount]),
    fee: sumByCurrency(rows, (w) => [w.currency, w.fee]),
    received: sumByCurrency(rows, (w) => [w.receivedCurrency, w.received])
  }

  return (
    <Page>
      <PageHeader
        title={
          rows?.length ? (
            <>
              Виплати з платформ
              {/* The month's count beside the title, as on «Клієнти й проєкти». */}
              <TitleCount n={rows.length} forms={['виплата', 'виплати', 'виплат']} />
            </>
          ) : (
            'Виплати з платформ'
          )
        }
        // No subtitle: the tiles and the table say what the page is, an empty month says it in its hint — a line that
        // came and went with the month made the page jump.
        actions={
          <>
            <MonthSwitcher month={month} onChange={setMonth} />
            <Button variant="lime" onClick={() => dialog.openWith(null)}>
              <Plus /> Додати виплату
            </Button>
          </>
        }
      >
        <HubTabs hub="finance" />
      </PageHeader>
      {/* Tabs of the finance hub share the shell key (handle.hub), so only the body fades in on a tab switch. */}
      <PageBody className="animate-page">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити виплати" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="h-64 rounded-3xl" />
        ) : rows.length === 0 ? (
          <EmptyState
            illustration="money"
            title={noneInMonth(month, 'виплат')}
            hint="Запишіть виплату, щоб бачити, скільки грошей ще лежить на платформі й скільки з’їли комісії та курс."
            cta={{ label: 'Додати виплату', icon: Plus, onClick: () => dialog.openWith(null) }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <WithdrawalsSummary count={rows.length} {...totals} />
            <WithdrawalsTable
              rows={rows}
              totals={totals}
              platformName={platformName}
              onEdit={dialog.openWith}
              onRemove={(id) => remove.mutate(id)}
            />
          </div>
        )}
      </PageBody>
      <WithdrawalDialog
        key={dialog.key}
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        withdrawal={dialog.editing}
        defaultAt={defaultDayIn(month)}
      />
    </Page>
  )
}
