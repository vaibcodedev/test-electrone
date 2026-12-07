import { useMemo, useState, type ReactNode, type ReactElement } from 'react'
import { usePageFill } from '@/components/layouts/page'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { DropZone } from '@/components/common/data/drop-zone'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Application, ApplicationStatus, JobBoard } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { useStatusOverrides } from '@/hooks/record/use-status-overrides'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ACTIVE_APP_STATUSES, APP_STATUS_LABEL, CLOSED_APP_STATUSES } from '../../../model/labels'
import { ApplicationCard } from '../application-card'
import { applicationMenu } from '../../../model/application-menu'
import { bindMenu } from '@/components/common/record-menu'
import {
  DraggableRecordCard,
  SortableRecordCardOverlay
} from '@/components/common/record/record-card'
import { promptAfterStatusChange } from '../../../model/schedule-stage'
import { dropAnimation } from '@/lib/motion/motion'

function DraggableApplication({
  application,
  board,
  now,
  onOpen
}: {
  application: Application
  board?: JobBoard
  now: number
  onOpen: () => void
}): ReactElement {
  return (
    <DraggableRecordCard id={application.id}>
      <ApplicationCard
        application={application}
        board={board}
        now={now}
        onOpen={onOpen}
        menu={bindMenu(applicationMenu, application, { onOpen })}
      />
    </DraggableRecordCard>
  )
}

/** A column renders 30 cards at a time (it scrolls on its own); «Ще N» adds the next 30. */
function PagedCards<T>({
  items,
  render
}: {
  items: T[]
  render: (item: T) => ReactNode
}): ReactElement {
  const [limit, setLimit] = useState(30)
  const hidden = Math.max(0, items.length - limit)
  return (
    <>
      {(hidden ? items.slice(0, limit) : items).map(render)}
      {hidden > 0 && (
        <Button
          variant="subtle"
          size="sm"
          className="mx-auto my-1"
          onClick={() => setLimit((l) => l + 30)}
        >
          Ще {Math.min(hidden, 30)} з {hidden}
        </Button>
      )}
    </>
  )
}

/** Enter opens a card, so only Space picks it up for a keyboard drag. */
const KEYBOARD_CODES = { start: ['Space'], cancel: ['Escape'], end: ['Space'] }

/**
 * Vacancies kanban: one column per pipeline status plus a collapsed «Закриті» lane.
 * Dropping a card on a column changes its status (optimistic, rolled back on error).
 */
export function ApplicationBoard({
  applications,
  boards,
  onOpen
}: {
  applications: Application[]
  boards: JobBoard[]
  onOpen: (id: string) => void
}): ReactElement {
  const { overrides, set, drop } = useStatusOverrides<ApplicationStatus>(applications)
  // A page too short for its header and the board scrolls as one; the board then fills the visible height and keeps
  // its own columns' scroll (a banner above left it 40px).
  const { ref: fillRef, style: fillStyle } = usePageFill('bounded')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [closedOpen, setClosedOpen] = useState(false)
  const [now] = useState(() => Date.now())
  const update = useApiMutation('jobs', 'update', { onError: (_e, vars) => drop(vars.id) })
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { keyboardCodes: KEYBOARD_CODES })
  )
  const boardById = useMemo(() => new Map(boards.map((b) => [b.id, b])), [boards])

  const byStatus = useMemo(() => {
    const map = new Map<ApplicationStatus, Application[]>()
    for (const a of applications) {
      const s = overrides[a.id] ?? a.status
      map.set(s, [...(map.get(s) ?? []), a])
    }
    return map
  }, [applications, overrides])

  const closedCount = CLOSED_APP_STATUSES.reduce((n, s) => n + (byStatus.get(s)?.length ?? 0), 0)
  const active = activeId ? applications.find((a) => a.id === activeId) : undefined
  const showClosed = closedOpen || !!activeId

  const onDragStart = (e: DragStartEvent): void => setActiveId(String(e.active.id))
  const onDragEnd = (e: DragEndEvent): void => {
    setActiveId(null)
    const over = e.over?.id ? String(e.over.id) : null
    if (!over?.startsWith('status:')) return
    const status = over.slice(7) as ApplicationStatus
    const id = String(e.active.id)
    const current = overrides[id] ?? applications.find((a) => a.id === id)?.status
    if (!current || current === status) return
    set(id, status)
    update.mutate({ id, patch: { status } })
    // Moved to «Співбесіда» / «Тестове» with nothing scheduled → offer to put it in the calendar.
    const app = applications.find((a) => a.id === id)
    if (app) promptAfterStatusChange(app, status)
  }

  const renderCard = (a: Application): ReactNode => (
    <DraggableApplication
      key={a.id}
      application={a}
      board={a.boardId ? boardById.get(a.boardId) : undefined}
      now={now}
      onOpen={() => onOpen(a.id)}
    />
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div
        ref={fillRef}
        style={fillStyle}
        className="flex h-full min-h-0 gap-3 overflow-x-auto pb-2"
      >
        {ACTIVE_APP_STATUSES.map((status) => {
          const list = byStatus.get(status) ?? []
          return (
            <Card key={status} className="flex w-65 shrink-0 flex-col gap-2 rounded-3xl px-2 py-3">
              <div className="flex items-center gap-2 px-2">
                <span className="text-body font-medium">{APP_STATUS_LABEL[status]}</span>
                <span className="text-caption text-muted-foreground tabular-nums">
                  {list.length}
                </span>
              </div>
              <DropZone
                id={`status:${status}`}
                className="overflow-y-auto"
                empty={list.length === 0}
              >
                <PagedCards items={list} render={renderCard} />
              </DropZone>
            </Card>
          )
        })}

        <Card
          className={cn(
            'flex shrink-0 flex-col gap-2 rounded-3xl px-2 py-3',
            showClosed ? 'w-65' : 'w-14 items-center'
          )}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setClosedOpen(!closedOpen)}
            className={cn(
              'text-body',
              showClosed ? 'justify-between' : 'h-auto flex-col gap-2 px-1 py-2'
            )}
            aria-expanded={showClosed}
          >
            {showClosed ? (
              <>
                <span className="flex items-center gap-2">
                  Закриті <span className="text-muted-foreground tabular-nums">{closedCount}</span>
                </span>
                <ChevronLeft />
              </>
            ) : (
              <>
                <ChevronRight />
                <span className="[writing-mode:vertical-rl]">Закриті</span>
                <Badge variant="soft">{closedCount}</Badge>
              </>
            )}
          </Button>
          {showClosed &&
            CLOSED_APP_STATUSES.map((status) => {
              const list = byStatus.get(status) ?? []
              return (
                <div key={status} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 px-2 text-caption text-muted-foreground">
                    {APP_STATUS_LABEL[status]} <span className="tabular-nums">{list.length}</span>
                  </div>
                  <DropZone id={`status:${status}`} compact className="bg-surface">
                    {list.map(renderCard)}
                  </DropZone>
                </div>
              )
            })}
        </Card>
      </div>
      <DragOverlay dropAnimation={dropAnimation()}>
        {active ? (
          <SortableRecordCardOverlay>
            <ApplicationCard
              application={active}
              board={active.boardId ? boardById.get(active.boardId) : undefined}
              now={now}
            />
          </SortableRecordCardOverlay>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
