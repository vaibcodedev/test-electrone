import { useCallback, useEffect, useRef, useState } from 'react'
import { LOG_MAX_ROWS, type LogChunk } from '@shared/domain/dev'
import { api } from '@/api/client'
import { reportError } from '@/api/errors'
import { useMainEvent } from '@/api/events'
import { appendChunks, EMPTY_LOG, type LogBuffer } from '../../../model/log-rows'

export type LogLoad = 'loading' | 'ready' | 'failed'

export interface RunLog {
  buffer: LogBuffer
  load: LogLoad
  /** Loads the log again after a failure. */
  retry: () => void
  /** Forgets the output so far (here and in the main process); the run goes on. */
  clear: () => void
}

interface State {
  buffer: LogBuffer
  load: LogLoad
}

/**
 * The log of one script run: what the main process has kept, then the live batches (`dev:log`). Batches that arrive
 * while the log is still loading wait for it; a chunk that is in both is added once (`seq`). The caller keys the
 * component by the run: another run starts with an empty log and loads its own.
 */
export function useRunLog(runId: string): RunLog {
  const [state, setState] = useState<State>({ buffer: EMPTY_LOG, load: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const loaded = useRef(false)
  const waiting = useRef<LogChunk[]>([])

  useEffect(() => {
    let cancelled = false
    loaded.current = false
    waiting.current = []
    api.devProjects
      .logs(runId)
      .then((chunks) => {
        if (cancelled) return
        const first = appendChunks(EMPTY_LOG, chunks)
        const buffer = appendChunks(
          { ...first, capped: first.capped || chunks.length >= LOG_MAX_ROWS },
          waiting.current
        )
        waiting.current = []
        loaded.current = true
        setState({ buffer, load: 'ready' })
      })
      .catch((e) => {
        reportError(e, 'dev:logs')
        if (!cancelled) setState({ buffer: EMPTY_LOG, load: 'failed' })
      })
    return () => {
      cancelled = true
    }
  }, [runId, attempt])

  const onLog = useCallback(
    (batch: LogChunk[]) => {
      const mine = batch.filter((c) => c.runId === runId)
      if (mine.length === 0) return
      if (!loaded.current) waiting.current.push(...mine)
      else setState((s) => ({ ...s, buffer: appendChunks(s.buffer, mine) }))
    },
    [runId]
  )
  useMainEvent('dev:log', onLog)

  const retry = useCallback(() => {
    setState({ buffer: EMPTY_LOG, load: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  const clear = useCallback(() => {
    api.devProjects
      .clearLog(runId)
      .then(() => setState((s) => ({ ...s, buffer: { ...EMPTY_LOG, seq: s.buffer.seq } })))
      .catch((e) => reportError(e, 'dev:clearLog'))
  }, [runId])

  return { buffer: state.buffer, load: state.load, retry, clear }
}
