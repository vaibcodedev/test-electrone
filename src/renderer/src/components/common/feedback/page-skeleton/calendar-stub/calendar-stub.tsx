import { useState, type ReactElement } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { CELL, WEEKDAYS, monthWeeks } from '@/components/common/data/month-grid/month-grid-model'

/** The calendar's controls: the month / week switch, the period arrows with «Сьогодні», export, «Подія». */
const CONTROLS = ['w-36', 'w-44', 'w-9', 'w-24']

/**
 * The calendar page while it loads: its own header (the month title over the legend line, the controls on the right)
 * and MonthGrid's frame — the weekday row and this month's weeks filling the page, each row at least CELL.min.
 */
export function CalendarStub(): ReactElement {
  const [weeks] = useState(() => monthWeeks(new Date()))
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-8 pt-7 pb-5">
        <div>
          <div className="font-display text-title">
            <Skeleton inline className="h-9 w-56 rounded-2xl align-top" />
          </div>
          <div className="mt-2 text-caption">
            <Skeleton inline className="h-3 w-96 max-w-full rounded-full" />
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {CONTROLS.map((w) => (
            <Skeleton key={w} className={`h-9 rounded-full ${w}`} />
          ))}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-8 pb-6">
        <div className="grid grid-cols-7 gap-1.5 pb-1.5">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-2 text-caption">
              <Skeleton inline className="h-3 w-6 rounded-full" />
            </div>
          ))}
        </div>
        <div
          className="grid min-h-0 flex-1 grid-cols-7 gap-1.5 overflow-hidden"
          style={{ gridTemplateRows: `repeat(${weeks}, minmax(${CELL.min}px, 1fr))` }}
        >
          {Array.from({ length: weeks * 7 }, (_, i) => (
            <Skeleton key={i} className="rounded-2xl" />
          ))}
        </div>
      </div>
    </>
  )
}
