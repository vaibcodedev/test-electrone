import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Plus, Rocket } from 'lucide-react'
import type { Checklist } from '@shared/domain/checklists'
import { mdPreview, plural } from '@/lib/format/format'
import { TagList } from '@/components/common/record/tags'
import { Button } from '@/components/ui/button'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import { bindMenu } from '@/components/common/record-menu'
import { checklistMenu } from '../../../model/menu'

/** A template in the grid: name, three lines of description, tags, «Запустити» and the count of its steps. */
export function TemplateCard({
  item,
  onLaunch
}: {
  item: Checklist
  onLaunch: () => void
}): ReactElement {
  const navigate = useNavigate()
  const empty = item.total === 0
  return (
    <RecordCard menu={bindMenu(checklistMenu, item, { onLaunch })} className="min-h-47.5">
      <RecordCard.Title
        to={`/checklists/${item.id}`}
        entity={{ type: 'checklist', id: item.id }}
        className="font-display text-stat-sm font-normal"
      >
        {item.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      {/* Three lines: two left the cards half empty. */}
      <RecordCard.Description className="line-clamp-3">
        {mdPreview(item.description) || <MissingText>{NO_DESCRIPTION}</MissingText>}
      </RecordCard.Description>
      <RecordCard.Badges>
        {item.tags.length > 0 && <TagList tags={item.tags} max={3} />}
      </RecordCard.Badges>
      <RecordCard.Meta className="mt-4 justify-between">
        {/* An empty template would launch a «0 з 0» run: lead straight to the add field instead. */}
        <Button
          variant="subtle"
          size="sm"
          onClick={() => (empty ? void navigate(`/checklists/${item.id}?add=1`) : onLaunch())}
        >
          {empty ? <Plus /> : <Rocket />} {empty ? 'Додати пункти' : 'Запустити'}
        </Button>
        {!empty && (
          <span className="shrink-0 tabular-nums">
            {item.total} {plural(item.total, ['пункт', 'пункти', 'пунктів'])}
          </span>
        )}
      </RecordCard.Meta>
    </RecordCard>
  )
}
