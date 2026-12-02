import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import type { LogChunk } from '@shared/domain/dev'
import { api } from '@/lib/api'
import { reportError } from '@/lib/error-reporting'
import { useMainEvent } from '@/hooks/use-main-events'
import { cn } from '@/lib/utils'
import { useFixedRows } from '../../hooks/use-fixed-rows'

const MAX_ROWS = 3000
const ROW_HEIGHT = 18
const OVERSCAN = 20

interface Row {
  text: string
  stream: LogChunk['stream']
}

/** Splits streamed chunks into lines, continuing the last line if the previous chunk had no trailing newline. */
function appendChunks(rows: Row[], open: { current: boolean }, chunks: LogChunk[]): Row[] {
  const next = rows.slice()
  for (const c of chunks) {
    const parts = c.text.replace(/\r\n?/g, '\n').split('\n')
    parts.forEach((part, i) => {
      const isLast = i === parts.length - 1
      if (isLast && part === '') return
      if (i === 0 && open.current && next.length) {
        next[next.length - 1] = {
          text: next[next.length - 1].text + part,
          stream: next[next.length - 1].stream
        }
      } else next.push({ text: part, stream: c.stream })
    })
    open.current = !c.text.endsWith('\n')
  }
  return next.length > MAX_ROWS ? next.slice(next.length - MAX_ROWS) : next
}

/**
 * Live log of one script run. Virtualized by fixed row height (no wrapping, useFixedRows),
 * follows the tail unless the user scrolled up.
 */
export function LogView({ runId, className }: { runId: string; className?: string }): ReactElement {
  const [rows, setRows] = useState<Row[]>([])
  const openLine = useRef(false)
  const stick = useRef(true)
  const parentRef = useRef<HTMLDivElement>(null)

  // Another run: its log starts empty until loaded. Cleared while rendering, so the previous run's lines never show
  // under the new one.
  const [shownRun, setShownRun] = useState(runId)
  if (shownRun !== runId) {
    setShownRun(runId)
    setRows([])
  }

  useEffect(() => {
    let cancelled = false
    openLine.current = false
    stick.current = true
    api.devProjects
      .logs(runId)
      .then((chunks) => {
        if (!cancelled) setRows(appendChunks([], openLine, chunks))
      })
      .catch((e) => reportError(e, 'dev:logs'))
    return () => {
      cancelled = true
    }
  }, [runId])

  const onLog = useCallback(
    (batch: LogChunk[]) => {
      const mine = batch.filter((c) => c.runId === runId)
      if (mine.length) setRows((prev) => appendChunks(prev, openLine, mine))
    },
    [runId]
  )
  useMainEvent('dev:log', onLog)

  const shown = useFixedRows(parentRef, rows.length, ROW_HEIGHT, OVERSCAN)

  // Following the tail: the last row at the bottom edge, i.e. as far down as the box scrolls.
  useEffect(() => {
    const el = parentRef.current
    if (el && stick.current && rows.length)
      el.scrollTop = Math.max(el.scrollHeight - el.clientHeight, 0)
  }, [rows.length])

  return (
    <div
      ref={parentRef}
      onScroll={(e) => {
        const el = e.currentTarget
        stick.current = el.scrollTop + el.clientHeight >= el.scrollHeight - ROW_HEIGHT * 2
      }}
      className={cn(
        'selectable min-h-0 overflow-auto rounded-xl bg-(--code-bg) font-mono text-caption text-(--code-fg)',
        className
      )}
    >
      {rows.length === 0 ? (
        <div className="p-3 text-(--code-muted)">Лог порожній…</div>
      ) : (
        <div className="relative min-w-full" style={{ height: shown.total }}>
          {rows.slice(shown.start, shown.end + 1).map((row, i) => {
            const index = shown.start + i
            return (
              <div
                key={index}
                className={cn(
                  'absolute top-0 left-0 w-full px-3 leading-4.5 whitespace-pre',
                  row.stream === 'err' && 'text-(--code-invalid)',
                  row.stream === 'sys' && 'text-(--code-keyword)'
                )}
                style={{ height: ROW_HEIGHT, transform: `translateY(${index * ROW_HEIGHT}px)` }}
              >
                {row.text || ' '}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
