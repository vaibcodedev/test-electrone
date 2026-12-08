import { useMemo, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { startOfDay } from 'date-fns'
import { Check, Plus, Receipt } from 'lucide-react'
import { KEEP_PERIOD, useApi, useApiMutation } from '@/api/query'
import { isOverdue } from '@shared/due'
import { fmtDay } from '@/lib/format/format'
import { MoneyValue } from '@/components/common/data/money-value'
import { FoldButton } from '@/components/common/data/fold-button'
import { useFold } from '@/hooks/ui/use-fold'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import { CardState } from '../../card-state'
import { monthName } from '@/lib/format/month'
import { noSubscriptionsDue } from '../../../model/month-texts'
import { RowsSkeleton } from '../rows-skeleton'

/** Regular payments due this month that aren't marked paid yet. */
export function UnpaidSubscriptions({
  month,
  onAdd
}: {
  month: string
  onAdd: () => void
}): ReactElement {
  const { data: rows } = useApi('finance', 'subscriptionMonth', { month }, KEEP_PERIOD)
  // All regular payments, not just this month's: a yearly one billed in another month is still «there».
  const { data: all = [] } = useApi('finance', 'subscriptions')
  const setPaid = useApiMutation('finance', 'setSubscriptionPaid', {
    successMessage: 'Платіж позначено оплаченим'
  })
  const navigate = useNavigate()
  // A billing day is a date, not a moment: missed once the day is over, so today stays «спишеться».
  const missed = (ts: number): boolean => isOverdue(startOfDay(ts).getTime(), false)
  // A past date «мало списатися»: the row is unpaid, «списання було» read as if the money was taken.
  const dueText = (ts: number): string =>
    `${missed(ts) ? 'мало списатися' : 'спишеться'} ${fmtDay(ts)}`
  const unpaid = useMemo(() => rows?.filter((r) => !r.expenseId) ?? [], [rows])
  const fold = useFold(unpaid)
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Не оплачено за {monthName(month)}
        </CardTitle>
        {/* No regular payments at all: the empty state's «Додати платіж» is the only action. */}
        {all.length > 0 && (
          <CardAction>
            <Button
              variant="subtle"
              size="xs"
              onClick={() => navigate(`/finance/expenses?month=${month}`)}
            >
              Усі платежі
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {!rows ? (
          <RowsSkeleton />
        ) : unpaid.length === 0 ? (
          <CardState
            done={rows.length > 0}
            text={
              rows.length
                ? `Усі регулярні платежі за ${monthName(month)} оплачено`
                : all.some((s) => s.active)
                  ? noSubscriptionsDue(month)
                  : 'Регулярних платежів поки немає — додайте оренду, телефон, Claude'
            }
            action={
              <Button variant="subtle" size="xs" onClick={onAdd}>
                <Plus /> Додати платіж
              </Button>
            }
          />
        ) : (
          <>
            <ItemGroup className="gap-1.5">
              {fold.shown.map((s) => (
                <Item key={s.id} size="xs" variant="muted">
                  <ItemMedia variant="icon" className="bg-card">
                    <Receipt />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full truncate" title={s.title}>
                      {s.title}
                    </ItemTitle>
                    <ItemDescription className="text-caption">
                      {!s.ownExpense && 'Платить клієнт · '}
                      <MoneyValue amount={s.amount} currency={s.currency} />
                    </ItemDescription>
                    {/* The date is never cut: with the badge it wraps instead. */}
                    <ItemDescription className="line-clamp-none flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption">
                      {missed(s.dueAt) && <Badge variant="destructive">Прострочено</Badge>}
                      <span>{dueText(s.dueAt)}</span>
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      size="xs"
                      variant="subtle"
                      aria-label={`Позначити «${s.title}» оплаченим`}
                      disabled={setPaid.isPending}
                      onClick={() => setPaid.mutate({ id: s.id, month, paid: true })}
                    >
                      <Check /> Позначити
                    </Button>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
            <FoldButton fold={fold} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
