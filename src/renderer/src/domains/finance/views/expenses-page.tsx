import { useCallback, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import type { Expense } from '@shared/domain/finance'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { Button } from '@/components/ui/button'
import { HubTabs } from '@/components/layouts/hub-tabs'
import { BodySkeleton } from '@/components/common/feedback/page-skeleton'
import { useMonthSectionsReady } from '../hooks/use-month-sections'
import { MonthSwitcher } from '../components/month-switcher'
import { ExpenseDialog } from '../components/dialogs/expense-dialog'
import { SubscriptionsSection } from '../components/subscriptions/subscriptions-section'
import { LivingSection } from '../components/living/living-section'
import { defaultDayIn } from '@/lib/format/month'
import { useMonth } from '@/hooks/nav/use-month-param'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { ExpensesSection } from '../components/expenses/expenses-section'

export function ExpensesPage(): ReactElement {
  const [month, setMonth] = useMonth()
  const expense = useEditDialog<Expense>()
  const { openWith } = expense
  const ready = useMonthSectionsReady('expenses', month)
  // Stable: the memoised table doesn't re-render when the dialog opens or closes.
  const addExpense = useCallback(() => openWith(null), [openWith])
  return (
    <Page>
      <PageHeader
        title="Витрати"
        // No subtitle (as on every tab of the hub but over an empty base): a line on some tabs and not on others made
        // the tabs jump by its height. What it said lives in the cards below.
        actions={
          <>
            <MonthSwitcher month={month} onChange={setMonth} />
            <Button variant="lime" onClick={() => expense.openWith(null)}>
              <Plus /> Додати витрату
            </Button>
          </>
        }
      >
        <HubTabs hub="finance" />
      </PageHeader>
      {/* Tabs of the finance hub share the shell key (handle.hub), so only the body fades in on a tab switch. */}
      <PageBody className="animate-page">
        {/* The cards come together, at their real heights: one loading after another pushed the next ones down. */}
        {ready ? (
          <div className="flex flex-col gap-3">
            <SubscriptionsSection month={month} />
            <LivingSection month={month} />
            <ExpensesSection month={month} onAdd={addExpense} onEdit={expense.openWith} />
          </div>
        ) : (
          <BodySkeleton kind="overview" />
        )}
      </PageBody>
      <ExpenseDialog
        key={expense.key}
        open={expense.open}
        onOpenChange={expense.setOpen}
        expense={expense.editing}
        defaultAt={defaultDayIn(month)}
      />
    </Page>
  )
}
