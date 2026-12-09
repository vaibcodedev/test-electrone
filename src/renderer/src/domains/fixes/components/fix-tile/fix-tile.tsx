import type { ReactElement } from 'react'
import type { Fix } from '@shared/domain/fixes'
import { cn } from '@/lib/utils'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLine } from '@/lib/format/text-preview'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { TextTileFooter } from '@/components/common/record/text-tile-footer'
import { FIT_SHRINK } from '@/components/common/data/fit-row'
import { TagList } from '@/components/common/record/tags'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { firstLine } from '../../model/first-line'
import { NO_DETAILS } from '../../model/constants'

/**
 * An error in the grid («Плитки»): title, the error's first line in mono (two lines at most), the solution below it,
 * then one bottom row — «Не вирішено» (only the state that needs attention is marked), where it happened, tags,
 * the time.
 */
export function FixTile({
  fix,
  active,
  onOpen,
  menu
}: {
  fix: Pick<
    Fix,
    'id' | 'title' | 'errorText' | 'solution' | 'resolved' | 'context' | 'tags' | 'updatedAt'
  >
  active: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const error = firstLine(fix.errorText)
  const solution = textPreviewLine(fix.solution)
  return (
    <RecordCard
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      className={TEXT_TILE.card}
      data-fix-tile
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'fix', id: fix.id }}>
        {fix.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover />
      {error ? (
        <RecordCard.Description className="mt-1.5 line-clamp-2 font-mono text-meta break-all">
          {error}
        </RecordCard.Description>
      ) : (
        !solution && (
          <RecordCard.Description className={TEXT_TILE.preview}>
            <MissingText>{NO_DETAILS}</MissingText>
          </RecordCard.Description>
        )
      )}
      {solution && (
        <RecordCard.Body
          className={cn(
            'mt-1.5 text-caption wrap-anywhere text-muted-foreground',
            error ? 'line-clamp-1' : 'line-clamp-3'
          )}
        >
          {solution}
        </RecordCard.Body>
      )}
      <TextTileFooter time={fmtRelative(fix.updatedAt)}>
        {!fix.resolved && <Badge variant={active ? 'soft' : 'destructive'}>Не вирішено</Badge>}
        {fix.context && (
          <Badge variant="outline" truncate className={FIT_SHRINK}>
            {fix.context}
          </Badge>
        )}
        {fix.tags.length > 0 && <TagList tags={fix.tags} max={2} className={TEXT_TILE.tags} />}
      </TextTileFooter>
    </RecordCard>
  )
}
