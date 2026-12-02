import type { ReactElement } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { KEEP_PERIOD, useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { fmtDayFull, fmtMoney } from '@/lib/format/format'
import { MoneyLines } from '@/components/common/data/money-value'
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
import { RecordMenu } from '@/components/common/record-menu'
import { CardState } from '../card-state'
import { INCOME_KIND_LABEL } from '@shared/domain/finance'
import { sumByCurrency } from '@/lib/format/money'
import { monthName, monthRange } from '@/lib/format/month'
import { noneInMonth } from '../../model/month-texts'
import { financeRowMenu } from '../../model/menu'
import { type IncomeEdit } from '../../model/types'
import { CARD_TITLE } from '../../model/constants'

const removeIncomeText = (title: string): string =>
  `«${title}» буде видалено без можливості відновлення.`

/** Incomes of the month besides contracts: one-off and the regular ones already received. */
export function OtherIncomeSection({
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
  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Інші доходи за {monthName(month)}</CardTitle>
        {rows && rows.length > 0 && (
          <CardDescription>
            Разові надходження й отримані регулярні — усе, крім оплат за контрактами.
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
                <TableHead>Дата</TableHead>
                <TableHead>Дохід</TableHead>
                <TableHead className="hidden @2xl:table-cell">Вид</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <RecordMenu
                  asChild
                  key={r.id}
                  def={financeRowMenu}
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
                  <TableRow>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {fmtDayFull(r.at)}
                    </TableCell>
                    <TableCell className="w-full max-w-0 font-medium">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate" title={r.title}>
                          {r.title}
                        </span>
                        {r.regularId && <Badge variant="soft">регулярний</Badge>}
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
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {fmtMoney(r.amount, r.currency)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <IconAction
                          label="Змінити"
                          onClick={() => onEdit({ mode: 'once', income: r })}
                        >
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
                    </TableCell>
                  </TableRow>
                </RecordMenu>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Разом</TableCell>
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right font-semibold">
                  <MoneyLines value={total} className="items-end" />
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
