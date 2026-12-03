import type { ReactElement } from 'react'
import { debtInputSchema, type Debt, type DebtPatch } from '@shared/domain/debts'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { Badge } from '@/components/ui/badge'
import { AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { DebtEstimate } from '../debt-estimate'
import { DIRECTION_LABEL, KIND_LABEL } from '../../model/labels'
import { StatusBadge } from '../status-badge'
import { BalanceBlock } from '../balance-block'
import { History } from '../debt-history'
import { Terms } from '../debt-detail-terms'

const L = limitsOf(debtInputSchema)

export function DebtDetail({ debt, onClose }: { debt: Debt; onClose: () => void }): ReactElement {
  const entity = { type: 'debt' as const, id: debt.id }
  const update = useApiMutation('debts', 'update')
  const remove = useApiMutation('debts', 'remove', {
    onSuccess: () => toastTrashed('Борг переміщено в кошик', entity)
  })
  const save = (patch: DebtPatch): void => update.mutate({ id: debt.id, patch })
  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(debt.id)}
      emptyHint={false}
      headerExtra={
        <>
          <Badge variant="outline">{DIRECTION_LABEL[debt.direction]}</Badge>
          <Badge variant="outline">{KIND_LABEL[debt.kind]}</Badge>
          <StatusBadge debt={debt} />
        </>
      }
      aside={<EntityAside entity={entity} createdAt={debt.createdAt} updatedAt={debt.updatedAt} />}
    >
      <EditorStack className="@container">
        <AutoTitle
          value={debt.title}
          onSave={(title) => save({ title })}
          maxLength={L.title}
          placeholder="Кому винен"
        />
        <BalanceBlock debt={debt} />
        <History debt={debt} />
        {debt.status === 'open' && <DebtEstimate key={debt.balance} debt={debt} />}
        <Terms debt={debt} save={save} />
        <AutoMarkdown
          label="Нотатка"
          value={debt.note}
          onSave={(note) => save({ note })}
          placeholder="Номер договору, умови, домовленості"
          maxLength={L.note}
          minHeight="80px"
        />
      </EditorStack>
    </DetailPane>
  )
}
