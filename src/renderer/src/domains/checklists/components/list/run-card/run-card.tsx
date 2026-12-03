import type { ReactElement } from 'react'
import type { Checklist } from '@shared/domain/checklists'
import { fmtRelative } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { checklistMenu } from '../../../model/menu'

/** A run in the grid: its name, «Готово» / «У процесі», the ticks as segments and «Готово X з Y». */
export function RunCard({ item }: { item: Checklist }): ReactElement {
  const complete = item.total > 0 && item.done === item.total
  const done = item.total ? `Готово ${item.done} з ${item.total}` : 'Поки без пунктів'
  return (
    <RecordCard menu={bindMenu(checklistMenu, item, {})} className="min-h-37.5">
      <RecordCard.Title
        to={`/checklists/${item.id}`}
        entity={{ type: 'checklist', id: item.id }}
        className="font-display text-stat-sm font-normal"
      >
        {item.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      <RecordCard.Badges>
        <Badge variant={complete ? 'success' : 'info'}>{complete ? 'Готово' : 'У процесі'}</Badge>
      </RecordCard.Badges>
      <RecordCard.Progress value={item.done} total={item.total} label={done} />
      <RecordCard.Meta className="justify-between">
        <span className="min-w-0 truncate">{done}</span>
        <span className="shrink-0">{fmtRelative(item.updatedAt)}</span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
