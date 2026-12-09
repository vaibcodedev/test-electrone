import type { ReactElement } from 'react'
import { BriefcaseBusiness } from 'lucide-react'
import type { PortfolioCase } from '@shared/domain/freelance'
import { mdPreview } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import { bindMenu } from '@/components/common/record-menu'
import { caseMenu } from '../../../model/case-menu'

/**
 * A portfolio case in the list beside an open record: a small cover (an icon without one), the title, one line of the
 * case's words, the kind of task and the stack. Large tiles in a narrow pane left tall empty frames.
 */
export function CaseRow({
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
      layout="row"
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={bindMenu(caseMenu, c, { onOpen })}
      data-case-row
    >
      <RecordCard.Media>
        <RecordCard.Frame aspect="16/10" className="w-20">
          <RecordCard.Image
            path={c.coverPath}
            top
            fallback={
              <div className="grid size-full place-items-center text-muted-foreground">
                <BriefcaseBusiness aria-hidden className="size-4" />
              </div>
            }
          />
        </RecordCard.Frame>
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'case', id: c.id }}>
        {c.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover />
      <RecordCard.Description className="line-clamp-1">
        {mdPreview(c.result || c.problem || c.whatDone) || (
          <MissingText>{NO_DESCRIPTION}</MissingText>
        )}
      </RecordCard.Description>
      {(c.niche || c.stack) && (
        <RecordCard.Meta className="gap-1.5">
          {c.niche && (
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
      )}
    </RecordCard>
  )
}
