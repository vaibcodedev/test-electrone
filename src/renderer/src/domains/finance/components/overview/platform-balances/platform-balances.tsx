import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Landmark } from 'lucide-react'
import { useApi } from '@/api/query'
import { MoneyValue } from '@/components/common/data/money-value'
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
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import { moneyEntries } from '@/lib/format/money'
import { CardState } from '../../card-state'
import { RowsSkeleton } from '../rows-skeleton'

export function PlatformBalances({ month }: { month: string }): ReactElement {
  const { data } = useApi('finance', 'overview')
  const navigate = useNavigate()
  const list = (data?.platformBalances ?? []).filter((b) => Math.abs(b.balance) >= 0.01)
  // «Усе виведено» only makes sense once something was earned; a new base gets a hint instead.
  const earned = data?.months.some((m) => moneyEntries(m.net).length > 0) ?? false
  // A new base: the empty state explains itself and has its own action, so no second one up here.
  const started = earned || list.length > 0
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Гроші на платформах
        </CardTitle>
        {started && (
          <>
            <CardDescription>Зароблено після комісії мінус виведено</CardDescription>
            <CardAction>
              <Button
                variant="subtle"
                size="xs"
                onClick={() => navigate(`/finance/withdrawals?month=${month}`)}
              >
                Виплати
              </Button>
            </CardAction>
          </>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {!data ? (
          <RowsSkeleton />
        ) : list.length === 0 ? (
          earned ? (
            // Nothing left to withdraw: no «add» here, the header already links to withdrawals.
            <CardState done text="Усе виведено — на платформах нічого не лишилося" />
          ) : (
            <CardState
              icon={Landmark}
              text="Після першої оплати тут буде видно, скільки грошей лежить на платформах"
              action={
                <Button variant="subtle" size="xs" onClick={() => navigate('/clients')}>
                  До контрактів <ArrowRight />
                </Button>
              }
            />
          )
        ) : (
          <ItemGroup className="gap-1.5">
            {list.map((b) => (
              <Item key={b.platformId} size="xs" variant="muted">
                <ItemMedia variant="icon" className="bg-card">
                  <Landmark />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="w-full truncate" title={b.name}>
                    {b.name}
                  </ItemTitle>
                </ItemContent>
                <ItemActions className={b.balance < 0 ? 'text-destructive' : 'font-medium'}>
                  <MoneyValue amount={b.balance} currency={b.currency} />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}
