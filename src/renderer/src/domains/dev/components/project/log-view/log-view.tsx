import type { ReactElement } from 'react'
import type { RunningScript } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { LogTerminal } from '../log-terminal'
import { useRunLog } from './use-run-log'

/**
 * The live log of one script run (its tab in the bottom panel). Key it by the run: another run is another log, loaded
 * from the start.
 */
export function LogView({
  run,
  className
}: {
  run: RunningScript
  className?: string
}): ReactElement {
  const log = useRunLog(run.runId)
  const stop = useApiMutation('devProjects', 'stop')
  return (
    <LogTerminal
      run={run}
      buffer={log.buffer}
      load={log.load}
      onRetry={log.retry}
      onClear={log.clear}
      onStop={() => stop.mutate(run.runId)}
      className={className}
    />
  )
}
