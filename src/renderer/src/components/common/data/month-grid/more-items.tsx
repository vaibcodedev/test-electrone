import type { ReactElement } from 'react'
import { format } from 'date-fns'
import type { CalendarItem } from '@shared/domain/calendar'
import { capitalize, LOCALE } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { MonthItemMenu } from './month-grid-model'
import { ItemChip } from './item-chip'

/** "+N" in a full month cell: opens the whole day's list in a popover. */
export function MoreItems({
  day,
  items,
  count,
  onOpen,
  menu
}: {
  day: Date
  items: CalendarItem[]
  count: number
  onOpen: (item: CalendarItem) => void
  menu?: MonthItemMenu
}): ReactElement {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          onClick={(e) => e.stopPropagation()}
          aria-label={`ще ${count}`}
          className="h-auto w-full justify-start gap-1.5 rounded-lg px-1.5 py-0.5 text-meta leading-tight font-medium text-muted-foreground hover:text-foreground @max-[3.5rem]/day:justify-center @max-[3.5rem]/day:px-0"
        >
          {/* Same column as the item bars, so «ще 2» lines up with the titles above. */}
          <span className="w-1 shrink-0 @max-[3.5rem]/day:hidden" />
          {/* A day too narrow for «ще 4» (it stuck out of the cell): «+4», the full words in the button's name. */}
          <span className="@max-[3.5rem]/day:hidden">ще {count}</span>
          <span className="hidden @max-[3.5rem]/day:inline">+{count}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-2" onClick={(e) => e.stopPropagation()}>
        <div className="px-1.5 pb-1.5 text-caption font-semibold">
          {capitalize(format(day, 'EEEE, d MMMM', { locale: LOCALE }))}
        </div>
        <div className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
          {items.map((item) => (
            <ItemChip key={item.key} item={item} day={day} onOpen={onOpen} menu={menu} />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
