import { LOG_MAX_ROWS, type LogChunk } from '@shared/domain/dev'
import { parseAnsi, PLAIN_STYLE, type AnsiStyle, type ParsedLine } from './log-ansi'

/** Height of a row in the virtualized (no wrapping) mode: the 20px of `leading-5`. */
export const LOG_ROW_HEIGHT = 20

/** A line longer than this is cut: one minified bundle on a single line must not freeze the view. */
export const MAX_LINE_CHARS = 8000

export interface LogRow {
  /** The line as written, ANSI sequences included (read through `parsedRow`). */
  raw: string
  stream: LogChunk['stream']
  /** The style the line starts in (the previous line's colour carries over). */
  start: AnsiStyle
  /** Characters cut off the end (over MAX_LINE_CHARS). */
  clipped: number
}

/** The kept part of a run's log and what is needed to go on appending to it. */
export interface LogBuffer {
  rows: LogRow[]
  /** Rows that fell off the front (over the limit): the first kept row is line `dropped + 1`. */
  dropped: number
  /** The log was cut at the start (here or in the main process). */
  capped: boolean
  /** Number of the last chunk taken in: a chunk met twice (the loaded log and the live batch) is not added again. */
  seq: number
  /** The last row has no newline yet: the next text goes on it. */
  open: boolean
  /** A carriage return came: the next text replaces the open row (a progress bar), not continues it. */
  overwrite: boolean
  /** A chunk ended in a carriage return: whether it was half of «\r\n» is known from the next chunk. */
  pendingCr: boolean
}

export const EMPTY_LOG: LogBuffer = {
  rows: [],
  dropped: 0,
  capped: false,
  seq: 0,
  open: false,
  overwrite: false,
  pendingCr: false
}

const parsed = new WeakMap<LogRow, ParsedLine>()

/** The row split into styled segments; rows are never changed, so the result is kept per row. */
export function parsedRow(row: LogRow): ParsedLine {
  let line = parsed.get(row)
  if (!line) {
    line = parseAnsi(row.raw, row.start)
    parsed.set(row, line)
  }
  return line
}

/** The whole log as text, one line per row, without colour codes: what «Копіювати» puts on the clipboard. */
export function logText(rows: LogRow[]): string {
  return rows.map((row) => parsedRow(row).plain).join('\n')
}

const LINE_BREAK = /\r\n|\n|\r/g

/**
 * Adds streamed chunks to the log, line by line. A chunk may end mid-line (the line goes on in the next one), «\r»
 * rewrites the line (progress bars), «\r\n» is a plain break, and a row never grows past MAX_LINE_CHARS. At most
 * `max` rows are kept. Returns a new buffer; the rows of the old one are shared, never changed.
 */
export function appendChunks(
  buffer: LogBuffer,
  chunks: LogChunk[],
  max: number = LOG_MAX_ROWS
): LogBuffer {
  let { rows } = buffer
  let { open, overwrite, pendingCr, seq, capped } = buffer
  let { dropped } = buffer
  let copied = false
  let stream: LogChunk['stream'] = 'out'

  const own = (): LogRow[] => {
    if (!copied) {
      rows = rows.slice()
      copied = true
    }
    return rows
  }
  const addText = (piece: string): void => {
    if (piece === '') return
    const list = own()
    if (!open) {
      const prev = list.at(-1)
      list.push({
        raw: '',
        stream,
        start: prev ? parsedRow(prev).end : PLAIN_STYLE,
        clipped: 0
      })
      open = true
      overwrite = false
    }
    const last = list[list.length - 1]
    const base = overwrite ? { raw: '', clipped: 0 } : last
    overwrite = false
    const room = Math.max(MAX_LINE_CHARS - base.raw.length, 0)
    list[list.length - 1] = {
      ...last,
      raw: base.raw + piece.slice(0, room),
      clipped: base.clipped + Math.max(piece.length - room, 0)
    }
  }
  const endLine = (): void => {
    if (!open) {
      const list = own()
      const prev = list.at(-1)
      list.push({ raw: '', stream, start: prev ? parsedRow(prev).end : PLAIN_STYLE, clipped: 0 })
    }
    open = false
    overwrite = false
  }

  for (const chunk of chunks) {
    if (chunk.seq <= seq) continue
    seq = chunk.seq
    stream = chunk.stream
    let text = pendingCr ? `\r${chunk.text}` : chunk.text
    pendingCr = false
    if (text.endsWith('\r')) {
      text = text.slice(0, -1)
      pendingCr = true
    }
    let pos = 0
    for (const m of text.matchAll(LINE_BREAK)) {
      addText(text.slice(pos, m.index))
      pos = m.index + m[0].length
      if (m[0] === '\r') overwrite = open
      else endLine()
    }
    addText(text.slice(pos))
  }

  if (rows.length > max) {
    const extra = rows.length - max
    dropped += extra
    capped = true
    rows = rows.slice(extra)
  }
  return { rows, dropped, capped, seq, open, overwrite, pendingCr }
}
