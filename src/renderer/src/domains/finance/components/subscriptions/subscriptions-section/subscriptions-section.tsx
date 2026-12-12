import { memo, useState, type ReactElement } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { type Subscription, type SubscriptionMonthRow } from '@shared/domain/finance'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { KEEP_PERIOD, useApi, useApiMutation } from '@/api/query'
import { MoneyLines } from '@/components/common/data/money-value'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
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
import { SubscriptionDialog } from '../../dialogs/subscription-dialog'
import { sumByCurrency } from '@/lib/format/money'
import { monthName } from '@/lib/format/month'
import { noSubscriptionsDue } from '../../../model/month-texts'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { SubscriptionRow } from '../subscription-row'
import {
  CARD_ACTION_STACK,
  CARD_TITLE,
  REMOVE_SUB_TEXT,
  TABLE_FIRST
} from '../../../model/constants'

const NO_ROWS: SubscriptionMonthRow[] = []

export const SubscriptionsSection = memo(function SubscriptionsSection({
  month
}: {
  month: string
}): ReactElement {
  const { data: rows } = useApi('finance', 'subscriptionMonth', { month }, KEEP_PERIOD)
  const { data: all = [] } = useApi('finance', 'subscriptions')
  const remove = useApiMutation('finance', 'removeSubscription', {
    successMessage: 'Платіж видалено'
  })
  const dialog = useEditDialog<Subscription>()
  // Folded after the first rows, never above one still to pay (due by now, not marked).
  const [now] = useState(() => Date.now())
  const waiting = rows ? rows.findLastIndex((r) => !r.expenseId && r.dueAt <= now) + 1 : 0
  const fold = useFold(rows ?? NO_ROWS, Math.max(TABLE_FIRST, waiting))
  // A switched-off payment paid this month is already a row in the table.
  const inactive = all.filter((s) => !s.active && !rows?.some((r) => r.id === s.id))

  // What the client pays is listed, but it is not my money: the sums leave it out.
  const mine = rows?.filter((r) => r.ownExpense)
  const total = sumByCurrency(mine, (r) => [r.currency, r.amount])
  const paidTotal = sumByCurrency(
    mine?.filter((r) => r.expenseId),
    (r) => [r.paidCurrency ?? r.currency, r.paidAmount ?? r.amount]
  )

  return (
    // @container: the columns follow the card's width, as in «Регулярні доходи» — at 960 the badges and the
    // date squeezed the payment's name to nothing.
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Регулярні платежі на {monthName(month)}</CardTitle>
        {/* Empty: no table to explain, and the button lives in the card's empty state, not twice. */}
        {rows && rows.length > 0 && (
          <>
            <CardDescription>
              Позначте, що вже списалося: позначка стає витратою за {monthName(month)}.
            </CardDescription>
            <CardAction className={CARD_ACTION_STACK}>
              <Button variant="subtle" size="xs" onClick={() => dialog.openWith(null)}>
                <Plus /> Додати платіж
              </Button>
            </CardAction>
          </>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {!rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            text={
              // Yearly ones billed in another month, or a month before they started: not «add some».
              all.some((s) => s.active)
                ? noSubscriptionsDue(month)
                : 'Додайте регулярні платежі — оренду, телефон, Claude, хостинг. Щомісяця вони з’являтимуться тут.'
            }
            action={
              <Button variant="subtle" size="xs" onClick={() => dialog.openWith(null)}>
                <Plus /> Додати платіж
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-0 whitespace-nowrap">
                  {/* Narrow card: the checkbox column keeps its name for a screen reader only. */}
                  <span className="@max-lg:sr-only">Оплачено</span>
                </TableHead>
                <TableHead>Платіж</TableHead>
                <TableHead className="hidden @lg:table-cell">Списання</TableHead>
                <TableHead className="hidden @2xl:table-cell">Категорія</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="hidden w-28 @lg:table-cell" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {fold.shown.map((r) => (
                <SubscriptionRow
                  key={r.id}
                  row={r}
                  month={month}
                  onEdit={() => dialog.openWith(r)}
                  onRemove={() => remove.mutate(r.id)}
                />
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Усього за місяць</TableCell>
                <TableCell className="hidden @lg:table-cell" />
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right">
                  {/* Narrow card: shortened sums (exact in the tooltip), as in «Регулярні доходи». */}
                  <MoneyLines value={total} className="items-end @max-lg:hidden" />
                  <MoneyLines
                    value={total}
                    compact
                    emptyLabel="—"
                    className="items-end @lg:hidden"
                  />
                </TableCell>
                <TableCell className="hidden @lg:table-cell" />
              </TableRow>
              <TableRow>
                <TableCell colSpan={2}>Оплачено</TableCell>
                <TableCell className="hidden @lg:table-cell" />
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right">
                  <MoneyLines
                    value={paidTotal}
                    className="items-end text-muted-foreground @max-lg:hidden"
                    emptyLabel="ще нічого"
                  />
                  <MoneyLines
                    value={paidTotal}
                    compact
                    className="items-end text-muted-foreground @lg:hidden"
                    emptyLabel="—"
                  />
                </TableCell>
                <TableCell className="hidden @lg:table-cell" />
              </TableRow>
            </TableFooter>
          </Table>
        )}
        {fold.foldable && (
          <div className="px-2 pt-1">
            <FoldButton fold={fold} />
          </div>
        )}
        {inactive.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 px-3 text-caption text-muted-foreground">
            Вимкнені:
            {inactive.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-0.5">
                <Button
                  variant="soft"
                  size="xs"
                  className="max-w-[24ch]"
                  title={s.title}
                  onClick={() => dialog.openWith(s)}
                >
                  <span className="truncate">{s.title}</span>
                </Button>
                <Confirm
                  title={`Видалити платіж «${s.title}»?`}
                  description={REMOVE_SUB_TEXT}
                  onConfirm={() => remove.mutate(s.id)}
                >
                  <IconAction
                    label="Видалити платіж"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 />
                  </IconAction>
                </Confirm>
              </span>
            ))}
          </div>
        )}
      </CardContent>
      <SubscriptionDialog
        key={dialog.key}
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        subscription={dialog.editing}
        month={month}
      />
    </Card>
  )
})
