import type { ReactElement } from 'react'
import { type IncomeKind } from '@shared/domain/finance'
import { Choice } from '@/components/common/form/choice'
import { KIND_OPTIONS } from '../../model/options'

/** What an income is: salary, a side job, a gift, a sale, other. */
export function IncomeKindSelect({
  id,
  value,
  onChange
}: {
  id?: string
  value: IncomeKind
  onChange: (k: IncomeKind) => void
}): ReactElement {
  return <Choice id={id} value={value} onChange={(k) => k && onChange(k)} options={KIND_OPTIONS} />
}
