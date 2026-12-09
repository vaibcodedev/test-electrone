import { describe, expect, it } from 'vitest'
import type { LogChunk, RunningScript } from '@shared/domain/dev'
import {
  appendChunks,
  EMPTY_LOG,
  logText,
  MAX_LINE_CHARS,
  parsedRow,
  type LogBuffer
} from '@/domains/dev/model/log-rows'
import {
  findMatches,
  matchesByRow,
  MAX_MATCHES,
  splitByMatches
} from '@/domains/dev/model/log-search'
import { linesLabel, runStateLabel, searchCounter } from '@/domains/dev/model/log-labels'

const ESC = '\u001b'
let seq = 0
const chunk = (text: string, stream: LogChunk['stream'] = 'out'): LogChunk => ({
  runId: 'r',
  seq: ++seq,
  text,
  stream
})
const build = (...texts: string[]): LogBuffer =>
  appendChunks(
    EMPTY_LOG,
    texts.map((t) => chunk(t))
  )
const lines = (b: LogBuffer): string[] => b.rows.map((r) => parsedRow(r).plain)

describe('appendChunks: lines', () => {
  it('splits on newlines and keeps empty lines', () => {
    expect(lines(build('a\n\nb\n'))).toEqual(['a', '', 'b'])
  })

  it('goes on with the last line when a chunk had no newline', () => {
    const b = build('hel', 'lo wor', 'ld\nnext')
    expect(lines(b)).toEqual(['hello world', 'next'])
    expect(b.open).toBe(true)
  })

  it('treats \\r\\n as one break, also when split between two chunks', () => {
    expect(lines(build('a\r\nb\r\n'))).toEqual(['a', 'b'])
    expect(lines(build('a\r', '\nb\n'))).toEqual(['a', 'b'])
  })

  it('a carriage return rewrites the line (progress bar)', () => {
    expect(lines(build('1%\r50%\r100%\nnext\n'))).toEqual(['100%', 'next'])
    expect(lines(build('1%', '\r2%', '\r3%'))).toEqual(['3%'])
    // The old text stays until something replaces it.
    expect(lines(build('keep\r'))).toEqual(['keep'])
  })

  it('does not add a chunk twice (the loaded log and a live batch overlap)', () => {
    const one = chunk('a\n')
    const two = chunk('b\n')
    const b = appendChunks(appendChunks(EMPTY_LOG, [one, two]), [two, chunk('c\n')])
    expect(lines(b)).toEqual(['a', 'b', 'c'])
  })

  it('keeps the colour on to the next lines and resets it', () => {
    const b = build(`${ESC}[31mred\nstill red\n${ESC}[0mplain\n`)
    const fgs = b.rows.map((r) => parsedRow(r).segments[0].style.fg)
    expect(fgs).toEqual([1, 1, null])
  })

  it('does not change the rows of the buffer it started from', () => {
    const a = build('one\n', 'tw')
    const rowsBefore = a.rows.slice()
    const b = appendChunks(a, [chunk('o\nthree\n')])
    expect(a.rows).toEqual(rowsBefore)
    expect(lines(b)).toEqual(['one', 'two', 'three'])
  })
})

describe('appendChunks: limits', () => {
  it('keeps the last rows and counts the dropped ones', () => {
    const text = Array.from({ length: 10 }, (_, i) => `l${i + 1}\n`).join('')
    const b = appendChunks(EMPTY_LOG, [chunk(text)], 4)
    expect(lines(b)).toEqual(['l7', 'l8', 'l9', 'l10'])
    expect(b.dropped).toBe(6)
    expect(b.capped).toBe(true)
    expect(appendChunks(EMPTY_LOG, [chunk('a\n')], 4).capped).toBe(false)
  })

  it('cuts a very long line and says how much', () => {
    const b = build(`${'x'.repeat(MAX_LINE_CHARS + 500)}\n`)
    expect(b.rows[0].raw.length).toBe(MAX_LINE_CHARS)
    expect(b.rows[0].clipped).toBe(500)
    const more = appendChunks(build('y'.repeat(MAX_LINE_CHARS)), [chunk('zzz')])
    expect(more.rows[0].clipped).toBe(3)
  })

  it('logText joins the plain text of the rows', () => {
    expect(logText(build(`${ESC}[32mok${ESC}[0m\nnext\n`).rows)).toBe('ok\nnext')
  })
})

describe('log search', () => {
  const rows = build(
    `Error: Boom\n${ESC}[31merror${ESC}[0m again\nfine\nno-error-here ERROR\n`
  ).rows

  it('finds matches case-insensitively in the text without colour codes', () => {
    const { matches, capped } = findMatches(rows, 'error')
    expect(capped).toBe(false)
    expect(matches).toEqual([
      { row: 0, start: 0, end: 5 },
      { row: 1, start: 0, end: 5 },
      { row: 3, start: 3, end: 8 },
      { row: 3, start: 14, end: 19 }
    ])
  })

  it('an empty query finds nothing; special characters are plain text', () => {
    expect(findMatches(rows, '').matches).toEqual([])
    expect(findMatches(build('a.b\naxb\n').rows, 'a.b').matches).toHaveLength(1)
    expect(findMatches(build('(x)\n').rows, '(x)').matches).toHaveLength(1)
  })

  it('stops at the limit', () => {
    // Rows are kept up to LOG_MAX_ROWS, so the matches come from several in each.
    const many = build('a a a\n'.repeat(2000))
    const { matches, capped } = findMatches(many.rows, 'a')
    expect(matches).toHaveLength(MAX_MATCHES)
    expect(capped).toBe(true)
  })

  it('groups matches by row', () => {
    const byRow = matchesByRow(findMatches(rows, 'error').matches)
    expect([...byRow.keys()]).toEqual([0, 1, 3])
    expect(byRow.get(3)).toHaveLength(2)
  })

  it('cuts segments at the edges of matches and marks the current one', () => {
    const line = parsedRow(build(`ab${ESC}[31mcdef${ESC}[0mgh\n`).rows[0])
    const pieces = splitByMatches(
      line.segments,
      [
        { start: 1, end: 4 },
        { start: 6, end: 8 }
      ],
      1
    )
    expect(pieces.map((p) => [p.text, p.mark, p.style.fg])).toEqual([
      ['a', 'none', null],
      ['b', 'match', null],
      ['cd', 'match', 1],
      ['ef', 'none', 1],
      ['gh', 'active', null]
    ])
    expect(pieces.map((p) => p.text).join('')).toBe(line.plain)
  })

  it('without matches the segments are returned as they are', () => {
    const line = parsedRow(build('plain\n').rows[0])
    expect(splitByMatches(line.segments, [], -1).map((p) => [p.text, p.mark])).toEqual([
      ['plain', 'none']
    ])
  })
})

describe('log labels', () => {
  const run: RunningScript = {
    runId: 'r',
    projectId: 'p',
    script: 'dev',
    pid: 1,
    startedAt: 0,
    finishedAt: null,
    stopped: false,
    status: 'running',
    exitCode: null,
    url: null
  }

  it('says the state of the run', () => {
    expect(runStateLabel(run)).toBe('Працює')
    expect(runStateLabel({ ...run, status: 'exited', exitCode: 0, finishedAt: 5 })).toBe(
      'Завершено · код 0'
    )
    expect(runStateLabel({ ...run, status: 'failed', exitCode: 2, finishedAt: 5 })).toBe(
      'Помилка · код 2'
    )
    expect(runStateLabel({ ...run, status: 'exited', exitCode: 1, stopped: true })).toBe('Зупинено')
  })

  it('counts lines, and says when the start was cut off', () => {
    expect(linesLabel(1, false)).toBe('1 рядок')
    expect(linesLabel(3, false)).toBe('3 рядки')
    expect(linesLabel(3000, true)).toMatch(/^останні 3\s000 рядків$/)
  })

  it('shows «N з M» for the search', () => {
    expect(searchCounter('', 5, 0, false)).toBe('')
    expect(searchCounter('x', 0, -1, false)).toBe('Немає збігів')
    expect(searchCounter('x', 12, 2, false)).toBe('3 з 12')
    expect(searchCounter('x', 5000, 0, true)).toMatch(/^1 з 5\s000\+$/)
  })
})
