/**
 * Week agenda: a column per day. Custom layout (shadcn has no event calendar), composed of shadcn Card / Button.
 * Narrower than @3xl (a 960 window, the AI chat open, even at 1280) seven columns broke titles letter by letter: the
 * week becomes a list of days, one under another, and scrolls.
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
    <div className="@container/week min-h-0 flex-1 overflow-y-auto">
      <div className="grid grid-cols-1 gap-2 @3xl/week:h-full @3xl/week:grid-cols-7 @3xl/week:grid-rows-[minmax(0,1fr)]">
        {days.map((day) => {
          const items = byDay.get(dayKey(day)) ?? []
          const today = isToday(day)
          return (
            <Card
              key={day.toISOString()}
              // Today = lime frame + lime date pill, same language as the month grid (an inverted ink column
              // turned into a blinding light strip in the dark theme).
              className={cn(
                // Seven columns at 1280 leave ~128px each: a tighter padding there keeps whole words on a line.
                'min-h-0 gap-0 rounded-3xl p-3 @3xl/week:p-2',
                today && 'ring-2 ring-lime/70 ring-inset',
                // Windows high contrast drops the ring: today is outlined in Highlight.
                today &&
                  'forced-colors:outline-2 forced-colors:-outline-offset-2 forced-colors:outline-[Highlight]'
              )}
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-caption text-muted-foreground capitalize">
                  {/* A list of days has room for the whole name; a column — for «Пн». */}
                  <span className="@3xl/week:hidden">
                    {format(day, 'EEEE', { locale: LOCALE })}
                  </span>
                  <span className="hidden @3xl/week:inline">
                    {format(day, 'EEEEEE', { locale: LOCALE })}
                  </span>
                </span>
                <span
                  className={cn(
                    'font-display rounded-full px-2 py-0.5 text-stat-sm leading-none tabular-nums',
                    today && 'bg-lime text-lime-foreground',
                    today &&
                      'forced-colors:bg-[Highlight]! forced-colors:text-[HighlightText]! forced-colors:forced-color-adjust-none'
                  )}
                  aria-current={today ? 'date' : undefined}
                >
                  {format(day, 'd')}
                </span>
              </div>
              <div className="mt-3 flex min-h-0 flex-1 flex-col gap-1.5 @3xl/week:overflow-y-auto @3xl/week:scrollbar-gutter-auto">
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
                        // break-word, not anywhere: a word moves to the next line whole and is split only when it alone is wider than
                        // the column («Регулярни|й» at 1280).
                        'relative h-auto w-full flex-col items-start gap-0.5 rounded-xl bg-card py-2 pr-3 pl-5 text-left font-normal text-foreground whitespace-normal wrap-break-word hover:bg-(--tile-hover) hover:text-foreground @3xl/week:pr-2 @3xl/week:pl-4',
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
                  className="mt-auto font-normal text-muted-foreground"
                >
                  <Plus /> Подія
                </Button>
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
