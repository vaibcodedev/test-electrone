import { type ReactElement, useMemo, useState } from 'react'
import { addMonths, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from 'date-fns'
import type { CalendarItem } from '@shared/domain/calendar'
import { useApi } from '@/api/query'
import { LOCALE, capitalize } from '@/lib/format/format'
import { PeriodNav } from '@/components/common/data/period-nav'
import { provided } from '@/registry'
import { groupByDay, MonthGrid } from '@/components/common/data/month-grid'
import { hasTime, isOverdue } from '@shared/due'

/** Month grid of this board's cards by due date: the calendar's own grid, read-only, overdue cards in red. */
export function CalendarView({
  boardId,
  onOpenCard
}: {
  boardId: string
  onOpenCard: (id: string) => void
}): ReactElement {
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const gridStart = startOfWeek(month, { weekStartsOn: 1 })
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 1 })
  const { data: cards = [] } = useApi('cards', 'due', {
    from: gridStart.getTime(),
    to: gridEnd.getTime(),
    boardId
  })
  const byDay = useMemo(
    () =>
      groupByDay(
        cards.flatMap((c): CalendarItem[] =>
          c.dueAt
            ? [
                {
                  key: c.id,
                  source: 'card',
                  ref: { type: 'card', id: c.id },
                  title: c.title,
                  startAt: c.dueAt,
                  endAt: null,
                  allDay: !hasTime(c.dueAt),
                  color: isOverdue(c.dueAt, c.columnIsDone) ? 'var(--destructive)' : null,
                  done: c.columnIsDone
                }
              ]
            : []
        )
      ),
    [cards]
  )

  return (
    <div className="flex h-full min-h-0 flex-col px-8 pb-6">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="font-display min-w-48 text-stat-sm">
          {capitalize(format(month, 'LLLL yyyy', { locale: LOCALE }))}
        </h2>
        <PeriodNav
          onPrev={() => setMonth((m) => addMonths(m, -1))}
          onToday={() => setMonth(startOfMonth(new Date()))}
          onNext={() => setMonth((m) => addMonths(m, 1))}
        />
        {cards.length === 0 && (
          <span className="ml-auto text-caption text-muted-foreground">
            Цього місяця немає карток із дедлайном
          </span>
        )}
      </div>
      <MonthGrid
        cursor={month}
        from={gridStart}
        to={gridEnd}
        byDay={byDay}
        onItemClick={(i) => onOpenCard(i.ref.id)}
        itemMenu={provided('calendar.itemMenu')}
      />
    </div>
  )
}
