import { useState, type ReactElement } from 'react'
import { planProblem, type Plan, type PlanPatch } from '@shared/domain/plans'
import type { PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/api/query'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { PlanFields } from '../plan-fields'
import { type PlanFieldsValue } from '../../model/types'

const FIELDS: (keyof PlanFieldsValue)[] = [
  'kind',
  'amount',
  'currency',
  'deadline',
  'startMonth',
  'saved',
  'savedCurrency',
  'cushionMonths',
  'debtIds',
  'debtOrder'
]

/**
 * In «Редагувати»: the plan's question as a draft — saved whole once it makes sense, so switching «Закрити борги» to
 * «Відкласти суму» waits for the sum instead of being refused. While it doesn't, the reason is shown and marked invalid:
 * «Зберегти» waits too. «Уже відкладено» shows what is there now (contributions added, a payoff plan's payments
 * taken): a changed figure is a new statement as of today.
 */
export function Fields({
  p,
  r,
  base
}: {
  p: Plan
  r: PlanResult
  base: PlanFieldsValue['currency']
}): ReactElement | null {
  const readOnly = useReadOnly()
  const update = useApiMutation('plans', 'update')
  // Unknown without a rate: the stored figure is not what is left (payments may come off it), so it isn't offered.
  const record = {
    ...Object.fromEntries(FIELDS.map((k) => [k, p[k]])),
    saved: r.savedField ?? p.saved,
    savedCurrency: r.savedCurrency
  } as PlanFieldsValue
  const key = JSON.stringify(record)
  // The draft starts from the record and starts again whenever the record changes (an applied option, «Скасувати»,
  // a save) or editing starts: a stale draft would send old values back with the next change.
  const [s, setS] = useState({ key, editing: !readOnly, start: record, draft: record })
  if (s.key !== key || s.editing !== !readOnly)
    setS({ key, editing: !readOnly, start: record, draft: record })
  if (readOnly) return null
  const problem = planProblem(s.draft)
  return (
    <section className="flex flex-col gap-3">
      <SectionLabel>План</SectionLabel>
      <PlanFields
        value={s.draft}
        base={base}
        savedUnknown={
          r.savedField === null
            ? 'Скільки лишилось, видно, коли є курси (вище): без них поле не змінюється'
            : undefined
        }
        onChange={(patch) => {
          const next = { ...s.draft, ...patch }
          setS({ ...s, draft: next })
          if (planProblem(next)) return
          // Only what changed from where this draft started.
          const changed = Object.fromEntries(
            FIELDS.filter((k) => JSON.stringify(next[k]) !== JSON.stringify(s.start[k])).map(
              (k) => [k, next[k]]
            )
          ) as PlanPatch
          // The currency of «Уже відкладено» goes with the amount shown, never alone.
          if (changed.savedCurrency !== undefined) changed.saved = next.saved ?? 0
          if (Object.keys(changed).length) update.mutate({ id: p.id, patch: changed })
        }}
      />
      {problem && (
        <p role="alert" data-invalid="true" className="text-caption text-destructive">
          {problem}
        </p>
      )}
    </section>
  )
}
