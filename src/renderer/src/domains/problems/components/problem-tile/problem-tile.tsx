import type { ReactElement } from 'react'
import type { Problem } from '@shared/domain/problems'
import { fmtRelative } from '@/lib/format/format'
import { isCodePreview, textPreviewLines } from '@/lib/format/text-preview'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { TextTileFooter } from '@/components/common/record/text-tile-footer'
import { FIT_SHRINK } from '@/components/common/data/fit-row'
import { TagList } from '@/components/common/record/tags'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { NO_SOLUTION } from '../../model/constants'

/**
 * A problem in the grid («Плитки»): title, then the solution (three lines at most) — what the record is kept for;
 * then one bottom row — «Шукаю рішення» (only the state that needs attention is marked), where, tags, the time.
 */
export function ProblemTile({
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
  const solution = textPreviewLines(problem.solution, problem.title)
  return (
    <RecordCard
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      className={TEXT_TILE.card}
      data-problem-tile
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'fix', id: problem.id }}>
        {problem.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover />
      {solution ? (
        <RecordCard.Description
          className={cn(
            TEXT_TILE.preview,
            isCodePreview(problem.solution, problem.title) && 'font-mono'
          )}
        >
          {solution}
        </RecordCard.Description>
      ) : (
        <RecordCard.Description className={TEXT_TILE.preview}>
          <MissingText>{NO_SOLUTION}</MissingText>
        </RecordCard.Description>
      )}
      <TextTileFooter time={fmtRelative(problem.updatedAt)}>
        {!problem.resolved && (
          <Badge variant={active ? 'soft' : 'destructive'}>Шукаю рішення</Badge>
        )}
        {problem.context && (
          <Badge variant="outline" truncate className={FIT_SHRINK}>
            {problem.context}
          </Badge>
        )}
        {problem.tags.length > 0 && (
          <TagList tags={problem.tags} max={2} className={TEXT_TILE.tags} />
        )}
      </TextTileFooter>
    </RecordCard>
  )
}
