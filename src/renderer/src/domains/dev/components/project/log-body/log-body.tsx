import {
  useEffect,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject
} from 'react'
import { ArrowDown } from 'lucide-react'
import { fmtNumber } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useFixedRows } from '../../../hooks/use-fixed-rows'
import { LOG_ROW_HEIGHT, type LogRow } from '../../../model/log-rows'
import type { LogMatch } from '../../../model/log-search'
import type { LogLoad } from '../log-view/use-run-log'
import { LogLine } from '../log-line'
import { useLogFollow } from './use-log-follow'

const OVERSCAN = 20
/** Space above the first and below the last line. */
const PAD = 8

/** `container: 'nearest'` scrolls the log alone, never the page (not in TypeScript's DOM types yet). */
function within(block: 'center' | 'nearest'): ScrollIntoViewOptions & { container: 'nearest' } {
  return { block, inline: 'nearest', container: 'nearest' }
}

/** Where to bring the log: a match chosen in the search. A new object each time, so the same match can be asked again. */
export interface Reveal {
  row: number
}

function Notice({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center font-sans text-caption text-(--code-dim)">
      {children}
    </div>
  )
}

/**
 * The lines of the log in a scroll area that follows the newest one. Two modes: by default one line is one row of
 * a fixed height (only the rows in view exist in the page, so thousands of lines stay light); with `wrap` every
 * line takes the height its text needs, and the browser skips the painting of the ones out of view
 * (`content-visibility`). Ctrl+A selects the whole log, also the lines that are not in the page.
 */
export function LogBody({
  rows,
  dropped,
  load,
  running,
  wrap,
  numbers,
  matches,
  active,
  reveal,
  getText,
  onRetry,
  bodyRef,
  children
}: {
  rows: LogRow[]
  /** Lines before the first kept one (their numbers are taken). */
  dropped: number
  load: LogLoad
  /** The run is still going: an empty log is only waiting. */
  running: boolean
  wrap: boolean
  numbers: boolean
  /** Search matches of each row, and the current one. */
  matches: Map<number, LogMatch[]>
  active: LogMatch | undefined
  reveal: Reveal | null
  /** The whole log as text (for Ctrl+A, Ctrl+C). */
  getText: () => string
  onRetry: () => void
  bodyRef: RefObject<HTMLDivElement | null>
  /** Laid over the log (the find box). */
  children?: ReactNode
}): ReactElement {
  const total = dropped + rows.length
  const follow = useLogFollow(bodyRef, rows.length > 0, total)
  const shown = useFixedRows(bodyRef, wrap ? 0 : rows.length, LOG_ROW_HEIGHT, OVERSCAN)
  const everything = useRef(false)
  const gutter = String(total).length

  // A match chosen in the search comes into view: its row to the middle, then the match itself sideways.
  useEffect(() => {
    const el = bodyRef.current
    if (!reveal || !el) return
    if (wrap) el.querySelector(`[data-row="${reveal.row}"]`)?.scrollIntoView(within('center'))
    else
      el.scrollTop = Math.max(
        PAD + reveal.row * LOG_ROW_HEIGHT - (el.clientHeight - LOG_ROW_HEIGHT) / 2,
        0
      )
    const frame = requestAnimationFrame(() =>
      el.querySelector('mark[data-active]')?.scrollIntoView(within('nearest'))
    )
    return () => cancelAnimationFrame(frame)
  }, [reveal, wrap, bodyRef])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    // Ctrl+A on the physical key (the Ukrainian layout has «ф» there). The rows out of view are not in the page, so
    // the selection covers what is there and Ctrl+C puts the whole log on the clipboard.
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') {
      e.preventDefault()
      window.getSelection()?.selectAllChildren(e.currentTarget)
      everything.current = true
    }
  }
  const onCopy = (e: ClipboardEvent<HTMLDivElement>): void => {
    if (!everything.current) return
    e.clipboardData.setData('text/plain', getText())
    e.preventDefault()
  }

  const lineOf = (row: LogRow, index: number, top?: number): ReactElement => {
    const ranges = matches.get(index)
    return (
      <LogLine
        key={dropped + index}
        row={row}
        index={index}
        number={numbers ? dropped + index + 1 : null}
        gutter={gutter}
        marks={ranges && { ranges, active: active?.row === index ? ranges.indexOf(active) : -1 }}
        top={top}
      />
    )
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={bodyRef}
        data-terminal-scroll
        role="log"
        aria-label="Вивід скрипта"
        aria-live="off"
        tabIndex={0}
        onScroll={follow.onScroll}
        onKeyDown={onKeyDown}
        onCopy={onCopy}
        onPointerDown={() => {
          everything.current = false
        }}
        className="selectable absolute inset-0 overflow-auto font-mono text-caption focus-visible:-outline-offset-2"
      >
        {load === 'loading' ? (
          <Notice>
            <Spinner /> Завантаження логу…
          </Notice>
        ) : load === 'failed' ? (
          <Notice>
            Не вдалося завантажити лог
            <Button size="xs" variant="code" onClick={onRetry}>
              Спробувати ще
            </Button>
          </Notice>
        ) : rows.length === 0 ? (
          <Notice>{running ? 'Чекаємо на вивід скрипта…' : 'Скрипт нічого не вивів'}</Notice>
        ) : wrap ? (
          <div className="min-w-full py-2">{rows.map((row, i) => lineOf(row, i))}</div>
        ) : (
          <div className="relative min-w-full" style={{ height: shown.total + PAD * 2 }}>
            {rows
              .slice(shown.start, shown.end + 1)
              .map((row, i) =>
                lineOf(row, shown.start + i, PAD + (shown.start + i) * LOG_ROW_HEIGHT)
              )}
          </div>
        )}
      </div>
      {children}
      {!follow.following && (
        <Button
          size="sm"
          variant="lime"
          className="absolute right-4 bottom-3 z-10 shadow-md"
          onClick={follow.toEnd}
        >
          <ArrowDown />
          До кінця
          {follow.unseen > 0 && ` · ${fmtNumber(follow.unseen)} нових`}
        </Button>
      )}
    </div>
  )
}
