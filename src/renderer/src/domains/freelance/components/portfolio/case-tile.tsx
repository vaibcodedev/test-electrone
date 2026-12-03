import type { ReactElement } from 'react'
import type { PortfolioCase } from '@shared/domain/freelance'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { caseMenu } from '../../model/case-menu'
import { CoverlessPreview } from './coverless-preview'

/**
 * A portfolio case in the grid: the cover (a screenshot's top, or the case's own words when there is none), the
 * title, then the kind of task and the stack. The case open beside the grid is the ink card.
 */
export function CaseTile({
  c,
  active,
  onOpen
}: {
  c: PortfolioCase
  active: boolean
  onOpen: () => void
}): ReactElement {
  return (
    <RecordCard
      layout="media"
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={bindMenu(caseMenu, c, { onOpen })}
    >
      <RecordCard.Media>
        <RecordCard.Frame aspect="16/10">
          <RecordCard.Image path={c.coverPath} top fallback={<CoverlessPreview c={c} />} />
        </RecordCard.Frame>
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'case', id: c.id }}>
        {c.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      <RecordCard.Meta className="gap-1.5">
        {c.niche && (
          // The stack gives way first: shrinking together left the kind as «тип…».
          <Badge
            variant="soft"
            truncate
            className={c.stack ? 'max-w-3/5 shrink-0' : 'shrink-0'}
            title={`Тип завдання: ${c.niche}`}
          >
            {c.niche}
          </Badge>
        )}
        {c.stack && (
          <span className="min-w-0 truncate" title={c.stack}>
            {c.stack}
          </span>
        )}
      </RecordCard.Meta>
    </RecordCard>
  )
}
