import type { ReactElement } from 'react'
import type { BoardSummary } from '@shared/domain/boards'
import { fmtRelative, mdPreview } from '@/lib/format/format'
import { TagList } from '@/components/common/record/tags'
import { Badge } from '@/components/ui/badge'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'

/** A board in the grid: title, description, marks, progress of its cards. */
export function BoardTile({
  board,
  menu
}: {
  board: BoardSummary
  menu: RecordMenuBinding
}): ReactElement {
  const done = board.cardCount
    ? `Готово ${board.doneCount} з ${board.cardCount}`
    : 'Поки без карток'
  return (
    <RecordCard menu={menu} archived={board.archived} className="min-h-47">
      <RecordCard.Title
        to={`/boards/${board.id}`}
        entity={{ type: 'board', id: board.id }}
        className="font-display text-stat-sm font-normal"
      >
        {board.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      <RecordCard.Description>
        {mdPreview(board.description) || <MissingText>{NO_DESCRIPTION}</MissingText>}
      </RecordCard.Description>
      <RecordCard.Badges>
        {board.overdueCount > 0 && (
          <Badge variant="destructive">{board.overdueCount} прострочено</Badge>
        )}
        {board.archived && <Badge variant="outline">Архів</Badge>}
        {board.tags.length > 0 && <TagList tags={board.tags} max={3} />}
      </RecordCard.Badges>
      <RecordCard.Progress value={board.doneCount} total={board.cardCount} label={done} />
      <RecordCard.Meta className="justify-between">
        <span className="min-w-0 truncate">{done}</span>
        <span className="shrink-0">{fmtRelative(board.updatedAt)}</span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
