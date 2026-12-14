import { memo, type ReactElement } from 'react'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { Expense, ExpenseCategory, MoneyByCurrency } from '@shared/domain/finance'
import { KEEP_PERIOD, useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { fmtDayFull, fmtMoney, fmtMoneyShort } from '@/lib/format/format'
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
import { CardState } from '../../card-state'
import { EXPENSE_CATEGORY_LABEL } from '@shared/domain/finance'
import { monthName, monthRange } from '@/lib/format/month'
import { noneInMonth } from '../../../model/month-texts'
import { RecordMenu, rowMenu } from '@/components/common/record-menu'
import { MoneyValue } from '@/components/common/data/money-value'
import { TABLE_FIRST } from '../../../model/constants'
import { BaseMoneyValue } from '@/components/common/data/base-money'
import { RowInBase } from '@/components/common/data/row-in-base'
import { rowsInBase } from '@/lib/format/base-money'
import { hasForeign } from '@shared/domain/finance'

const NO_EXPENSES: Expense[] = []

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
      short: entries.map(([c, v]) => fmtMoneyShort(v, c)).join(' · '),
      exact: entries.map(([c, v]) => fmtMoney(v, c)).join(' · ')
    }
  })
}

export const ExpensesSection = memo(function ExpensesSection({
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
  // Several currencies: one sum in the base, each expense at the rate of its day (the breakdown in its tooltip).
  const inBase = rowsInBase(rows)
  const fold = useFold(rows ?? NO_EXPENSES, TABLE_FIRST)

  return (
    <Card className="@container">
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
                  className="h-auto min-h-7 flex-wrap justify-start gap-x-2 px-3 whitespace-normal"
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
                  <TableHead className="hidden @lg:table-cell">Дата</TableHead>
                  <TableHead>На що</TableHead>
                  <TableHead className="hidden @2xl:table-cell">Категорія</TableHead>
                  <TableHead className="text-right">Сума</TableHead>
                  <TableHead className="hidden w-20 @lg:table-cell" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {fold.shown.map((e) => {
                  const actions = e.debtId ? (
                    <div className="flex justify-end">
                      <IconAction
                        label="Відкрити борг — змінюється там"
                        onClick={() => navigate(`/finance/debts?open=${e.debtId}`)}
                      >
                        <ArrowUpRight />
                      </IconAction>
                    </div>
                  ) : (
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
                  )
                  return e.debtId ? (
                    // Interest of a debt: derived from its history, changed only there (never counted twice).
                    <TableRow key={e.id}>
                      <TableCell className="hidden whitespace-nowrap text-muted-foreground tabular-nums @lg:table-cell">
                        {fmtDayFull(e.at)}
                      </TableCell>
                      <TableCell className="w-full max-w-0 font-medium">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="min-w-0 truncate @max-lg:basis-full" title={e.title}>
                            {e.title}
                          </span>
                          <Badge variant="soft">борг</Badge>
                          <span className="text-caption font-normal text-muted-foreground tabular-nums @lg:hidden">
                            {fmtDayFull(e.at)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground @2xl:table-cell">
                        {EXPENSE_CATEGORY_LABEL[e.category]}
                      </TableCell>
                      <TableCell className="text-right tabular-nums @lg:whitespace-nowrap">
                        <span className="@max-lg:hidden">{fmtMoney(e.amount, e.currency)}</span>
                        <span className="@lg:hidden">
                          <MoneyValue amount={e.amount} currency={e.currency} />
                        </span>
                        <RowInBase row={e.inBase} currency={e.currency} />
                        <div className="@lg:hidden">{actions}</div>
                      </TableCell>
                      <TableCell className="hidden @lg:table-cell">{actions}</TableCell>
                    </TableRow>
                  ) : (
                    <RecordMenu
                      asChild
                      key={e.id}
                      def={rowMenu}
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
                        <TableCell className="hidden whitespace-nowrap text-muted-foreground tabular-nums @lg:table-cell">
                          {fmtDayFull(e.at)}
                        </TableCell>
                        <TableCell className="w-full max-w-0 font-medium">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="min-w-0 truncate @max-lg:basis-full" title={e.title}>
                              {e.title}
                            </span>
                            {e.subscriptionId && <Badge variant="soft">регулярний</Badge>}
                            <span className="text-caption font-normal text-muted-foreground tabular-nums @lg:hidden">
                              {fmtDayFull(e.at)}
                            </span>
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
                        <TableCell className="hidden text-muted-foreground @2xl:table-cell">
                          {EXPENSE_CATEGORY_LABEL[e.category]}
                        </TableCell>
                        <TableCell className="text-right tabular-nums @lg:whitespace-nowrap">
                          <span className="@max-lg:hidden">{fmtMoney(e.amount, e.currency)}</span>
                          <span className="@lg:hidden">
                            <MoneyValue amount={e.amount} currency={e.currency} />
                          </span>
                          <RowInBase row={e.inBase} currency={e.currency} />
                          <div className="@lg:hidden">{actions}</div>
                        </TableCell>
                        <TableCell className="hidden @lg:table-cell">{actions}</TableCell>
                      </TableRow>
                    </RecordMenu>
                  )
                })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Разом</TableCell>
                  <TableCell className="hidden @lg:table-cell" />
                  <TableCell className="hidden @2xl:table-cell" />
                  <TableCell className="text-right font-semibold">
                    {inBase && hasForeign(inBase) ? (
                      <BaseMoneyValue money={inBase} className="items-end" />
                    ) : (
                      <>
                        <MoneyLines value={total} className="items-end @max-lg:hidden" />
                        <MoneyLines
                          value={total}
                          compact
                          emptyLabel="—"
                          className="items-end @lg:hidden"
                        />
                      </>
                    )}
                  </TableCell>
                  <TableCell className="hidden @lg:table-cell" />
                </TableRow>
              </TableFooter>
            </Table>
          </>
        )}
        {fold.foldable && !query.failed && (
          <div className="px-2 pt-1">
            <FoldButton fold={fold} />
          </div>
        )}
      </CardContent>
    </Card>
  )
})
