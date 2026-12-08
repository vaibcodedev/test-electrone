import type { ReactElement } from 'react'
import type { Debt } from '@shared/domain/debts'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { debtMenu } from '../../model/menu'
import { DIRECTION_LABEL } from '../../model/labels'
import { debtFigures, debtTerms } from '../../model/debt-row'
import { StatusBadge } from '../status-badge'
import { DebtProgress } from '../debt-progress'

/**
 * A debt in the list (Фінанси › Борги), the same row-table as a project's (RecordCard `table`): the name and the
 * kind, who owes whom with the status («Прострочено», «Закрито»), the bar of this month's payment with its caption,
 * «⋯», the windows «Залишок» and «Платіж». The columns line up from row to row; beside an open debt the narrow
 * list stacks them. The whole row opens the debt beside the list (?open=).
 */
export function DebtRow({
  debt: d,
  active,
  onOpen
}: {
  debt: Debt
  active: boolean
  onOpen: () => void
}): ReactElement {
  return (
    <RecordCard
      menu={bindMenu(debtMenu, d, { onOpen })}
      layout="table"
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      data-debt-row
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'debt', id: d.id }}>
        {d.title}
      </RecordCard.Title>
      <RecordCard.Description className="line-clamp-1">{debtTerms(d)}</RecordCard.Description>
      <RecordCard.Badges>
        <Badge variant="soft">{DIRECTION_LABEL[d.direction]}</Badge>
        <StatusBadge debt={d} active={active} />
      </RecordCard.Badges>
      <RecordCard.Body>
        <DebtProgress debt={d} onInk={active} />
      </RecordCard.Body>
      <RecordCard.Figures items={debtFigures(d)} />
      <RecordCard.Menu onHover />
    </RecordCard>
  )
}
