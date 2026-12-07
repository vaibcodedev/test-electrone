import type { ReactElement } from 'react'
import type { CalendarItem } from '@shared/domain/calendar'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { RecordMenu } from '@/components/common/record-menu'
import { itemColor, timeOnDay, type MonthItemMenu } from './month-grid-model'

/**
 * A single item inside a month cell. `dim` — a day of the neighbouring month: quieter text, still readable.
 * `menu` — the item's right-click menu (without it the chip has none).
 */
export function ItemChip({
  item,
  day,
  onOpen,
  menu,
  dim
}: {
  item: CalendarItem
  day: Date
  onOpen: (item: CalendarItem) => void
  menu?: MonthItemMenu
  dim?: boolean
}): ReactElement {
  const time = timeOnDay(item, day).short
  const chip = (
    <Button
      variant="ghost"
      size="xs"
      onClick={(e) => {
        e.stopPropagation()
        onOpen(item)
      }}
      // main already starts the title with its type («Платіж: …»); the bar colour and the legend say it too.
      // The time too: a narrow cell shows only the bar and the title.
      title={time ? `${time} ${item.title}` : item.title}
      className={cn(
        '@container/chip h-auto w-full justify-start gap-1.5 rounded-lg px-1.5 py-0.5 text-meta leading-tight font-normal active:translate-y-0',
        (item.done || dim) && 'text-muted-foreground',
        item.done && 'line-through'
      )}
    >
      {/* The legend's outline: a lime «Подія» bar is invisible on card in the light theme without it. */}
      <span
        className="h-3 w-1 shrink-0 rounded-full ring-1 ring-foreground/20"
        style={{ background: itemColor(item) }}
      />
      {/* Only where it fits whole: in a cell of 960 with the AI chat it was cut in the middle of its digits. */}
      {time && (
        <span className="hidden shrink-0 text-muted-foreground tabular-nums @[5.5rem]/chip:inline">
          {time}
        </span>
      )}
      <span className="truncate">{item.title}</span>
    </Button>
  )
  return menu ? (
    <RecordMenu asChild def={menu} record={item} ctx={{ onOpen: () => onOpen(item) }}>
      {chip}
    </RecordMenu>
  ) : (
    chip
  )
}
