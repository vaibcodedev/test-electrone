import type { ReactElement } from 'react'
import { ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { Expense, ExpenseCategory, MoneyByCurrency } from '@shared/domain/finance'
import { KEEP_PERIOD, useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { fmtDayFull, fmtMoney, fmtMoneyCompact } from '@/lib/format/format'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { MoneyLines } from '@/components/common/data/money-value'
import { moneyEntries, addMoney, sumByCurrency } from '@/lib/format/money'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { CardState } from '../components/card-state'
import { FinanceNav } from '../components/finance-nav'
import { MonthSwitcher } from '../components/month-switcher'
import { ExpenseDialog } from '../components/dialogs/expense-dialog'
import { SubscriptionsSection } from '../components/subscriptions/subscriptions-section'
import { LivingSection } from '../components/living/living-section'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { defaultDayIn, monthName, monthRange } from '@/lib/format/month'
import { useMonth } from '@/hooks/nav/use-month-param'
import { noneInMonth } from '../model/month-texts'
import { useEditDialog } from '../hooks/use-edit-dialog'
import { RecordMenu } from '@/components/common/record-menu'
import { financeRowMenu } from '../model/menu'

/**
 * Category badges in one pass over the table rows, not the server's expensesByCategory: that one also
 * counts connects. One line in the badge (compact), exact sums on hover: the table has the full ones.
 */
function categoryTotals(
  rows: readonly Expense[]
): { label: string; short: string; exact: string }[] {
  const byCat = new Map<ExpenseCategory, MoneyByCurrency>()
  for (const e of rows)
    byCat.set(e.category, addMoney(byCat.get(e.category), { [e.currency]: e.amount }))
  return [...byCat].map(([cat, m]) => {
    const entries = moneyEntries(m)
    return {
      label: EXPENSE_CATEGORY_LABEL[cat],
      short: entries.map(([c, v]) => fmtMoneyCompact(v, c)).join(' · '),
      exact: entries.map(([c, v]) => fmtMoney(v, c)).join(' · ')
    }
  })
}

function ExpensesSection({
  month,
  onAdd,
  onEdit
}: {
  month: string
  onAdd: () => void
  onEdit: (e: Expense) => void
}): ReactElement {
  const [from, to] = monthRange(month)
  const query = useInPlaceApi('finance', 'expenses', { from, to }, KEEP_PERIOD)
  const { data: rows } = query
  const remove = useApiMutation('finance', 'removeExpense', { successMessage: 'Витрату видалено' })
  const navigate = useNavigate()

  const total = sumByCurrency(rows, (e) => [e.currency, e.amount])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-heading text-foreground">
          Витрати за {monthName(month)}
        </CardTitle>
        <CardDescription>
          Оплачені регулярні платежі, записи «На життя» й відсотки за боргами потрапляють сюди
          автоматично. Купівлі конектів рахуються окремо на сторінці платформи.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити витрати" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            text={noneInMonth(month, 'витрат')}
            action={
              <Button variant="subtle" size="xs" onClick={onAdd}>
                <Plus /> Додати витрату
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-2 px-3">
              {categoryTotals(rows).map((c) => (
                <Badge
                  key={c.label}
                  variant="soft"
                  className="h-7 gap-2 px-3"
                  title={`${c.label}: ${c.exact}`}
                >
                  {c.label}
                  <span className="font-semibold tabular-nums">{c.short}</span>
                </Badge>
              ))}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Дата</TableHead>
                  <TableHead>На що</TableHead>
                  <TableHead>Категорія</TableHead>
                  <TableHead className="text-right">Сума</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) =>
                  e.debtId ? (
                    // Interest of a debt: derived from its history, changed only there (never counted twice).
                    <TableRow key={e.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                        {fmtDayFull(e.at)}
                      </TableCell>
                      <TableCell className="w-full max-w-0 font-medium">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate" title={e.title}>
                            {e.title}
                          </span>
                          <Badge variant="soft">борг</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {EXPENSE_CATEGORY_LABEL[e.category]}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {fmtMoney(e.amount, e.currency)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <IconAction
                            label="Відкрити борг — змінюється там"
                            onClick={() => navigate(`/finance/debts?open=${e.debtId}`)}
                          >
                            <ArrowUpRight />
                          </IconAction>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    <RecordMenu
                      asChild
                      key={e.id}
                      def={financeRowMenu}
                      record={e}
                      ctx={{
                        onEdit: () => onEdit(e),
                        onRemove: () => remove.mutate(e.id),
                        removeConfirm: {
                          title: 'Видалити витрату?',
                          description: `«${e.title}» буде видалено без можливості відновлення.`,
                          confirmLabel: 'Видалити'
                        }
                      }}
                    >
                      <TableRow>
                        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                          {fmtDayFull(e.at)}
                        </TableCell>
                        <TableCell className="w-full max-w-0 font-medium">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate" title={e.title}>
                              {e.title}
                            </span>
                            {e.subscriptionId && <Badge variant="soft">регулярний</Badge>}
                          </div>
                          {e.note && (
                            <div
                              className="truncate text-caption font-normal text-muted-foreground"
                              title={e.note}
                            >
                              {e.note}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {EXPENSE_CATEGORY_LABEL[e.category]}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmtMoney(e.amount, e.currency)}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <IconAction label="Змінити" onClick={() => onEdit(e)}>
                              <Pencil />
                            </IconAction>
                            <Confirm
                              title="Видалити витрату?"
                              description={`«${e.title}» буде видалено без можливості відновлення.`}
                              onConfirm={() => remove.mutate(e.id)}
                            >
                              <IconAction
                                label="Видалити витрату"
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 />
                              </IconAction>
                            </Confirm>
                          </div>
                        </TableCell>
                      </TableRow>
                    </RecordMenu>
                  )
                )}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={3}>Разом</TableCell>
                  <TableCell className="text-right font-semibold">
                    <MoneyLines value={total} className="items-end" />
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  )
}

export function ExpensesPage(): ReactElement {
  const [month, setMonth] = useMonth()
  const expense = useEditDialog<Expense>()
  return (
    <Page>
      <PageHeader
        title="Витрати"
        subtitle="Регулярні платежі позначаються помісячно, на життя — ліміт за категоріями, разові витрати — окремо."
        actions={
          <>
            <MonthSwitcher month={month} onChange={setMonth} />
            <Button variant="lime" onClick={() => expense.openWith(null)}>
              <Plus /> Додати витрату
            </Button>
          </>
        }
      >
        <FinanceNav />
      </PageHeader>
      {/* Tabs of the finance hub share the shell key (handle.hub), so only the body fades in on a tab switch. */}
      <PageBody className="animate-page">
        <div className="flex flex-col gap-3">
          <SubscriptionsSection month={month} />
          <LivingSection month={month} />
          <ExpensesSection
            month={month}
            onAdd={() => expense.openWith(null)}
            onEdit={expense.openWith}
          />
        </div>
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
