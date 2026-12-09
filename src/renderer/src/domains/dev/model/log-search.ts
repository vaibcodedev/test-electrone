import type { AnsiSegment, AnsiStyle } from './log-ansi'
import { parsedRow, type LogRow } from './log-rows'

/** Matches kept for one search: more would only slow the counter down. */
export const MAX_MATCHES = 5000

export interface LogMatch {
  row: number
  /** Offsets in the row's plain text. */
  start: number
  end: number
}

export interface LogSearchResult {
  matches: LogMatch[]
  /** There were more than MAX_MATCHES. */
  capped: boolean
}

const NO_MATCHES: LogSearchResult = { matches: [], capped: false }

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Every occurrence of `query` in the rows' text (no colour codes), case-insensitive, in log order. */
export function findMatches(rows: LogRow[], query: string): LogSearchResult {
  if (query === '') return NO_MATCHES
  const pattern = new RegExp(escapeRegExp(query), 'giu')
  const matches: LogMatch[] = []
  for (let row = 0; row < rows.length; row++) {
    for (const m of parsedRow(rows[row]).plain.matchAll(pattern)) {
      if (matches.length >= MAX_MATCHES) return { matches, capped: true }
      matches.push({ row, start: m.index, end: m.index + m[0].length })
    }
  }
  return { matches, capped: false }
}

/** The matches of every row: what the line view needs to mark its own. */
export function matchesByRow(matches: LogMatch[]): Map<number, LogMatch[]> {
  const byRow = new Map<number, LogMatch[]>()
  for (const m of matches) {
    const list = byRow.get(m.row)
    if (list) list.push(m)
    else byRow.set(m.row, [m])
  }
  return byRow
}

/** A piece of a line in one style, marked when it is (part of) a search match. */
export interface LinePiece {
  text: string
  style: AnsiStyle
  mark: 'none' | 'match' | 'active'
}

/**
 * Cuts the segments of a line where matches begin and end. `ranges` are the line's matches in order;
 * `active` is the index (among them) of the current one, or -1.
 */
export function splitByMatches(
  segments: AnsiSegment[],
  ranges: { start: number; end: number }[],
  active: number
): LinePiece[] {
  if (ranges.length === 0) return segments.map((s) => ({ ...s, mark: 'none' }))
  const pieces: LinePiece[] = []
  let offset = 0
  let r = 0
  for (const seg of segments) {
    const segEnd = offset + seg.text.length
    let at = offset
    while (at < segEnd) {
      while (r < ranges.length && ranges[r].end <= at) r++
      const range = ranges[r]
      if (!range || range.start >= segEnd) {
        pieces.push({ text: seg.text.slice(at - offset), style: seg.style, mark: 'none' })
        at = segEnd
      } else if (range.start > at) {
        pieces.push({
          text: seg.text.slice(at - offset, range.start - offset),
          style: seg.style,
          mark: 'none'
        })
        at = range.start
      } else {
        const stop = Math.min(range.end, segEnd)
        pieces.push({
          text: seg.text.slice(at - offset, stop - offset),
          style: seg.style,
          mark: r === active ? 'active' : 'match'
        })
        at = stop
      }
    }
    offset = segEnd
  }
  return pieces
}
