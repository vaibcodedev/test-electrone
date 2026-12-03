import type { ReactElement } from 'react'
import { CALENDAR_SOURCE_LABEL as SOURCE_LABEL, type CalendarItem } from '@shared/domain/calendar'
import { itemColor } from '@/components/common/data/month-grid'

/**
 * Under the title: the colour of each source shown in the period, or what the calendar collects while it is empty.
 * The legend shows the colour the grid actually uses; events vary by the user's choice, so they keep the default.
 */
export function CalendarLegend({ items }: { items: CalendarItem[] }): ReactElement {
  const legend = (Object.keys(SOURCE_LABEL) as CalendarItem['source'][]).flatMap((s) => {
    const sample = items.find((i) => i.source === s)
    return sample
      ? [{ source: s, color: itemColor(s === 'event' ? { ...sample, color: null } : sample) }]
      : []
  })
  return legend.length ? (
    // A plain legend, not badges: it explains colours and isn't a filter.
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-meta text-muted-foreground">
      {legend.map((l) => (
        <span key={l.source} className="inline-flex items-center gap-1.5">
          <span
            className="size-2 rounded-full ring-1 ring-foreground/20"
            style={{ background: l.color }}
          />
          {SOURCE_LABEL[l.source]}
        </span>
      ))}
    </div>
  ) : (
    <p className="mt-2 text-caption text-muted-foreground">
      Події, дедлайни, оплати, регулярні платежі та співбесіди — в одному місці.
    </p>
  )
}
