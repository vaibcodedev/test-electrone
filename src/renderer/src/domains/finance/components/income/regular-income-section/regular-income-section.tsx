import { memo, useState, type ReactElement } from 'react'
import type { RegularIncomeMonthRow } from '@shared/domain/finance'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { useWindowedRows, WindowSpacer } from '@/components/common/data/window-spacer'
import { Plus } from 'lucide-react'
import { KEEP_PERIOD, useApi, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { MoneyLines } from '@/components/common/data/money-value'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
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
import { sumByCurrency } from '@/lib/format/money'
import { monthName } from '@/lib/format/month'
import { type IncomeEdit } from '../../../model/types'
import { CARD_ACTION_STACK, CARD_TITLE, TABLE_FIRST } from '../../../model/constants'
import { RegularRow } from '../regular-row'

const NO_ROWS: RegularIncomeMonthRow[] = []

/** Visibility classes of the columns, for the spacer rows of a long table. */
const COLUMNS = [
  '',
  '',
  'hidden @lg:table-cell',
  'hidden @2xl:table-cell',
  '',
  'hidden @lg:table-cell'
]

/** About one row of the table, until it is measured. */
const ROW_ESTIMATE = 57

const rowKey = (r: RegularIncomeMonthRow): string => `${r.id}:${r.key}`

/**
 * Regular incomes of the month, one row per occurrence (a weekly one 4–5 times, a daily one every day): expected, and
 * «Отримано» turns each into an income. Folded after the first rows — but never above one still waiting for its tick
 * (due by now, not received): a daily income's today stays in sight.
 */
export const RegularIncomeSection = memo(function RegularIncomeSection({
  month,
  onEdit
}: {
  month: string
  onEdit: (edit: IncomeEdit) => void
}): ReactElement {
  const query = useInPlaceApi('finance', 'regularIncomeMonth', { month }, KEEP_PERIOD)
  const { data: rows } = query
  const { data: all = [] } = useApi('finance', 'regularIncomes')
  const add = (): void => onEdit({ mode: 'regular' })
  const [now] = useState(() => Date.now())
  const waiting = rows ? rows.findLastIndex((r) => !r.incomeId && r.dueAt <= now) + 1 : 0
  const fold = useFold(rows ?? NO_ROWS, Math.max(TABLE_FIRST, waiting))
  const win = useWindowedRows(fold.shown, rowKey, ROW_ESTIMATE)
  const expected = sumByCurrency(rows, (r) => [r.currency, r.amount])
  const received = sumByCurrency(
    rows?.filter((r) => r.incomeId),
    (r) => [r.receivedCurrency ?? r.currency, r.receivedAmount ?? r.amount]
  )
  // Switched off and not received this month: reachable for editing below the table.
  const inactive = all.filter((s) => !s.active && !rows?.some((r) => r.id === s.id))

  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Регулярні доходи на {monthName(month)}</CardTitle>
        {rows && rows.length > 0 && (
          <>
            <CardDescription>
              Позначте «Отримано», коли гроші надійшли: тоді дохід увійде в підсумки місяця.
            </CardDescription>
            <CardAction className={CARD_ACTION_STACK}>
              <Button variant="subtle" size="xs" onClick={add}>
                <Plus /> Додати регулярний
              </Button>
            </CardAction>
          </>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити регулярні доходи" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            text={
              all.some((s) => s.active)
                ? `За ${monthName(month)} регулярних надходжень не очікується`
                : 'Зарплата, аванс, стипендія: додайте один раз — щомісяця, щотижня чи щодня вони чекатимуть позначки «Отримано».'
            }
            action={
              <Button variant="subtle" size="xs" onClick={add}>
                <Plus /> Додати регулярний
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-0 whitespace-nowrap">
                  {/* Narrow card: the column is only as wide as its checkboxes (they carry their own names). */}
                  <span className="@max-lg:sr-only">Отримано</span>
                </TableHead>
                <TableHead>Дохід</TableHead>
                <TableHead className="hidden @lg:table-cell">Надходить</TableHead>
                <TableHead className="hidden @2xl:table-cell">Вид</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="hidden w-28 @lg:table-cell" />
              </TableRow>
            </TableHeader>
            <TableBody ref={win.bodyRef}>
              <WindowSpacer height={win.before} columns={COLUMNS} />
              {win.rows.map(({ item: r, key, measure }) => (
                <RegularRow
                  key={key}
                  row={r}
                  month={month}
                  measure={measure}
                  onEdit={() => onEdit({ mode: 'regular', regular: r })}
                />
              ))}
              <WindowSpacer height={win.after} columns={COLUMNS} />
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Очікується за місяць</TableCell>
                <TableCell className="hidden @lg:table-cell" />
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right">
                  {/* Narrow card: shortened sums (exact in the tooltip) — a full one widened the column past the card. */}
                  <MoneyLines value={expected} className="items-end @max-lg:hidden" />
                  <MoneyLines
                    value={expected}
                    compact
                    emptyLabel="—"
                    className="items-end @lg:hidden"
                  />
                </TableCell>
                <TableCell className="hidden @lg:table-cell" />
              </TableRow>
              <TableRow>
                <TableCell colSpan={2}>Отримано</TableCell>
                <TableCell className="hidden @lg:table-cell" />
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right">
                  <MoneyLines
                    value={received}
                    className="items-end text-muted-foreground @max-lg:hidden"
                    emptyLabel="ще нічого"
                  />
                  <MoneyLines
                    value={received}
                    compact
                    className="items-end text-muted-foreground @lg:hidden"
                    emptyLabel="ще нічого"
                  />
                </TableCell>
                <TableCell className="hidden @lg:table-cell" />
              </TableRow>
            </TableFooter>
          </Table>
        )}
        {fold.foldable && !query.failed && (
          <div className="px-2 pt-1">
            <FoldButton fold={fold} />
          </div>
        )}
        {inactive.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 px-3 text-caption text-muted-foreground">
            Вимкнені:
            {inactive.map((s) => (
              <Button
                key={s.id}
                variant="soft"
                size="xs"
                className="max-w-[24ch]"
                title={s.title}
                onClick={() => onEdit({ mode: 'regular', regular: s })}
              >
                <span className="truncate">{s.title}</span>
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
})
