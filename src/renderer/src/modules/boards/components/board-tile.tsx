import type { ReactElement } from 'react'
import { Link } from 'react-router'
import type { BoardSummary } from '@shared/domain/boards'
import { fmtRelative, mdPreview } from '@/lib/format/format'
import { SegmentBar } from '@/components/common/data/segment-bar'
import { TagList } from '@/components/common/record/tags'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import type { RecordMenuBinding } from '@/features/record-menu/model'
import { RecordMenuTile } from '@/features/record-menu/record-menu'

/** A board in the grid: title, description, marks, progress of its cards. */
export function BoardTile({
  board,
  menu
}: {
  board: BoardSummary
  menu: RecordMenuBinding
}): ReactElement {
  const marked = board.overdueCount > 0 || board.archived || board.tags.length > 0
  return (
    <RecordMenuTile menu={menu} buttonClassName="absolute top-4 right-4">
      <Card
        className={cn(
          // The overlay link takes the focus, so the tile draws the same inner ring that `tile` gives on focus-visible.
          'tile group relative h-full min-h-47 gap-0 p-5 has-[a:focus-visible]:shadow-[inset_0_0_0_2px_var(--ring)]',
          board.archived && 'opacity-55'
        )}
      >
        <Link
          to={`/boards/${board.id}`}
          className="absolute inset-0 rounded-3xl outline-none"
          aria-label={board.title}
        />
        {/* The title is always first, so titles of one row line up whatever badges a board has. */}
        <div className="flex min-w-0 items-start gap-1.5 pr-7">
          <CardTitle
            title={board.title}
            className="font-display line-clamp-2 min-w-0 text-stat-sm leading-tight font-normal text-foreground"
          >
            {board.title}
          </CardTitle>
          <FavoriteMark entity={{ type: 'board', id: board.id }} className="mt-1.5" />
        </div>
        {board.description && (
          <CardDescription className="mt-1 line-clamp-2 text-caption">
            {mdPreview(board.description)}
          </CardDescription>
        )}
        <div className="mt-auto pt-4">
          {/* Not positioned: the overlay link stays on top, so a click on the badges opens the board too. */}
          {marked && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {board.overdueCount > 0 && (
                <Badge variant="destructive">{board.overdueCount} прострочено</Badge>
              )}
              {board.archived && <Badge variant="outline">Архів</Badge>}
              {board.tags.length > 0 && <TagList tags={board.tags} max={3} />}
            </div>
          )}
          {/* One segment per card (up to 8), so the bar reads as "how many are done". */}
          {board.cardCount > 0 && (
            <SegmentBar
              value={board.doneCount}
              total={board.cardCount}
              segments={Math.min(board.cardCount, 8)}
            />
          )}
          <div className="mt-1.5 flex justify-between gap-3 text-meta text-muted-foreground">
            <span className="min-w-0 truncate">
              {board.cardCount
                ? `Готово ${board.doneCount} з ${board.cardCount}`
                : 'Поки без карток'}
            </span>
            <span className="shrink-0">{fmtRelative(board.updatedAt)}</span>
          </div>
        </div>
      </Card>
    </RecordMenuTile>
  )
}
