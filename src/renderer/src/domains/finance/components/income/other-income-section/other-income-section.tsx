import { memo, type ReactElement } from 'react'
import type { Income } from '@shared/domain/finance'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { useWindowedRows, WindowSpacer } from '@/components/common/data/window-spacer'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { KEEP_PERIOD, useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { fmtDayFull, fmtMoney } from '@/lib/format/format'
import { MoneyLines, MoneyValue } from '@/components/common/data/money-value'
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
import { RecordMenu, rowMenu } from '@/components/common/record-menu'
import { CardState } from '../../card-state'
import { INCOME_KIND_LABEL } from '@shared/domain/finance'
import { sumByCurrency } from '@/lib/format/money'
import { BaseMoneyValue } from '@/components/common/data/base-money'
import { RowInBase } from '@/components/common/data/row-in-base'
import { rowsInBase } from '@/lib/format/base-money'
import { hasForeign } from '@shared/domain/finance'
import { monthName, monthRange } from '@/lib/format/month'
import { noneInMonth } from '../../../model/month-texts'
import { type IncomeEdit } from '../../../model/types'
import { CARD_TITLE, TABLE_FIRST } from '../../../model/constants'

const NO_INCOMES: Income[] = []

/** Visibility classes of the columns, for the spacer rows of a long table. */
const COLUMNS = ['hidden @lg:table-cell', '', 'hidden @2xl:table-cell', '', 'hidden @lg:table-cell']

/** About one row of the table, until it is measured. */
const ROW_ESTIMATE = 57

const rowKey = (r: Income): string => r.id

const removeIncomeText = (title: string): string =>
  `«${title}» буде видалено без можливості відновлення.`

/** Incomes of the month besides contracts: one-off and the regular ones already received (newest first, folded). */
export const OtherIncomeSection = memo(function OtherIncomeSection({
  month,
  onEdit
}: {
  month: string
  onEdit: (edit: IncomeEdit) => void
}): ReactElement {
  const [from, to] = monthRange(month)
  const query = useInPlaceApi('finance', 'incomes', { from, to }, KEEP_PERIOD)
  const { data: rows } = query
  const remove = useApiMutation('finance', 'removeIncome', { successMessage: 'Дохід видалено' })
  const total = sumByCurrency(rows, (r) => [r.currency, r.amount])
  // Several currencies: one sum in the base, each income at the rate of its day (the breakdown in its tooltip).
  const inBase = rowsInBase(rows)
  const fold = useFold(rows ?? NO_INCOMES, TABLE_FIRST)
  const win = useWindowedRows(fold.shown, rowKey, ROW_ESTIMATE)
  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Інші доходи за {monthName(month)}</CardTitle>
        {rows && rows.length > 0 && (
          <CardDescription>
            Разові надходження й отримані регулярні (зарплата, підробіток, подарунки, продажі) —
            усе, крім оплат за контрактами.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити доходи" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            text={noneInMonth(month, 'інших доходів')}
            action={
              <Button variant="subtle" size="xs" onClick={() => onEdit({ mode: 'once' })}>
                <Plus /> Додати дохід
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="hidden @lg:table-cell">Дата</TableHead>
                <TableHead>Дохід</TableHead>
                <TableHead className="hidden @2xl:table-cell">Вид</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="hidden w-20 @lg:table-cell" />
              </TableRow>
            </TableHeader>
            <TableBody ref={win.bodyRef}>
              <WindowSpacer height={win.before} columns={COLUMNS} />
              {win.rows.map(({ item: r, measure }) => {
                // Beside the amount (wide card) or under it (narrow): drawn where the card has room for it.
                const actions = (
                  <div className="flex justify-end">
                    <IconAction label="Змінити" onClick={() => onEdit({ mode: 'once', income: r })}>
                      <Pencil />
                    </IconAction>
                    <Confirm
                      title="Видалити дохід?"
                      description={removeIncomeText(r.title)}
                      onConfirm={() => remove.mutate(r.id)}
                    >
                      <IconAction
                        label="Видалити дохід"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </IconAction>
                    </Confirm>
                  </div>
                )
                return (
                  <RecordMenu
                    asChild
                    key={r.id}
                    def={rowMenu}
                    record={r}
                    ctx={{
                      onEdit: () => onEdit({ mode: 'once', income: r }),
                      onRemove: () => remove.mutate(r.id),
                      removeConfirm: {
                        title: 'Видалити дохід?',
                        description: removeIncomeText(r.title),
                        confirmLabel: 'Видалити'
                      }
                    }}
                  >
                    <TableRow {...measure}>
                      <TableCell className="hidden whitespace-nowrap text-muted-foreground tabular-nums @lg:table-cell">
                        {fmtDayFull(r.at)}
                      </TableCell>
                      <TableCell className="w-full max-w-0 font-medium">
                        {/* Narrow card: the title takes its line, the badge and the date go under it (never cut). */}
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="min-w-0 truncate @max-lg:basis-full" title={r.title}>
                            {r.title}
                          </span>
                          {r.regularId && <Badge variant="soft">регулярний</Badge>}
                          <span className="text-caption font-normal text-muted-foreground tabular-nums @lg:hidden">
                            {fmtDayFull(r.at)}
                          </span>
                        </div>
                        {r.note && (
                          <div
                            className="truncate text-caption font-normal text-muted-foreground"
                            title={r.note}
                          >
                            {r.note}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground @2xl:table-cell">
                        {INCOME_KIND_LABEL[r.kind]}
                      </TableCell>
                      <TableCell className="text-right tabular-nums @lg:whitespace-nowrap">
                        {/* Narrow card: a big sum shortened («100 млн USD», exact in the tooltip), the currency may wrap. */}
                        <span className="@max-lg:hidden">{fmtMoney(r.amount, r.currency)}</span>
                        <span className="@lg:hidden">
                          <MoneyValue amount={r.amount} currency={r.currency} />
                        </span>
                        <RowInBase row={r.inBase} currency={r.currency} />
                        {/* Narrow card: the actions under the amount, not in a column of their own. */}
                        <div className="@lg:hidden">{actions}</div>
                      </TableCell>
                      <TableCell className="hidden @lg:table-cell">{actions}</TableCell>
                    </TableRow>
                  </RecordMenu>
                )
              })}
              <WindowSpacer height={win.after} columns={COLUMNS} />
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
                      {/* Narrow card: shortened sums (exact in the tooltip) — a full one widened the column past the card. */}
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
