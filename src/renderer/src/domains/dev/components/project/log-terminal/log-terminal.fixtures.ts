import type { LogChunk } from '@shared/domain/dev'
import { appendChunks, EMPTY_LOG, type LogBuffer } from '../../../model/log-rows'

const ESC = '\u001b'
const sgr = (code: string, text: string): string => `${ESC}[${code}m${text}${ESC}[0m`

/** Chunks as the main process sends them: output with colours, a progress bar, a long line, an error. */
export function sampleChunks(runId = 'r1'): LogChunk[] {
  const out = (text: string): Omit<LogChunk, 'seq'> => ({ runId, text, stream: 'out' })
  const parts: Omit<LogChunk, 'seq'>[] = [
    { runId, text: '$ npm run dev\n', stream: 'sys' },
    out(`${sgr('1', 'vite v7.1.2')} ${sgr('32', 'ready')} in 412 ms\n`),
    out(`  ${sgr('32', '➜')}  Local:   ${sgr('36', 'http://localhost:5173/')}\n`),
    out(`  ${sgr('2', '➜  Network: use --host to expose')}\n`),
    ...Array.from({ length: 12 }, (_, i) =>
      out(
        `[${sgr('90', `12:0${i % 10}`)}] ${sgr('34', 'GET')} /api/items?page=${i + 1} ${sgr('32', '200')} ${(i + 1) * 7}ms\n`
      )
    ),
    out(`${sgr('33', 'warn')} deprecated option "foo" will be removed\n`),
    {
      runId,
      text: `${sgr('31', 'error')} failed to resolve import "./missing" in src/App.tsx\n`,
      stream: 'err'
    },
    {
      runId,
      text: '    at resolve (C:/proj/node_modules/vite/dist/node/chunks/dep.js:1234:15)\n',
      stream: 'err'
    },
    out(
      `${sgr('1;4', 'bold underlined')} ${sgr('41', ' red background ')} ${sgr('7', ' inverse ')}\n`
    ),
    out(`${'a long line without any break '.repeat(14)}END\n`),
    ...Array.from({ length: 11 }, (_, i) =>
      out(`\r${sgr('36', 'downloading')} ${'#'.repeat(i)} ${i * 10}%`)
    ),
    out('\ndone\n')
  ]
  return parts.map((c, i) => ({ ...c, seq: i + 1 }))
}

export function sampleBuffer(runId = 'r1'): LogBuffer {
  return appendChunks(EMPTY_LOG, sampleChunks(runId))
}

/** A log of `count` plain lines (every 25th an error): to see scrolling, following the end and the cut-off note. */
export function floodBuffer(count: number): LogBuffer {
  const chunks: LogChunk[] = Array.from({ length: count }, (_, i) => ({
    runId: 'r1',
    seq: i + 1,
    text: `line ${i + 1} ordinary output text\n`,
    stream: i % 25 === 24 ? 'err' : 'out'
  }))
  return appendChunks(EMPTY_LOG, chunks)
}
