import { lazy, type ReactElement, Suspense, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek
} from 'date-fns'
import { ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react'
import { ENTITY_META } from '@shared/entity-types'
import type { CalendarItem } from '@shared/domain/calendar'
import { KEEP_PERIOD, useApi } from '@/api/query'
import { LOCALE, capitalize, fmtWeekRange } from '@/lib/format/format'
import { useUi } from '@/stores/ui-store'
import { useHotkey } from '@/hooks/nav/use-hotkey'
import { holdFocusPlace } from '@/lib/ui/focus'
import { useSearchParam } from '@/hooks/nav/use-search-param'
import { provided } from '@/registry'
import { Page } from '@/components/layouts/page'
import { Segmented } from '@/components/common/form/segmented'
import { groupByDay, MonthGrid } from '@/components/common/data/month-grid'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { EventDialog } from '../components/event-dialog'
import { ExportIcsDialog } from '../components/export-ics-dialog'
import { CalendarLegend } from '../components/calendar-legend'
import { WeekView } from '../components/week-view'
import { VIEW_OPTIONS, WEEK, type CalendarView } from '../model/constants'
import { calendarDayMenu, calendarItemMenu } from '../model/menu'

/**
 * A card's sheet comes from boards through the registry. The registry is read on first render, not at import
 * (docs/architecture.md: nothing reads it at module scope).
 */
const CardSheet = lazy(() => provided('boards.cardSheet')())

export function CalendarPage(): ReactElement {
  const navigate = useNavigate()
  const view = (useUi((s) => s.views.calendar) as CalendarView | undefined) ?? 'month'
  const setView = useUi((s) => s.setView)
  const [cursor, setCursor] = useState(() => new Date())
  const [open, setOpen] = useOpenParam()
  const [cardId, setCardId] = useSearchParam('card')
  const [newDate, setNewDate] = useState<Date | null>(null)
  const [exporting, setExporting] = useState(false)

  const { from, to } = useMemo(() => {
    if (view === 'week') return { from: startOfWeek(cursor, WEEK), to: endOfWeek(cursor, WEEK) }
    return {
      from: startOfWeek(startOfMonth(cursor), WEEK),
      to: endOfWeek(endOfMonth(cursor), WEEK)
    }
  }, [cursor, view])

  const { data: items = [] } = useApi(
    'events',
    'feed',
    { from: from.getTime(), to: to.getTime() },
    KEEP_PERIOD
  )
  const { data: openEvent } = useApi('events', 'get', open ?? '', { enabled: !!open })
  const byDay = useMemo(() => groupByDay(items), [items])

  const step = (dir: 1 | -1): void =>
    setCursor((c) => (view === 'week' ? addWeeks(c, dir) : addMonths(c, dir)))
  // From the keyboard the focused day goes with the old period: focus takes the same place in the new one.
  const flip = (dir: 1 | -1): void => {
    const back = holdFocusPlace()
    step(dir)
    back()
  }
  useHotkey('arrowleft', () => flip(-1))
  useHotkey('arrowright', () => flip(1))
  useHotkey('t', () => setCursor(new Date()))

  const openItem = (item: CalendarItem): void => {
    if (item.route) navigate(item.route)
    else if (item.source === 'event') setOpen(item.ref.id)
    // A card's deadline opens over the calendar: its board may be remembered in its own calendar view, which
    // looked like a jump to a second calendar.
    else if (item.ref.type === 'card') setCardId(item.ref.id)
    else navigate(ENTITY_META[item.ref.type].route(item.ref.id))
  }

  const title =
    view === 'week'
      ? fmtWeekRange(from, to, { year: true })
      : capitalize(format(cursor, 'LLLL yyyy', { locale: LOCALE }))

  return (
    <Page>
      {/* data-slot: the global N presses the lime «Подія» here, like in any PageHeader. */}
      <header
        data-slot="page-header"
        // Wraps in a narrow window (960 px with the sidebar open, or next to the chat): the controls go under the
        // title, right-aligned, instead of running past the page edge.
        className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-8 pt-7 pb-5"
      >
        <div>
          <h1 className="font-display text-title">{title}</h1>
          <CalendarLegend items={items} />
        </div>
        {/* The controls wrap among themselves too: next to the chat at 960 the page is ~360px, and «Подія» with the
            export ran past the edge. */}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <Segmented<CalendarView>
            options={VIEW_OPTIONS}
            value={view}
            onChange={(v) => setView('calendar', v)}
          />
          <ButtonGroup>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="soft"
                  size="icon-sm"
                  onClick={() => step(-1)}
                  aria-label="Назад (←)"
                >
                  <ChevronLeft />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Назад · ←</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="soft" size="sm" onClick={() => setCursor(new Date())}>
                  Сьогодні
                </Button>
              </TooltipTrigger>
              <TooltipContent>До сьогодні · T</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="soft"
                  size="icon-sm"
                  onClick={() => step(1)}
                  aria-label="Вперед (→)"
                >
                  <ChevronRight />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Вперед · →</TooltipContent>
            </Tooltip>
          </ButtonGroup>
          {/* An icon: with a text label the header ran past the page edge in a narrow window or next to the chat. */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="soft"
                size="icon"
                aria-label="Експорт у .ics"
                onClick={() => setExporting(true)}
              >
                <Download />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Експорт у .ics — для телефона чи іншого календаря</TooltipContent>
          </Tooltip>
          <Button variant="lime" onClick={() => setNewDate(new Date())}>
            <Plus /> Подія
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-8 pb-6">
        {view === 'month' ? (
          <MonthGrid
            cursor={cursor}
            from={from}
            to={to}
            byDay={byDay}
            onDayClick={setNewDate}
            onItemClick={openItem}
            itemMenu={calendarItemMenu}
            dayMenu={calendarDayMenu}
          />
        ) : (
          <WeekView
            from={from}
            to={to}
            byDay={byDay}
            onDayClick={setNewDate}
            onItemClick={openItem}
          />
        )}
      </div>

      {/* No fallback: the sheet slides in once its chunk is there. */}
      <Suspense fallback={null}>
        <CardSheet cardId={cardId} onClose={() => setCardId(null)} />
      </Suspense>
      <ExportIcsDialog open={exporting} onOpenChange={setExporting} />
      <EventDialog open={!!newDate} onOpenChange={(o) => !o && setNewDate(null)} date={newDate} />
      <EventDialog
        open={!!open && !!openEvent}
        onOpenChange={(o) => !o && setOpen(null)}
        event={openEvent ?? null}
      />
    </Page>
  )
}
