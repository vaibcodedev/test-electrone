import type { ReactElement } from 'react'
import { Flame, SquareKanban } from 'lucide-react'
import type { Idea } from '@shared/domain/ideas'
import { fmtRelative } from '@/lib/format/format'
import { TagList } from '@/components/common/record/tags'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { IDEA_STATUS_BADGE, IDEA_STATUS_LABEL, IMPACT_LABEL } from '../../model/labels'
import { ON_INK } from '../../model/constants'

/** The row's content: title and impact, status · board · time, tags. */
export function IdeaRowBody({
  idea,
  active
}: {
  idea: Pick<Idea, 'id' | 'title' | 'impact' | 'status' | 'boardId' | 'updatedAt' | 'tags'>
  active: boolean
}): ReactElement {
  return (
    <>
      <div className="flex items-start gap-2">
        <span className="flex min-w-0 flex-1 items-start gap-1.5">
          <span className="line-clamp-2 min-w-0 text-body leading-snug font-medium">
            {idea.title}
          </span>
          <FavoriteMark entity={{ type: 'idea', id: idea.id }} onInk={active} className="mt-0.5" />
        </span>
        {idea.impact > 0 && (
          <Badge variant="soft" className={cn('shrink-0', ON_INK)}>
            <Flame />
            {IMPACT_LABEL[idea.impact]}
          </Badge>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <Badge
          variant={IDEA_STATUS_BADGE[idea.status]}
          className={cn(idea.status === 'dropped' && 'text-muted-foreground', ON_INK)}
        >
          {IDEA_STATUS_LABEL[idea.status]}
        </Badge>
        {idea.boardId && (
          <Badge variant="soft" className={ON_INK}>
            <SquareKanban /> На дошці
          </Badge>
        )}
        <span className={cn('text-meta', active ? 'text-ink-muted' : 'text-muted-foreground')}>
          {fmtRelative(idea.updatedAt)}
        </span>
      </div>
      {idea.tags.length > 0 && <TagList tags={idea.tags} className="mt-1.5" max={3} />}
    </>
  )
}
