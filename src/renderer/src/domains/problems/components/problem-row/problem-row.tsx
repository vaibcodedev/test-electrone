import type { ReactElement } from 'react'
import type { Problem } from '@shared/domain/problems'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLine } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { TagList } from '@/components/common/record/tags'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { NO_SOLUTION } from '../../model/constants'

/** A problem in the master list: title, the first line of the solution, one meta line. */
export function ProblemRow({
  problem,
  active,
  onOpen,
  menu
}: {
  problem: Pick<
    Problem,
    'id' | 'title' | 'solution' | 'resolved' | 'context' | 'tags' | 'updatedAt'
  >
  active: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const line = textPreviewLine(problem.solution, problem.title)
  return (
    <ListItem active={active} onClick={onOpen} menu={menu}>
      {/* Height follows content: title line, solution line (or what is missing), one meta line (status · place · tags … time).
          Only the unresolved state is marked: as a badge, not a coloured dot (docs/design-system.md → Чипы и строки). */}
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-body font-medium">{problem.title}</span>
        <FavoriteMark entity={{ type: 'problem', id: problem.id }} onInk={active} />
      </div>
      {line ? (
        <div
          className={cn(
            'mt-1 truncate text-meta',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          <PreviewText body={problem.solution} title={problem.title} inline />
        </div>
      ) : (
        // Not a value: said in words, on the same line, so the row keeps its height.
        <div className="mt-1 truncate text-meta">
          <MissingText onInk={active}>{NO_SOLUTION}</MissingText>
        </div>
      )}
      <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
        {!problem.resolved && (
          <Badge
            variant={active ? 'soft' : 'destructive'}
            className={cn('h-5 shrink-0', active && 'bg-ink-foreground/12 text-ink-foreground')}
          >
            Шукаю рішення
          </Badge>
        )}
        {problem.context && (
          <Badge
            variant="outline"
            truncate
            className={cn('h-5 max-w-40', active && 'border-ink-foreground/20 text-ink-foreground')}
          >
            {problem.context}
          </Badge>
        )}
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <TagList tags={problem.tags} max={2} className="flex-nowrap" />
        </div>
        <span
          className={cn(
            'ml-auto shrink-0 text-meta whitespace-nowrap',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {fmtRelative(problem.updatedAt)}
        </span>
      </div>
    </ListItem>
  )
}
