/**
 * Week agenda: a column per day. Custom layout (shadcn has no event calendar), composed of shadcn Card / Button.
 */
import type { ReactElement } from 'react'
import { eachDayOfInterval, format, isToday } from 'date-fns'
import { Plus } from 'lucide-react'
import type { CalendarItem } from '@shared/domain/calendar'
import { dayKey, LOCALE } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { RecordMenu } from '@/components/common/record-menu'
import { itemColor, timeOnDay } from '@/components/common/data/month-grid'
import { calendarItemMenu } from '../../model/menu'

export function WeekView({
  from,
  to,
  byDay,
  onDayClick,
  onItemClick
}: {
  from: Date
  to: Date
  byDay: Map<string, CalendarItem[]>
  onDayClick: (day: Date) => void
  onItemClick: (item: CalendarItem) => void
}): ReactElement {
  const days = eachDayOfInterval({ start: from, end: to })
  return (
    <div className="grid min-h-0 flex-1 grid-cols-7 gap-2">
      {days.map((day) => {
        const items = byDay.get(dayKey(day)) ?? []
        const today = isToday(day)
        return (
          <Card
            key={day.toISOString()}
            // Today = lime frame + lime date pill, same language as the month grid (an inverted ink column
            // turned into a blinding light strip in the dark theme).
            className={cn(
              'min-h-0 gap-0 rounded-3xl p-3',
              today && 'ring-2 ring-lime/70 ring-inset'
            )}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-caption text-muted-foreground capitalize">
                {format(day, 'EEEEEE', { locale: LOCALE })}
              </span>
              <span
                className={cn(
                  'font-display rounded-full px-2 py-0.5 text-stat-sm leading-none tabular-nums',
                  today && 'bg-lime text-lime-foreground'
                )}
                aria-current={today ? 'date' : undefined}
              >
                {format(day, 'd')}
              </span>
            </div>
            <div className="mt-3 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto scrollbar-gutter-auto">
              {items.map((item) => (
                <RecordMenu
                  asChild
                  key={item.key}
                  def={calendarItemMenu}
                  record={item}
                  ctx={{ onOpen: () => onItemClick(item) }}
                >
                  <Button
                    variant="ghost"
                    title={item.title}
                    onClick={() => onItemClick(item)}
                    className={cn(
                      // Full column width, a calm radius, bar + time + title: reads like an agenda row.
                      'relative h-auto w-full flex-col items-start gap-0.5 rounded-xl bg-card py-2 pr-3 pl-5 text-left font-normal text-foreground whitespace-normal wrap-anywhere hover:bg-(--tile-hover) hover:text-foreground',
                      item.done && 'opacity-60'
                    )}
                  >
                    {/* A real bar, not an inset shadow: on a rounded item the shadow bent into a crescent. */}
                    <span
                      className="absolute top-2.5 bottom-2.5 left-2 w-1 rounded-full ring-1 ring-foreground/20"
                      style={{ background: itemColor(item) }}
                    />
                    <span className="text-meta text-muted-foreground tabular-nums">
                      {timeOnDay(item, day).long}
                    </span>
                    <span
                      className={cn(
                        'line-clamp-3 text-caption leading-snug font-medium',
                        item.done && 'line-through'
                      )}
                    >
                      {item.title}
                    </span>
                  </Button>
                </RecordMenu>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDayClick(day)}
                // Seven «Подія» buttons in a week: the spoken name says which day each one is for.
                aria-label={`Нова подія ${format(day, 'd MMMM', { locale: LOCALE })}`}
                className="mt-auto font-normal text-muted-foreground hover:bg-card"
              >
                <Plus /> Подія
              </Button>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
