import { useMemo, type ReactElement } from 'react'
import {
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanRepayment
} from '@shared/domain/plans'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { fmtDay } from '@/lib/format/format'
import { useFold } from '@/hooks/ui/use-fold'
import { SectionLabel } from '@/components/common/data/section-label'
import { EditableScope } from '@/components/common/record/editable-scope'
import { FoldButton } from '@/components/common/data/fold-button'
import { Button } from '@/components/ui/button'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { monthLabel } from '@/lib/format/month'
import { money } from '../../model/labels'
import { FACT_FIRST, factMonths, planDebts, planFactRows } from '../../model/fact'
import { usePlanFactActions } from '../../hooks/use-plan-fact-actions'
import { MonthBlock } from '../fact/month-block'
import { FactLine } from '../fact/fact-line'
import { RecordFactButton } from '../fact/record-fact-button'
import { ContributionDialog } from '../fact/contribution-dialog'
import { PaymentDialog } from '../fact/payment-dialog'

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
  const actions = usePlanFactActions(p.id)
  const contributions = ctx.contributions ?? NO_CONTRIBUTIONS
  const repayments = ctx.repayments ?? NO_REPAYMENTS
  // Memoised on the plan's fields, not on the plan: a refetch of the same plan keeps «Показати ще» open.
  const { id, kind, debtIds, createdAt, savedAt } = p
  const debts = useMemo(() => planDebts({ kind, debtIds }, ctx.debts), [kind, debtIds, ctx.debts])
  const rows = useMemo(
    () => planFactRows({ id, kind, debtIds, createdAt, savedAt }, contributions, repayments),
    [id, kind, debtIds, createdAt, savedAt, contributions, repayments]
  )
  const fold = useFold(rows, FACT_FIRST)
  const months = factMonths(fold.shown)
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
              onClick={() => actions.restateSaved(p.saved, r.savedCurrency)}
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
            <RecordFactButton
              payoff={payoff}
              debts={debts}
              onSave={() => contributionDialog.openWith({ contribution: null })}
              onPay={(debtId) => paymentDialog.openWith({ debtId, entryId: null })}
            />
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
                            ? () => actions.removeContribution(row.id)
                            : row.repayment && !row.repayment.trashed
                              ? () => actions.removeRepayment(row.id)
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
