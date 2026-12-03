import type { ReactElement } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { type Subscription } from '@shared/domain/finance'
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
import { REMOVE_SUB_TEXT } from '../../../model/constants'

export function SubscriptionsSection({ month }: { month: string }): ReactElement {
  const { data: rows } = useApi('finance', 'subscriptionMonth', { month }, KEEP_PERIOD)
  const { data: all = [] } = useApi('finance', 'subscriptions')
  const remove = useApiMutation('finance', 'removeSubscription', {
    successMessage: 'Платіж видалено'
  })
  const dialog = useEditDialog<Subscription>()
  // A switched-off payment paid this month is already a row in the table.
  const inactive = all.filter((s) => !s.active && !rows?.some((r) => r.id === s.id))

  // What the client pays is listed, but it is not my money: the sums leave it out.
  const mine = rows?.filter((r) => r.ownExpense)
  const total = sumByCurrency(mine, (r) => [r.currency, r.amount])
  const paidTotal = sumByCurrency(
    mine?.filter((r) => r.expenseId),
    (r) => [r.currency, r.paidAmount ?? r.amount]
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-heading text-foreground">
          Регулярні платежі на {monthName(month)}
        </CardTitle>
        {/* Empty: no table to explain, and the button lives in the card's empty state, not twice. */}
        {rows && rows.length > 0 && (
          <>
            <CardDescription>
              Позначте, що вже списалося: позначка стає витратою за {monthName(month)}.
            </CardDescription>
            <CardAction>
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
                <TableHead className="w-0 whitespace-nowrap">Оплачено</TableHead>
                <TableHead>Платіж</TableHead>
                <TableHead>Списання</TableHead>
                <TableHead>Категорія</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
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
                <TableCell colSpan={4}>Усього за місяць</TableCell>
                <TableCell className="text-right">
                  <MoneyLines value={total} className="items-end" />
                </TableCell>
                <TableCell />
              </TableRow>
              <TableRow>
                <TableCell colSpan={4}>Оплачено</TableCell>
                <TableCell className="text-right">
                  <MoneyLines
                    value={paidTotal}
                    className="items-end text-muted-foreground"
                    emptyLabel="ще нічого"
                  />
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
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
}
