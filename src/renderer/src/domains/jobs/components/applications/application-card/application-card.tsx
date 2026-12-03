import type { ReactElement } from 'react'
import { CalendarClock, CalendarPlus } from 'lucide-react'
import type { Application, JobBoard } from '@shared/domain/jobs'
import { daysSince } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { IconAction } from '@/components/common/actions/icon-action'
import { RecordCard } from '@/components/common/record/record-card'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { askToSchedule, needsSchedule } from '../../../model/schedule-stage'
import { agoLabel, salaryLabel, STAGE_KIND_SHORT, whenLabel } from '../../../model/labels'
import { BoardLabel } from '../../board-label'

/**
 * A vacancy on the pipeline kanban (RecordCard, compact, on its column's surface). Dragging is `DraggableRecordCard`
 * around it; the copy under the pointer comes without `onOpen` and `menu`.
 */
export function ApplicationCard({
  application: a,
  board,
  now,
  onOpen,
  menu
}: {
  application: Application
  board?: JobBoard
  now: number
  onOpen?: () => void
  menu?: RecordMenuBinding
}): ReactElement {
  const salary = salaryLabel(a.salaryMin, a.salaryMax, a.currency)
  const unscheduled = needsSchedule(a, a.status)
  const next = !unscheduled && a.nextStage
  const at = next ? next.at : null
  const nextSoon = at !== null && at - now < 2 * 86_400_000 && at > now - 3 * 3600_000
  return (
    <RecordCard density="compact" accent="nested" menu={menu}>
      <RecordCard.Title
        onOpen={onOpen}
        entity={{ type: 'application', id: a.id }}
        className="text-body"
      >
        {a.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover />
      <RecordCard.Description>{a.company}</RecordCard.Description>
      <RecordCard.Badges>
        {/* Interview / test status but nothing in the calendar yet. */}
        {unscheduled && <Badge variant="warn">без дати</Badge>}
        {unscheduled && (
          <IconAction
            label={a.status === 'test' ? 'Додати тестове з терміном' : 'Запланувати співбесіду'}
            onClick={() => askToSchedule(a, a.status)}
          >
            <CalendarPlus />
          </IconAction>
        )}
        {next && (
          <Badge truncate variant={nextSoon ? 'success' : 'info'}>
            <CalendarClock />
            {`${STAGE_KIND_SHORT[next.kind]}, ${whenLabel(next.at)}`}
          </Badge>
        )}
        {salary && (
          // Compact in the card, the exact range on hover (§10 «Числа в тексті»).
          <Badge variant="outline" title={salary}>
            {salaryLabel(a.salaryMin, a.salaryMax, a.currency, true)}
          </Badge>
        )}
      </RecordCard.Badges>
      <RecordCard.Meta className="justify-between">
        {board && <BoardLabel board={board} />}
        <span className="ml-auto shrink-0">
          {a.status === 'saved' ? 'не надіслано' : agoLabel(daysSince(a.appliedAt, now))}
        </span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
