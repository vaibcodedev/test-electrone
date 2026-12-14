import { memo, type ReactElement } from 'react'
import type { IncomeRow } from '@shared/domain/finance'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { useWindowedRows, WindowSpacer } from '@/components/common/data/window-spacer'
import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { KEEP_PERIOD, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { fmtDayFull, fmtMoney, fmtPercent } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { MoneyLines } from '@/components/common/data/money-value'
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
import { sumByCurrency } from '@/lib/format/money'
import { BaseMoneyValue } from '@/components/common/data/base-money'
import { RowInBase } from '@/components/common/data/row-in-base'
import { rowsInBase } from '@/lib/format/base-money'
import { hasForeign } from '@shared/domain/finance'
import { monthRange } from '@/lib/format/month'
import { noneInMonth } from '../../../model/month-texts'
import { CARD_TITLE, TABLE_FIRST } from '../../../model/constants'

/**
 * Secondary columns, hidden in a narrow card so «На руки» never scrolls away; client and platform move
 * under the contract at the same threshold (no duplicate). Body, header and footer use the same classes.
 */
const CLIENT_COL = 'hidden @5xl:table-cell'

const PLATFORM_COL = 'hidden @5xl:table-cell'

const FEE_COL = 'hidden @2xl:table-cell'

/** Under the contract while the client and platform columns are hidden: «Acme · Upwork». */
const sourceOf = (r: { clientName: string | null; platformName: string | null }): string =>
  [r.clientName, r.platformName ?? 'напряму'].filter(Boolean).join(' · ')

const NO_ROWS: IncomeRow[] = []

/** Visibility classes of the columns, for the spacer rows of a long table. */
const COLUMNS = ['', '', CLIENT_COL, PLATFORM_COL, '', FEE_COL, '']

/** About one row of the table, until it is measured. */
const ROW_ESTIMATE = 49

const rowKey = (r: IncomeRow): string => r.paymentId

/** Paid contract payments of the month minus the platform fee: they are entered in the contract, not here. */
export const ContractIncomeSection = memo(function ContractIncomeSection({
  month
}: {
  month: string
}): ReactElement {
  const [from, to] = monthRange(month)
  const query = useInPlaceApi('finance', 'income', { from, to }, KEEP_PERIOD)
  const { data: rows } = query
  const totals = {
    gross: sumByCurrency(rows, (r) => [r.currency, r.gross]),
    fee: sumByCurrency(rows, (r) => [r.currency, r.fee]),
    net: sumByCurrency(rows, (r) => [r.currency, r.net]),
    // Several currencies: the net as one sum in the base too, each stage at the rate of the day it was paid.
    inBase: rowsInBase(
      rows?.map((r) => ({ amount: r.net, currency: r.currency, inBase: r.inBase }))
    )
  }
  const fold = useFold(rows ?? NO_ROWS, TABLE_FIRST)
  const win = useWindowedRows(fold.shown, rowKey, ROW_ESTIMATE)
  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Оплати за контрактами</CardTitle>
        {rows && rows.length > 0 && (
          <CardDescription>
            За вирахуванням комісії платформи. Оплати позначаються в контракті.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити оплати" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            icon={ArrowRight}
            text={`${noneInMonth(month, 'оплат')}: їх позначають у контракті`}
            action={
              <Button asChild variant="subtle" size="xs">
                <Link to="/clients">
                  До контрактів <ArrowRight />
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Контракт</TableHead>
                <TableHead className={CLIENT_COL}>Клієнт</TableHead>
                <TableHead className={PLATFORM_COL}>Платформа</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className={cn('text-right', FEE_COL)}>Комісія</TableHead>
                <TableHead className="text-right">На руки</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody ref={win.bodyRef}>
              <WindowSpacer height={win.before} columns={COLUMNS} />
              {win.rows.map(({ item: r, key, measure }) => (
                <TableRow key={key} {...measure}>
                  <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {fmtDayFull(r.paidAt)}
                  </TableCell>
                  <TableCell className="w-full max-w-0 min-w-24">
                    <Button
                      asChild
                      variant="link"
                      className="h-auto max-w-full justify-start font-medium no-underline hover:underline"
                    >
                      <Link to={`/projects/${r.projectId}`} title={r.projectTitle}>
                        <span className="truncate">{r.projectTitle}</span>
                      </Link>
                    </Button>
                    <span
                      className="block truncate text-caption text-muted-foreground @5xl:hidden"
                      title={sourceOf(r)}
                    >
                      {sourceOf(r)}
                    </span>
                  </TableCell>
                  <TableCell className={cn('max-w-45', CLIENT_COL)}>
                    <span className="block truncate" title={r.clientName ?? undefined}>
                      {r.clientName ?? '—'}
                    </span>
                  </TableCell>
                  <TableCell className={PLATFORM_COL}>
                    {r.platformName ? (
                      <Badge variant="soft">{r.platformName}</Badge>
                    ) : (
                      <Badge variant="outline">Напряму</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {fmtMoney(r.gross, r.currency)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right whitespace-nowrap text-muted-foreground tabular-nums',
                      FEE_COL
                    )}
                  >
                    {r.fee ? (
                      <>
                        <div>{fmtMoney(r.fee, r.currency)}</div>
                        <div className="text-caption">{fmtPercent(r.feePercent)}</div>
                      </>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                    {fmtMoney(r.net, r.currency)}
                    <RowInBase row={r.inBase} currency={r.currency} />
                  </TableCell>
                </TableRow>
              ))}
              <WindowSpacer height={win.after} columns={COLUMNS} />
            </TableBody>
            <TableFooter>
              <TableRow>
                {/* Hidden columns get their own hidden cells: a colSpan over them shifts the sums. */}
                <TableCell colSpan={2}>Разом за місяць</TableCell>
                <TableCell className={CLIENT_COL} />
                <TableCell className={PLATFORM_COL} />
                <TableCell className="text-right">
                  <MoneyLines value={totals.gross} className="items-end" />
                </TableCell>
                <TableCell className={cn('text-right text-muted-foreground', FEE_COL)}>
                  <MoneyLines value={totals.fee} className="items-end" />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <MoneyLines value={totals.net} className="items-end" />
                  {totals.inBase && hasForeign(totals.inBase) && (
                    <BaseMoneyValue money={totals.inBase} className="items-end" />
                  )}
                </TableCell>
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
