import type { ReactElement } from 'react'
import { SquareKanban } from 'lucide-react'
import type { Idea } from '@shared/domain/ideas'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLine } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { NO_DESCRIPTION } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import { TagList } from '@/components/common/record/tags'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { IDEA_STATUS_BADGE, IDEA_STATUS_LABEL } from '../../model/labels'
import { ON_INK } from '../../model/constants'
import { ImpactFlames } from '../impact-flames'

/**
 * The row's content: title and impact (flames, as on the tile), one line of the description (or what is missing, as on
 * the tile), one meta line: status · board · tags … time.
 */
export function IdeaRowBody({
  idea,
  active
}: {
  idea: Pick<Idea, 'id' | 'title' | 'body' | 'impact' | 'status' | 'boardId' | 'updatedAt' | 'tags'>
  active: boolean
}): ReactElement {
  const text = textPreviewLine(idea.body, idea.title)
  return (
    <>
      <div className="flex items-start gap-2">
        <span className="flex min-w-0 flex-1 items-start gap-1.5">
          <span className="line-clamp-2 min-w-0 text-body leading-snug font-medium">
            {idea.title}
          </span>
          <FavoriteMark entity={{ type: 'idea', id: idea.id }} onInk={active} className="mt-0.5" />
        </span>
        <ImpactFlames impact={idea.impact} className={ON_INK} />
      </div>
      <div
        className={cn(
          'mt-1 line-clamp-1 text-caption',
          active ? 'text-ink-muted' : 'text-muted-foreground'
        )}
      >
        {text ? (
          <PreviewText body={idea.body} title={idea.title} inline />
        ) : (
          <MissingText onInk={active}>{NO_DESCRIPTION}</MissingText>
        )}
      </div>
      {/* One meta line like notes and problems: the time stays on the right, tags give way first. */}
      <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
        <Badge
          variant={IDEA_STATUS_BADGE[idea.status]}
          className={cn('shrink-0', idea.status === 'dropped' && 'text-muted-foreground', ON_INK)}
        >
          {IDEA_STATUS_LABEL[idea.status]}
        </Badge>
        {idea.boardId && (
          <Badge variant="soft" truncate className={cn('min-w-0 shrink', ON_INK)}>
            <SquareKanban /> На дошці
          </Badge>
        )}
        <div className="flex min-w-0 flex-1 shrink-[8] overflow-hidden">
          <TagList tags={idea.tags} max={2} className="flex-nowrap" />
        </div>
        <span
          className={cn(
            'ml-auto shrink-0 text-meta whitespace-nowrap',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {fmtRelative(idea.updatedAt)}
        </span>
      </div>
    </>
  )
}
