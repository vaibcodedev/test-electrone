import { type ReactElement } from 'react'
import { openUrl } from '@/lib/platform/open-url'
import { useNavigate } from 'react-router'
import { ArrowRight, CalendarDays, Video } from 'lucide-react'
import type { StageWithApplication } from '@shared/domain/jobs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { IconAction } from '@/components/common/actions/icon-action'
import { EventDate } from '@/components/common/data/event-date'
import type { RowMeasure } from '@/components/common/data/window-spacer'
import {
  STAGE_KIND_LABEL,
  STAGE_STATUS_LABEL,
  STAGE_STATUS_VARIANT,
  stageDate,
  stageRowText
} from '../../../model/labels'

export function StageItem({
  stage,
  past,
  measure
}: {
  stage: StageWithApplication
  past?: boolean
  /** Set while the list is windowed: the virtualizer measures the row. */
  measure?: RowMeasure
}): ReactElement {
  const navigate = useNavigate()
  const t = stageDate(stage)
  const eventId =
    stage.kind === 'test_task' ? (stage.deadlineEventId ?? stage.eventId) : stage.eventId
  const isLink = /^https?:\/\//i.test(stage.location)
  const text = stageRowText(stage)
  // Upcoming: the type is the badge. Past: the badge is the outcome, so the type leads the second line.
  const description = past
    ? [STAGE_KIND_LABEL[stage.kind], text.description].filter(Boolean).join(' · ')
    : text.description
  return (
    <Item variant="muted" size="sm" className="gap-3" {...measure}>
      <EventDate when={t} className="bg-card" />
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full truncate">{text.title}</ItemTitle>
        {description && (
          <ItemDescription className="truncate text-caption">{description}</ItemDescription>
        )}
      </ItemContent>
      <ItemActions className="gap-1">
        {past ? (
          <Badge variant={STAGE_STATUS_VARIANT[stage.status]}>
            {STAGE_STATUS_LABEL[stage.status]}
          </Badge>
        ) : (
          <Badge variant={stage.kind === 'test_task' ? 'warn' : 'info'}>
            {STAGE_KIND_LABEL[stage.kind]}
          </Badge>
        )}
        {!past && isLink && (
          <IconAction
            label={stage.kind === 'test_task' ? 'Відкрити завдання' : 'Підключитися'}
            onClick={() => void openUrl(stage.location)}
          >
            <Video />
          </IconAction>
        )}
        {eventId && (
          <IconAction
            label="Відкрити в календарі"
            onClick={() => navigate(`/calendar?open=${eventId}`)}
          >
            <CalendarDays />
          </IconAction>
        )}
        <Button
          variant="subtle"
          size="xs"
          onClick={() => navigate(`/jobs/applications?open=${stage.applicationId}`)}
        >
          Вакансія <ArrowRight />
        </Button>
      </ItemActions>
    </Item>
  )
}
