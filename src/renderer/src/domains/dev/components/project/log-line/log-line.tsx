import { Fragment, memo, type ReactElement } from 'react'
import { fmtNumber } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { LOG_ROW_HEIGHT, parsedRow, type LogRow } from '../../../model/log-rows'
import { splitByMatches } from '../../../model/log-search'
import { ansiLook, isUnstyled } from './ansi-style'

/** The search matches of one line (offsets in its plain text) and which of them is the current one (-1: none). */
export interface LineMarks {
  ranges: { start: number; end: number }[]
  active: number
}

/**
 * One line of the log: its text in the colours the program gave it, search matches marked, stderr and the
 * run's own messages told apart by colour and a bar on the left (not by colour alone). `top` places the line at a
 * fixed offset (virtualized mode); without it the line takes the height its text needs (wrapping mode).
 */
export const LogLine = memo(function LogLine({
  row,
  index,
  number,
  gutter,
  marks,
  top
}: {
  row: LogRow
  index: number
  /** The line number to show, or null when numbers are off. */
  number: number | null
  /** Width of the number column in characters. */
  gutter: number
  marks?: LineMarks
  top?: number
}): ReactElement {
  const pieces = splitByMatches(parsedRow(row).segments, marks?.ranges ?? [], marks?.active ?? -1)
  const fixed = top !== undefined
  return (
    <div
      data-row={index}
      data-stream={row.stream}
      className={cn(
        'flex min-h-5 px-3 leading-5',
        fixed
          ? 'absolute top-0 left-0 w-full whitespace-pre'
          : 'whitespace-pre-wrap [overflow-wrap:anywhere] [contain-intrinsic-size:auto_20px] [content-visibility:auto]',
        row.stream === 'err' && 'text-(--code-invalid) shadow-[inset_2px_0_0_var(--code-invalid)]',
        row.stream === 'sys' && 'text-(--code-keyword)'
      )}
      style={fixed ? { height: LOG_ROW_HEIGHT, transform: `translateY(${top}px)` } : undefined}
    >
      {number !== null && (
        <span
          aria-hidden
          className="shrink-0 pr-3 text-right text-(--code-muted) tabular-nums select-none"
          style={{ width: `${gutter + 3}ch` }}
        >
          {number}
        </span>
      )}
      <span className="min-w-0">
        {pieces.map((piece, i) => {
          const text =
            piece.mark === 'none' ? (
              piece.text
            ) : (
              <mark
                data-active={piece.mark === 'active' || undefined}
                className={cn(
                  'rounded-xs text-inherit',
                  piece.mark === 'active'
                    ? 'bg-(--code-match-active) text-(--code-bg)'
                    : 'bg-(--code-match)'
                )}
              >
                {piece.text}
              </mark>
            )
          if (isUnstyled(piece)) return <Fragment key={i}>{text}</Fragment>
          const look = ansiLook(piece.style)
          return (
            <span key={i} className={look.className || undefined} style={look.style}>
              {text}
            </span>
          )
        })}
        {row.clipped > 0 && (
          <span className="text-(--code-muted) select-none">
            {' '}
            … ще {fmtNumber(row.clipped)} симв.
          </span>
        )}
      </span>
    </div>
  )
})
