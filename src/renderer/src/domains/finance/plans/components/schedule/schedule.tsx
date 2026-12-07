import { useMemo, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import type { ForecastMonth, PlanEvent, PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import type { PlanContext } from '@shared/domain/plans'
import { useFold } from '@/hooks/ui/use-fold'
import { cn } from '@/lib/utils'
import { FoldButton } from '@/components/common/data/fold-button'
import { SectionLabel } from '@/components/common/data/section-label'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { monthLabel } from '@/lib/format/month'
import { money } from '../../model/labels'

/** Months shown before «Показати ще»: a year. */
const FIRST = 12

function eventText(e: PlanEvent, base: Currency): string {
  switch (e.kind) {
    case 'closed':
      return e.amount > 0
        ? `«${e.title}» закрито — звільняється ${money(e.amount, e.currency)} на місяць`
        : `«${e.title}» закрито`
    case 'due':
      return `«${e.title}»: термін повернення`
    case 'lump':
      return `«${e.title}»: відсотки за пільговий період ${money(e.amount, e.currency || base)}`
  }
}

interface Row {
  m: ForecastMonth
  /** This plan's money this month (native for saving, base for payoff — its «Уже відкладено» included). */
  own: number
  /** Payoff: of `own`, what came from «Уже відкладено». */
  fromSaved: number
  /** The current month: of `own`, what was already put aside (paid beyond the minimums) before today. */
  done: number
  /** Saved so far (saving) or debts left (payoff, ≈ base). */
  running: number
  deadline: boolean
  events: PlanEvent[]
}

/**
 * Month by month from the plan's start: free money, what this plan gets, what is saved (or what the debts still
 * owe) and what happens with the debts. A long schedule is folded to a year.
 */
export function Schedule({
  f,
  r,
  ctx
}: {
  f: PlanForecast
  r: PlanResult
  ctx: PlanContext
}): ReactElement | null {
  const rows = useMemo<Row[]>(() => {
    const last = [r.deadline, r.reachedAt ?? r.deadline].sort().at(-1)!
    const buy = (c: Currency): number =>
      c === f.base ? 1 : (f.rates.find((x) => x.currency === c)?.buy ?? 0)
    const mine = new Set(r.debts.map((d) => d.id))
    const payoff = r.kind === 'payoff'
    // Put aside this month already is inside `saved`: the current row shows it as its own money.
    let saved = r.saved - (payoff ? 0 : (r.month?.done ?? 0))
    const out: Row[] = []
    for (const m of f.months) {
      if (m.month < r.start || m.month > last) continue
      {
        const own = m.plans.find((p) => p.id === r.id)
        const done = own?.done ?? 0
        saved += (own?.native ?? 0) + (payoff ? 0 : done)
        const running =
          r.kind === 'payoff'
            ? m.debtBalances
                .filter((d) => mine.has(d.id))
                .reduce(
                  (a, d) => a + d.balance * buy(ctx.debts.find((x) => x.id === d.id)!.currency),
                  0
                )
            : saved
        out.push({
          m,
          own: own ? (payoff ? own.base + own.saved : own.native) + done : 0,
          fromSaved: own?.saved ?? 0,
          done,
          running,
          deadline: m.month === r.deadline,
          events: m.events
        })
      }
    }
    return out
  }, [f, r, ctx])
  const fold = useFold(rows, FIRST)
  if (!rows.length) return null
  const cur = r.kind === 'payoff' ? f.base : r.currency
  return (
    <section className="@container flex flex-col gap-2">
      <SectionLabel>Графік по місяцях</SectionLabel>
      <Table className="tabular-nums">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Місяць</TableHead>
            <TableHead className="hidden text-right @3xl:table-cell">Дохід</TableHead>
            <TableHead className="hidden text-right @3xl:table-cell">Обов’язкове</TableHead>
            <TableHead className="hidden text-right @lg:table-cell">Вільно</TableHead>
            {/* Two-word headers wrap on a narrow table: on one line «Лишилось боргів» pushed the column out of view. */}
            <TableHead className="text-right whitespace-normal">
              {r.kind === 'payoff' ? 'Понад мінімум' : 'Цьому плану'}
            </TableHead>
            <TableHead className="text-right whitespace-normal">
              {r.kind === 'payoff' ? 'Лишилось боргів' : 'Накопичено'}
            </TableHead>
            <TableHead className="hidden @xl:table-cell">Події</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fold.shown.map(({ m, own, fromSaved, done, running, deadline, events }) => {
            const mandatory = m.regular + m.living + m.other + m.debts
            return (
              <TableRow key={m.month} className={cn(deadline && 'bg-foreground/4')}>
                <TableCell className="font-medium">
                  <span className="flex items-center gap-2">
                    {monthLabel(m.month)}
                    {deadline && <Badge variant="outline">термін</Badge>}
                  </span>
                </TableCell>
                <TableCell className="hidden text-right @3xl:table-cell">
                  {money(m.income, f.base)}
                </TableCell>
                <TableCell className="hidden text-right @3xl:table-cell">
                  {money(mandatory, f.base)}
                </TableCell>
                <TableCell
                  className={cn(
                    'hidden text-right @lg:table-cell',
                    m.free < 0 && 'text-destructive'
                  )}
                >
                  {money(m.free, f.base)}
                </TableCell>
                <TableCell className="text-right font-medium">{money(own, cur)}</TableCell>
                <TableCell className="text-right">{money(running, cur)}</TableCell>
                <TableCell className="hidden max-w-72 whitespace-normal wrap-anywhere text-caption text-muted-foreground @xl:table-cell">
                  {[
                    done > 0 ? `з них уже внесено ${money(done, cur)}` : null,
                    fromSaved > 0 ? `${money(fromSaved, f.base)} з «Уже відкладено»` : null,
                    m.inHand > 0
                      ? `гроші на витрати до кінця місяця ${money(m.inHand, f.base)}`
                      : null,
                    m.owed > 0 ? `не покрито ${money(m.owed, f.base)} — переходить далі` : null,
                    m.covered > 0
                      ? `покрито нестачу минулих місяців ${money(m.covered, f.base)}`
                      : null,
                    m.reserve > 0
                      ? `відкладено на нестачу попереду ${money(m.reserve, f.base)}`
                      : null,
                    m.reserve < 0
                      ? `нестачу покрито відкладеним ${money(-m.reserve, f.base)}`
                      : null,
                    ...events.map((e) => eventText(e, f.base))
                  ]
                    .filter(Boolean)
                    .join('; ')}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <FoldButton fold={fold} />
      <p className="text-caption text-muted-foreground">
        {r.kind === 'payoff'
          ? 'Залишки боргів у валюті перераховано за курсом купівлі (≈). Відсотки нараховуються щомісяця на залишок.'
          : 'Суми приблизні: прогноз доходу й курси можуть змінитися.'}
      </p>
    </section>
  )
}
