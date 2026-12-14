import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { useApi } from '@/api/query'
import { fmtDay, fmtMoney, fmtMoneyCompact } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { MoneyLines } from '@/components/common/data/money-value'
import { moneyEntries } from '@/lib/format/money'
import { currentMonth, inMonth } from '@/lib/format/month'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function Cell({
  label,
  children
}: {
  label: string
  children: ReactElement | string
}): ReactElement {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-foreground/4 px-4 py-3">
      <span className="text-caption text-muted-foreground">{label}</span>
      <div className="min-w-0 text-body font-medium">{children}</div>
    </div>
  )
}

/**
 * «Борги» on the overview: totals per currency and the nearest payment — only while open debts exist (nothing to say
 * otherwise; the page itself invites to add one). Sums are shortened as in every stat tile and on «Борги»; the exact
 * amount is in the tooltip.
 */
export function DebtsOverview({ className }: { className?: string }): ReactElement | null {
  const { data } = useApi('debts', 'summary')
  const navigate = useNavigate()
  if (!data || data.count === 0) return null
  const next = data.next
  return (
    <Card className={cn('h-full', className)}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          Борги
        </CardTitle>
        <CardAction>
          <Button variant="subtle" size="xs" onClick={() => navigate('/finance/debts')}>
            Усі борги
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="@container">
        <div className="grid grid-cols-1 gap-2 @lg:grid-cols-2 @3xl:grid-cols-4">
          <Cell label="Я винен">
            <MoneyLines value={data.owe} compact emptyLabel="нічого" />
          </Cell>
          <Cell label="Мені винні">
            <MoneyLines value={data.owed} compact emptyLabel="нічого" />
          </Cell>
          <Cell label={`До сплати ${inMonth(currentMonth())}`}>
            {moneyEntries(data.dueThisMonth).length ? (
              <MoneyLines value={data.dueThisMonth} compact emptyLabel="нічого" />
            ) : (
              'усе сплачено'
            )}
          </Cell>
          <Cell label="Найближчий платіж">
            {next ? (
              <span className="flex min-w-0 flex-col items-start gap-1">
                {next.overdue && <Badge variant="destructive">Прострочено</Badge>}
                <Button
                  variant="link"
                  className="block max-w-full truncate text-left font-medium no-underline hover:underline"
                  title={
                    next.amount
                      ? `${next.title} · ≈ ${fmtMoney(next.amount, next.currency)}`
                      : next.title
                  }
                  onClick={() => navigate(`/finance/debts?open=${next.id}`)}
                >
                  {`${fmtDay(next.at)} · ${next.amount ? `≈ ${fmtMoneyCompact(next.amount, next.currency)}` : next.title}`}
                </Button>
              </span>
            ) : (
              'немає'
            )}
          </Cell>
        </div>
      </CardContent>
    </Card>
  )
}
