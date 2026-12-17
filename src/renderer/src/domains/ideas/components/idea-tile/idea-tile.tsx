import type { ReactElement } from 'react'
import { SquareKanban } from 'lucide-react'
import type { Idea } from '@shared/domain/ideas'
import { cn } from '@/lib/utils'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLines } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Badge } from '@/components/ui/badge'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { TextTileFooter } from '@/components/common/record/text-tile-footer'
import { TagList } from '@/components/common/record/tags'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { IDEA_STATUS_BADGE, IDEA_STATUS_LABEL } from '../../model/labels'
import { ImpactFlames } from '../impact-flames'

/**
 * An idea in the grid («Плитки»): title with its impact (flames, one per level, the word in the tooltip) in the
 * corner, three lines of its description, then one bottom row — status, «На дошці», tags, the time. Statuses keep
 * their row tones; on the open (ink) tile they are a neutral tint, like the row.
 */
export function IdeaTile({
  idea,
  active,
  onOpen,
  menu
}: {
  idea: Pick<Idea, 'id' | 'title' | 'body' | 'impact' | 'status' | 'boardId' | 'updatedAt' | 'tags'>
  active: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  return (
    <RecordCard
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      className={TEXT_TILE.card}
      data-idea-tile
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'idea', id: idea.id }}>
        {idea.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover>
        <ImpactFlames impact={idea.impact} />
      </RecordCard.Menu>
      <RecordCard.Description className={TEXT_TILE.preview}>
        {textPreviewLines(idea.body, idea.title) ? (
          <PreviewText body={idea.body} title={idea.title} />
        ) : (
          <MissingText>{NO_DESCRIPTION}</MissingText>
        )}
      </RecordCard.Description>
      <TextTileFooter time={fmtRelative(idea.updatedAt)}>
        <Badge
          variant={active ? 'soft' : IDEA_STATUS_BADGE[idea.status]}
          className={cn(idea.status === 'dropped' && 'text-muted-foreground')}
        >
          {IDEA_STATUS_LABEL[idea.status]}
        </Badge>
        {idea.boardId && (
          <Badge variant="soft">
            <SquareKanban /> На дошці
          </Badge>
        )}
        {idea.tags.length > 0 && <TagList tags={idea.tags} max={2} className={TEXT_TILE.tags} />}
      </TextTileFooter>
    </RecordCard>
  )
}
