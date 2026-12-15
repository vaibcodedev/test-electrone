import { useState, type ReactElement } from 'react'
import { type ApplicationPatch } from '@shared/domain/jobs'
import type { Currency } from '@shared/domain/crm'
import { NumberInput } from '@/components/common/form/number-input'
import { Field } from '@/components/common/form/field'
import { APPLICATION_R } from '../../../model/limits'

/**
 * Salary «від … до …». The pair is saved only when it makes sense: «від» above «до» stays in the
 * fields with an error under «до» and isn't saved until one of them is fixed.
 */
export function SalaryFields({
  min,
  max,
  currency,
  patch
}: {
  min: number | null
  max: number | null
  currency: Currency
  patch: (p: ApplicationPatch) => void
}): ReactElement {
  const [draft, setDraft] = useState({ min, max })
  // The server value changed («Скасувати», another window): adopt it during render, not in an effect.
  const [src, setSrc] = useState({ min, max })
  if (src.min !== min || src.max !== max) {
    setSrc({ min, max })
    setDraft({ min, max })
  }
  const inverted = draft.min !== null && draft.max !== null && draft.min > draft.max
  const commit = (next: { min: number | null; max: number | null }): void => {
    setDraft(next)
    if (next.min !== null && next.max !== null && next.min > next.max) return
    const p: ApplicationPatch = {}
    if (next.min !== min) p.salaryMin = next.min
    if (next.max !== max) p.salaryMax = next.max
    if (Object.keys(p).length) patch(p)
  }
  return (
    <>
      <Field label="Зарплата від">
        <NumberInput
          allowEmpty
          currency={currency}
          integer
          {...APPLICATION_R.salaryMin}
          value={draft.min}
          aria-invalid={inverted || undefined}
          onChange={(v) => commit({ ...draft, min: v })}
        />
      </Field>
      <Field label="до" error={inverted ? '«До» менше, ніж «від»' : undefined}>
        <NumberInput
          allowEmpty
          currency={currency}
          integer
          {...APPLICATION_R.salaryMax}
          value={draft.max}
          aria-invalid={inverted || undefined}
          onChange={(v) => commit({ ...draft, max: v })}
        />
      </Field>
    </>
  )
}
