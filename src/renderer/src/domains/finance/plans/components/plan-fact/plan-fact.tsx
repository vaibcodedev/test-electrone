import { useMemo, type ReactElement } from 'react'
import { ArrowDownLeft, ChevronDown, PiggyBank } from 'lucide-react'
import { dayStart } from '@shared/domain/debts'
import {
  monthOf,
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanRepayment
} from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/api/query'
import { fmtDay } from '@/lib/format/format'
import { useFold } from '@/hooks/ui/use-fold'
import { SectionLabel } from '@/components/common/data/section-label'
import { EditableScope } from '@/components/common/record/editable-scope'
import { FoldButton } from '@/components/common/data/fold-button'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { monthLabel } from '@/lib/format/month'
import { money } from '../../model/labels'
import { type FactRow } from '../../model/types'
import { MonthBlock } from '../fact/month-block'
import { FactLine } from '../fact/fact-line'
import { ContributionDialog } from '../fact/contribution-dialog'
import { PaymentDialog } from '../fact/payment-dialog'

/** History rows shown before «Показати ще». */
const FIRST = 8

const NO_CONTRIBUTIONS: PlanContribution[] = []

const NO_REPAYMENTS: PlanRepayment[] = []

/**
 * «Факт»: this month against the plan, the action that records it, and the history of what was recorded — «Відкласти»
 * for saving, the repayments of its debts for a payoff plan (from any page: a payment in Борги counts the same). Past
 * months show only facts: a past month's plan was never stored and isn't guessed.
 */
export function PlanFact({
  p,
  r,
  f,
  ctx
}: {
  p: Plan
  r: PlanResult
  f: PlanForecast
  ctx: PlanContext
}): ReactElement {
  const payoff = p.kind === 'payoff'
  const contributionDialog = useEditDialog<{ contribution: PlanContribution | null }>()
  const paymentDialog = useEditDialog<{ debtId: string; entryId: string | null }>()
  const removeContribution = useApiMutation('plans', 'removeContribution', {
    successMessage: 'Внесок видалено'
  })
  const removeEntry = useApiMutation('debts', 'removeEntry', { successMessage: 'Платіж видалено' })
  const restate = useApiMutation('plans', 'update', {
    successMessage: '«Уже відкладено» рахується повністю'
  })
  const contributions = ctx.contributions ?? NO_CONTRIBUTIONS
  const repayments = ctx.repayments ?? NO_REPAYMENTS
  const debts = useMemo(
    () => (payoff ? ctx.debts.filter((d) => !p.debtIds || p.debtIds.includes(d.id)) : []),
    [payoff, ctx.debts, p.debtIds]
  )
  const rows = useMemo<FactRow[]>(() => {
    const savedAt = p.savedAt ?? null
    if (!payoff)
      return contributions
        .filter((c) => c.planId === p.id)
        .map((c) => ({
          id: c.id,
          at: c.at,
          amount: c.amount,
          currency: c.currency,
          title: 'Відкладено',
          detail: c.note || null,
          inSaved: savedAt !== null && c.createdAt <= savedAt,
          contribution: c
        }))
        .reverse()
    const mine = p.debtIds ? new Set(p.debtIds) : null
    const since = dayStart(p.createdAt)
    return repayments
      .filter((x) => (!mine || mine.has(x.debtId)) && (x.at >= since || x.createdAt >= p.createdAt))
      .map((x) => ({
        id: x.id,
        at: x.at,
        amount: x.amount,
        currency: x.currency,
        title: `Платіж: ${x.debtTitle}`,
        detail:
          [
            x.charge ? `з них відсотки й комісія ${money(x.charge, x.currency)}` : null,
            x.trashed ? 'борг у кошику' : null
          ]
            .filter(Boolean)
            .join(' · ') || null,
        inSaved: false,
        repayment: x
      }))
      .reverse()
  }, [payoff, contributions, repayments, p.id, p.debtIds, p.createdAt, p.savedAt])
  const fold = useFold(rows, FIRST)
  const months = new Map<string, FactRow[]>()
  for (const row of fold.shown) {
    const m = monthOf(row.at)
    months.set(m, [...(months.get(m) ?? []), row])
  }
  const canRecord = r.status !== 'invalid'

  return (
    <section className="flex flex-col gap-3" aria-label="Факт">
      <SectionLabel>{payoff ? 'Платежі за планом' : 'Відкладено'}</SectionLabel>
      <MonthBlock r={r} />
      {payoff && r.savedSpent > 0 && p.savedAt && (
        <p className="text-caption leading-relaxed text-muted-foreground wrap-anywhere">
          {`«Уже відкладено» ${money(p.saved, r.savedCurrency)} — станом на ${fmtDay(p.savedAt)}. Після цього в борги плану внесено ${money(r.savedSpent, f.base)}: вони рахуються взятими з відкладеного, тож лишилось ${money(r.saved, f.base)}. Якщо платили з інших грошей — `}
          <EditableScope>
            <Button
              variant="link"
              className="text-caption whitespace-normal"
              onClick={() =>
                restate.mutate({
                  id: p.id,
                  patch: { saved: p.saved, savedCurrency: r.savedCurrency }
                })
              }
            >
              {`рахувати ${money(p.saved, r.savedCurrency)} повністю`}
            </Button>
          </EditableScope>
          .
        </p>
      )}
      {canRecord && (
        <EditableScope>
          <div className="flex flex-wrap gap-2">
            {!payoff ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => contributionDialog.openWith({ contribution: null })}
              >
                <PiggyBank /> Відкласти
              </Button>
            ) : debts.length === 1 ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => paymentDialog.openWith({ debtId: debts[0].id, entryId: null })}
              >
                <ArrowDownLeft /> Внести платіж
              </Button>
            ) : debts.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="soft" size="sm">
                    <ArrowDownLeft /> Внести платіж <ChevronDown />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuGroup>
                    {debts.map((d) => (
                      <DropdownMenuItem
                        key={d.id}
                        onSelect={() => paymentDialog.openWith({ debtId: d.id, entryId: null })}
                      >
                        <span className="min-w-0 flex-1 truncate">{d.title}</span>
                        <span className="text-caption text-muted-foreground tabular-nums">
                          {money(d.balance, d.currency)}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </EditableScope>
      )}
      {rows.length === 0 ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          {payoff
            ? 'Платежів у борги плану ще немає. «Внести платіж» записує платіж в історію боргу — так само, як у «Боргах».'
            : 'Внесків ще немає. Відклали гроші на ціль — натисніть «Відкласти»: план порахує, скільки лишилось, і цього місяця не проситиме вже внесене.'}
        </p>
      ) : (
        <EditableScope>
          <div className="flex flex-col gap-2">
            {[...months].map(([m, list]) => (
              <div key={m} className="flex flex-col">
                <span className="px-0 pb-1 text-meta text-muted-foreground">{monthLabel(m)}</span>
                <ul className="-mx-3 flex flex-col">
                  {list.map((row) => (
                    <FactLine
                      key={row.id}
                      row={row}
                      onEdit={
                        // Inside «Уже відкладено»: it is the figure that changes, not the contribution.
                        row.inSaved
                          ? undefined
                          : row.contribution
                            ? () => contributionDialog.openWith({ contribution: row.contribution! })
                            : row.repayment && !row.repayment.trashed
                              ? () =>
                                  paymentDialog.openWith({
                                    debtId: row.repayment!.debtId,
                                    entryId: row.id
                                  })
                              : undefined
                      }
                      onRemove={
                        row.inSaved
                          ? undefined
                          : row.contribution
                            ? () => removeContribution.mutate(row.id)
                            : row.repayment && !row.repayment.trashed
                              ? () => removeEntry.mutate(row.id)
                              : undefined
                      }
                    />
                  ))}
                </ul>
              </div>
            ))}
            <FoldButton fold={fold} />
          </div>
        </EditableScope>
      )}
      {contributionDialog.editing && (
        <ContributionDialog
          key={contributionDialog.key}
          open={contributionDialog.open}
          onOpenChange={contributionDialog.setOpen}
          plan={p}
          currency={r.currency}
          contribution={contributionDialog.editing.contribution}
        />
      )}
      {paymentDialog.editing && (
        <PaymentDialog
          key={paymentDialog.key}
          debtId={paymentDialog.editing.debtId}
          entryId={paymentDialog.editing.entryId}
          open={paymentDialog.open}
          onOpenChange={paymentDialog.setOpen}
        />
      )}
    </section>
  )
}
