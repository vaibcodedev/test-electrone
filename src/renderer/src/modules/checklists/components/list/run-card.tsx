import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import type { Checklist } from '@shared/domain/checklists'
import { fmtRelative } from '@/lib/format/format'
import { ProgressLine } from '@/components/common/data/progress-line'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { Badge } from '@/components/ui/badge'
import { Card, CardTitle } from '@/components/ui/card'
import { clickableProps } from '@/lib/platform/clickable'
import { bindMenu } from '@/components/common/record-menu'
import { RecordMenuTile } from '@/components/common/record-menu'
import { checklistMenu } from '../../model/menu'

export function RunCard({ item }: { item: Checklist }): ReactElement {
  const navigate = useNavigate()
  const open = (): void => {
    void navigate(`/checklists/${item.id}`)
  }
  const complete = item.total > 0 && item.done === item.total
  return (
    <RecordMenuTile
      menu={bindMenu(checklistMenu, item, {})}
      buttonClassName="absolute top-4 right-4"
    >
      <Card {...clickableProps(open)} className="tile h-full min-h-37.5 gap-0 p-5">
        <div className="flex min-w-0 items-start gap-1.5 pr-7">
          <CardTitle
            title={item.title}
            className="font-display line-clamp-2 min-w-0 text-stat-sm leading-tight font-normal"
          >
            {item.title}
          </CardTitle>
          <FavoriteMark entity={{ type: 'checklist', id: item.id }} className="mt-1.5" />
        </div>
        <div className="mt-auto flex flex-col gap-2 pt-4">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={complete ? 'success' : 'info'}>
              {complete ? 'Готово' : 'У процесі'}
            </Badge>
            <span className="min-w-0 truncate text-meta text-muted-foreground">
              {fmtRelative(item.updatedAt)}
            </span>
          </div>
          {item.total > 0 ? (
            <ProgressLine value={item.done} total={item.total} />
          ) : (
            <span className="text-caption text-muted-foreground">Поки без пунктів</span>
          )}
        </div>
      </Card>
    </RecordMenuTile>
  )
}
