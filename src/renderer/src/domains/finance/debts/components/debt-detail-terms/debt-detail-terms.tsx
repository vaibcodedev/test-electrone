import type { ReactElement } from 'react'
import { type Debt, type DebtPatch } from '@shared/domain/debts'
import { useInPlaceApi } from '@/api/query'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { DebtTermsFields } from '../debt-terms-fields'
import { DebtTermsView } from '../debt-terms-view'

export function Terms({ debt, save }: { debt: Debt; save: (p: DebtPatch) => void }): ReactElement {
  const readOnly = useReadOnly()
  // The same query as the history list (shared cache): the first entry's date bounds «Станом на».
  const { data: history } = useInPlaceApi('debts', 'history', debt.id)
  const firstEntryAt = history?.length ? Math.min(...history.map((h) => h.at)) : null
  return (
    <section className="flex flex-col gap-3">
      <SectionLabel>Умови</SectionLabel>
      {readOnly ? (
        <DebtTermsView debt={debt} />
      ) : (
        <DebtTermsFields
          value={debt}
          firstEntryAt={debt.entryCount > 0 ? (firstEntryAt ?? debt.startAt) : null}
          // An emptied balance is not a value: the field shows its own error and nothing is saved.
          onChange={({ startBalance, ...rest }) =>
            save(startBalance === null ? rest : { ...rest, startBalance })
          }
        />
      )}
    </section>
  )
}
