import { type ReactElement } from 'react'
import { addMonths } from '@shared/domain/plans'
import type { PlanResult } from '@shared/domain/plan-engine'
import { ProgressLine } from '@/components/common/data/progress-line'
import { monthLabel } from '@/lib/format/month'
import { money, monthText } from '../../../model/labels'

/** The current month against its plan: the share, what was put aside, what is missing and what it changes. */
export function MonthBlock({ r }: { r: PlanResult }): ReactElement | null {
  const m = r.month
  if (!m) return null
  const cur = r.currency
  const left = Math.max(0, m.plan - m.done)
  const next = addMonths(m.month, 1)
  const payoff = r.kind === 'payoff'
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4" data-plan-month>
      <ProgressLine
        continuous
        value={Math.min(m.done, m.plan)}
        total={Math.max(m.plan, 1)}
        label={`${monthLabel(m.month)}: ${payoff ? 'внесено' : 'відкладено'} ${money(m.done, cur)} з ≈ ${money(m.plan, cur)}`}
      />
      <p className="text-caption leading-relaxed text-muted-foreground wrap-anywhere">
        {left < 1
          ? 'План цього місяця виконано — більше цього місяця не проситься.'
          : m.behind > 0
            ? `Бракує ${money(m.behind, cur)}: того, що ще надійде цього місяця, не вистачає.${
                r.status === 'fits' && r.nextMonthly !== null
                  ? ` Тому з ${monthText(next)} — ${money(r.nextMonthly, cur)} ${payoff ? 'понад обов’язкові платежі ' : ''}на місяць.`
                  : r.status === 'short'
                    ? ' До терміну вже не встигаєте — варіанти в «Що можна зробити».'
                    : ''
              }`
            : `Ще ${money(left, cur)} до кінця місяця — з того, що ще надійде.${payoff ? ' Обов’язкові платежі — у цій сумі.' : ''}`}
      </p>
    </div>
  )
}
