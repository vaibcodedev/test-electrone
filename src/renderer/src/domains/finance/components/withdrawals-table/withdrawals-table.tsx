import type { ReactElement } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { MoneyByCurrency, Withdrawal } from '@shared/domain/finance'
import { fmtDayFull, fmtMoney, fmtMoneyCompact } from '@/lib/format/format'
import { fmtRate, moneyEntries } from '@/lib/format/money'
import { cn } from '@/lib/utils'
import { Confirm } from '@/components/common/feedback/confirm'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { IconAction } from '@/components/common/actions/icon-action'
import { MoneyLines, MoneyValue } from '@/components/common/data/money-value'
import { RecordMenu, rowMenu } from '@/components/common/record-menu'

/** Secondary columns, hidden in a narrow card (body, header and footer use the same class). */
const METHOD_COL = 'hidden @2xl:table-cell'
const RATE_COL = 'hidden @xl:table-cell'
/**
 * Narrower than @lg (960 with the AI chat) the row folds into two levels, as the tables of «Доходи» / «Витрати»: two
 * columns — «Звідки» with the date under it, «Надійшло» with «виведено · комісія» and the actions under it; six
 * columns ran past the card's edge.
 */
const WIDE_COL = 'hidden @lg:table-cell'

/** The month's withdrawals with the totals row; the card is the container its columns follow. */
export function WithdrawalsTable({
  rows,
  totals,
  platformName,
  onEdit,
  onRemove
}: {
  rows: Withdrawal[]
  totals: { amount: MoneyByCurrency; fee: MoneyByCurrency; received: MoneyByCurrency }
  platformName: Map<string, string>
  onEdit: (w: Withdrawal) => void
  onRemove: (id: string) => void
}): ReactElement {
  // No method anywhere this month: the column would spend its width on a column of «—».
  const hasMethod = rows.some((w) => w.method)

  // Beside «Надійшло» (wide card) or under it (narrow): drawn where the card has room for it.
  const actions = (w: Withdrawal): ReactElement => (
    <div className="flex justify-end">
      <IconAction label="Змінити" onClick={() => onEdit(w)}>
        <Pencil />
      </IconAction>
      <Confirm
        title="Видалити виплату?"
        description="Запис буде видалено без можливості відновлення."
        onConfirm={() => onRemove(w.id)}
      >
        <IconAction
          label="Видалити виплату"
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </IconAction>
      </Confirm>
    </div>
  )

  // The card is the container: narrow, «Спосіб» and «Курс» go first, the sums stay.
  return (
    <Card className="@container py-2">
      <CardContent className="px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className={WIDE_COL}>Дата</TableHead>
              <TableHead className={hasMethod ? undefined : 'w-full'}>Звідки</TableHead>
              {hasMethod && (
                <TableHead className={cn('w-full max-w-0', METHOD_COL)}>Спосіб</TableHead>
              )}
              <TableHead className={cn('text-right', WIDE_COL)}>Сума</TableHead>
              <TableHead className={cn('text-right', WIDE_COL)}>Комісія</TableHead>
              <TableHead className={cn('text-right', RATE_COL)}>Курс</TableHead>
              <TableHead className="text-right">Надійшло</TableHead>
              <TableHead className={cn('w-20', WIDE_COL)} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((w) => (
              <RecordMenu
                asChild
                key={w.id}
                def={rowMenu}
                record={{ title: 'Виплата' }}
                ctx={{
                  onEdit: () => onEdit(w),
                  onRemove: () => onRemove(w.id),
                  removeConfirm: {
                    title: 'Видалити виплату?',
                    description: 'Запис буде видалено без можливості відновлення.',
                    confirmLabel: 'Видалити'
                  }
                }}
              >
                <TableRow>
                  <TableCell
                    className={cn('whitespace-nowrap text-muted-foreground tabular-nums', WIDE_COL)}
                  >
                    {fmtDayFull(w.at)}
                  </TableCell>
                  <TableCell>
                    {w.platformId ? (
                      <Badge variant="soft">{platformName.get(w.platformId) ?? 'Платформа'}</Badge>
                    ) : (
                      <Badge variant="outline">Інше</Badge>
                    )}
                    <span className="block text-caption whitespace-nowrap text-muted-foreground tabular-nums @lg:hidden">
                      {fmtDayFull(w.at)}
                    </span>
                    {/* The method column is hidden in a narrow card: the method moves here. */}
                    {w.method && (
                      <span
                        className="block max-w-40 truncate text-caption text-muted-foreground @2xl:hidden"
                        title={w.method}
                      >
                        {w.method}
                      </span>
                    )}
                  </TableCell>
                  {hasMethod && (
                    <TableCell className={cn('w-full max-w-0 text-muted-foreground', METHOD_COL)}>
                      <span className="block truncate" title={w.method || undefined}>
                        {w.method || '—'}
                      </span>
                    </TableCell>
                  )}
                  <TableCell className={cn('text-right whitespace-nowrap tabular-nums', WIDE_COL)}>
                    {fmtMoney(w.amount, w.currency)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right whitespace-nowrap text-muted-foreground tabular-nums',
                      WIDE_COL
                    )}
                  >
                    {w.fee ? fmtMoney(w.fee, w.currency) : '—'}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right whitespace-nowrap text-muted-foreground tabular-nums',
                      RATE_COL
                    )}
                  >
                    {w.currency === w.receivedCurrency ? '—' : fmtRate(w.rate)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums @lg:whitespace-nowrap">
                    <span className="@max-lg:hidden">
                      {fmtMoney(w.received, w.receivedCurrency)}
                    </span>
                    <span className="@lg:hidden">
                      <MoneyValue amount={w.received} currency={w.receivedCurrency} />
                    </span>
                    {/* Narrow: what left the platform and the fee under the sum (exact on hover), then the actions —
                        not columns of their own. */}
                    <span
                      className="block text-caption font-normal text-muted-foreground @lg:hidden"
                      title={`виведено ${fmtMoney(w.amount, w.currency)}${w.fee ? ` · комісія ${fmtMoney(w.fee, w.currency)}` : ''}`}
                    >
                      виведено {fmtMoneyCompact(w.amount, w.currency)}
                      {w.fee > 0 && (
                        <span className="block">комісія {fmtMoneyCompact(w.fee, w.currency)}</span>
                      )}
                    </span>
                    <div className="@lg:hidden">{actions(w)}</div>
                  </TableCell>
                  <TableCell className={WIDE_COL}>{actions(w)}</TableCell>
                </TableRow>
              </RecordMenu>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              {/* Hidden columns get their own hidden cells: a colSpan over them shifts the sums. */}
              <TableCell className={WIDE_COL}>Разом</TableCell>
              <TableCell>
                <span className="@lg:hidden">Разом</span>
              </TableCell>
              {hasMethod && <TableCell className={METHOD_COL} />}
              <TableCell className={cn('text-right', WIDE_COL)}>
                <MoneyLines value={totals.amount} className="items-end" />
              </TableCell>
              <TableCell className={cn('text-right text-muted-foreground', WIDE_COL)}>
                <MoneyLines value={totals.fee} className="items-end" />
              </TableCell>
              <TableCell className={RATE_COL} />
              <TableCell className="text-right font-semibold">
                <MoneyLines value={totals.received} className="items-end @max-lg:hidden" />
                <MoneyLines
                  value={totals.received}
                  compact
                  emptyLabel="—"
                  className="items-end @lg:hidden"
                />
                <div className="mt-1 text-caption font-normal text-muted-foreground @lg:hidden">
                  виведено
                  <MoneyLines value={totals.amount} compact emptyLabel="—" className="items-end" />
                  {moneyEntries(totals.fee).length > 0 && (
                    <>
                      комісія
                      <MoneyLines value={totals.fee} compact emptyLabel="—" className="items-end" />
                    </>
                  )}
                </div>
              </TableCell>
              <TableCell className={WIDE_COL} />
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
    </Card>
  )
}
